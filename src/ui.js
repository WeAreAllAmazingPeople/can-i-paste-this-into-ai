import {detect,fromNames,fromRampart,fromOriginal,finalize,clean,guessPurpose,childSignal} from './detect.js';
import * as R from './rules.js';
import * as Nano from './nano.js';
import {LANGS,pickLang} from './lang/index.js';

const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MODE=document.documentElement.dataset.mode, MAX=60000;
const KEPT='lang'; // the only thing this page stores: the language someone picked, never any text
let saved='';try{saved=localStorage.getItem(KEPT)||''}catch{}
let T=LANGS[pickLang(location.search,saved,navigator.languages)];
// answers that go with the examples; the texts are in src/lang/
const SAMPLES=[
 {tool:'free',role:'work',purpose:'general',who:'others',minor:'no',conf:'unsure'},
 {tool:'unknown',role:'work',purpose:'hr',who:'others',minor:'no',conf:'no'},
 {tool:'work',role:'work',purpose:'code',who:'none',conf:'no'},
 {tool:'free',role:'work',purpose:'general',who:'none',conf:'yes'},
 {tool:'free',role:'priv',purpose:'general',who:'others',minor:'no',conf:'no'},
 {tool:'free',role:'work',purpose:'general',who:'others',conf:'no'},
 {tool:'free',role:'priv',purpose:'general',who:'none',conf:'no'}];

// minor: what the person answered, or undefined: then the text decides, and the form shows it
let A={...SAMPLES[0]}, isSample=true, sampleNo=0, ignored=new Set(), worker=null, ramStep=0, ramState='idle', ramSpans=[], nanoSpans=[], nanoNote=null, run=0, last=null;
// status lines are kept as [name, ...values], so they can be shown again in the other language
const say=(v,a)=>typeof v==='function'?v(...a.map(x=>x>=1000?x.toLocaleString(T.locale):x)):v;
let rst=['waiting'], nst=['checking'], rgo='rgo', ngo='ngo';
const setR=(...c)=>{rst=c;$('rst').textContent=say(T.ui.rst[c[0]],c.slice(1))};
const setN=(...c)=>{nst=c;$('nst').textContent=say(T.ui.nst[c[0]],c.slice(1))};
const setBtn=()=>{$('rgo').textContent=T.ui[rgo];$('ngo').textContent=T.ui[ngo];$('copyrep').textContent=T.ui.copyrep;$('copyclean').textContent=T.ui.copyclean;$('clear').textContent=T.ui.clearBtn(isSample)};
const label=f=>T.labels[f.label]||f.label;
const key=f=>f.type+'|'+f.value.toLowerCase();

// ---------- form
const radios=(q,o)=>{document.querySelector(`[data-q=${q}]`).innerHTML=Object.entries(o).map(([k,v])=>`<label><input type="radio" name="${q}" id="${q}-${k}" value="${k}"><span>${v}</span></label>`).join('')};
// every text on the page, in the current language
function words(){
  document.documentElement.lang=T.code;document.title=T.page.title;
  for(const e of document.querySelectorAll('[data-t]'))e.innerHTML=T.page[e.dataset.t];
  for(const e of document.querySelectorAll('[data-ta]')){const [a,k]=e.dataset.ta.split(':');e.setAttribute(a,T.page[k])}
  for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===T.code));
  radios('tool',T.tools);radios('role',T.roles);radios('who',T.who);radios('minor',T.minor);radios('conf',T.conf);
  $('purpose').innerHTML=R.PURPOSE_GROUPS.map((ks,i)=>`<optgroup label="${T.pgroups[i]}">${ks.map(k=>`<option value="${k}">${T.purposes[k]}</option>`).join('')}</optgroup>`).join('');
  $('samples').innerHTML=T.samples.map((x,i)=>`<button type="button" class="chip" data-s="${i}">${x.n}</button>`).join('');
  setR(...rst);setN(...nst);setBtn();showAnswers();
}
$('lang').addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(!b||b.dataset.lang===T.code)return;T=LANGS[b.dataset.lang];
  try{localStorage.setItem(KEPT,T.code)}catch{}
  try{const u=new URL(location.href);if(u.searchParams.has('lang')){u.searchParams.set('lang',T.code);history.replaceState(null,'',u)}}catch{}
  words();const t=T.samples[sampleNo].t;if(isSample&&$('text').value!==t){$('text').value=t;changed(0)}else{render();pending()}});
const showAnswers=()=>{for(const k of ['tool','role','who','conf'])$(`${k}-${A[k]}`).checked=true;$('purpose').value=A.purpose};
$('q').addEventListener('change',e=>{A[e.target.name||'purpose']=e.target.value;render()});
$('samples').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;sampleNo=+b.dataset.s;A={...SAMPLES[sampleNo]};isSample=true;$('text').value=T.samples[sampleNo].t;showAnswers();changed(0)});
$('clear').addEventListener('click',()=>{$('text').value='';isSample=false;A={...A,purpose:'general',who:'unsure',conf:'unsure',minor:undefined};showAnswers();changed(0);$('text').focus()});
let timer;function changed(ms=350){clearTimeout(timer);ignored=new Set();ramSpans=[];nanoSpans=[];nanoNote=null;run++;$('exnote').hidden=!isSample;$('clear').textContent=T.ui.clearBtn(isSample);timer=setTimeout(()=>{render();readRampart();nanoUI()},ms)}
$('text').addEventListener('input',()=>{if(isSample){isSample=false;A.minor=undefined}changed()});
$('text').addEventListener('paste',()=>{if(isSample){$('text').select();A={...A,purpose:'general',who:'unsure',conf:'unsure',minor:undefined};showAnswers()}});

// ---------- evaluation
function state(){
  const text=$('text').value, all=finalize(text,[...detect(text),...fromNames(text),...ramSpans,...nanoSpans]), F=all.filter(f=>!ignored.has(key(f)));
  const guess=guessPurpose(text), hint=childSignal(F), asks=R.asksMinor(A), ctx={...A,guess,minor:asks?A.minor||(hint?'yes':'unsure'):'no',minorAuto:!A.minor,childHint:!!hint};
  const cleaned=F.filter(f=>!f.ph);
  const ev=(c,f)=>R.evaluate(c,f,{t:T}),matrix=Object.keys(T.tools).map(t=>[t,ev({...ctx,tool:t},F).level,ev({...ctx,tool:t},cleaned).level]);
  return {text,all,F,ctx,hint,asks,res:ev(ctx,F),after:ev(ctx,cleaned),matrix,cleanText:clean(text,F,T.placeholders),n:new Set(F.filter(f=>f.ph).map(f=>f.ph+f.value.toLowerCase())).size};
}
const tick='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M3 10h12M10 4.5 15.5 10 10 15.5"/></svg>';
function render(){
  const s=last=state(), {res,F}=s, empty=!s.text.trim(), L=T.levels[res.level], U=T.ui, V=$('verdict');
  // follow-up question about minors
  $('minorq').hidden=!s.asks;$(`minor-${s.asks?s.ctx.minor:'unsure'}`).checked=true;
  const auto=s.asks&&!A.minor&&s.hint;$('minornote').hidden=!auto;$('minornote').textContent=auto?(s.hint.cat==='minor'?U.autoWord(s.hint.value):U.autoDob):'';
  V.dataset.l=$('bar').dataset.l=empty?'idle':R.LEVELS[res.level];
  for(const id of ['why','found','gdpr','aiact','mx','copyrep'])$(id).hidden=empty;document.querySelector('nav').hidden=empty;
  if(empty){$('vt').textContent=U.idle;$('vr').textContent=U.idleSub;$('vdo').innerHTML='';$('copyclean').hidden=true;$('vnote').textContent='';$('bar').hidden=true;return}
  $('vt').textContent=L.name;$('bar').innerHTML=`${L.name}<span>${U.see}</span>`;
  const top=res.issues.filter(i=>i.level===res.level&&i.level>0), more=res.issues.filter(i=>i.level>0).length-1;
  $('vr').textContent=top.length?`${top[0].title}. ${more>0?U.more(more):''}`:U.clear(A.conf==='no');
  const acts=[...new Set(res.issues.filter(i=>i.level>0).map(i=>i.act))].slice(0,3);
  $('vdo').innerHTML=acts.map(a=>`<li>${tick}<span>${esc(a)}</span></li>`).join('');
  $('copyclean').hidden=!s.n||res.level===3;
  $('vnote').textContent=!s.n?'':res.level===3?U.noteStop:U.note(s.n,s.after.level<res.level?T.levels[s.after.level].name:'');
  $('mxb').innerHTML=s.matrix.map(([t,a,b])=>`<tr class="${t===A.tool?'on':''}"><th scope="row">${T.toolShort[t]}</th>${[a,b].map((x,i)=>`<td data-l="${R.LEVELS[x]}" class="${t===A.tool&&!i?'now':''}">${T.levels[x].short}</td>`).join('')}</tr>`).join('');
  // why
  $('whyl').textContent=res.issues.length?U.strict:U.noRule;
  $('issues').innerHTML=res.issues.map(i=>`<article class="issue"><span class="tag" data-l="${R.LEVELS[i.level]}">${i.level?T.levels[i.level].short:U.good}</span><div><h3>${esc(i.title)}</h3><p>${esc(i.why)}</p><div class="law">${i.law.map(l=>`<a href="${l.u}" target="_blank" rel="noopener">${l.t}</a>`).join('')}</div></div><div class="do"><p><strong>${U.todo}</strong>${esc(i.act)}</p></div></article>`).join('');
  // found
  const uniq=[...new Map(F.map(f=>[key(f),f])).values()];
  $('foundh').textContent=U.found(uniq.length);
  let h='',p=0;for(const f of F){h+=esc(s.text.slice(p,f.start))+`<mark data-c="${f.cat}" title="${esc(label(f))}">${esc(s.text.slice(f.start,f.end))}</mark>`;p=f.end}$('marked').innerHTML=h+esc(s.text.slice(p));
  $('flist').innerHTML=uniq.map(f=>`<div class="f"><div><div class="v"><mark data-c="${f.cat}">${esc(f.value.length>70?f.value.slice(0,67)+'…':f.value)}</mark></div><div class="m">${esc(label(f))}${f.note?T.colon+esc(f.note):''}, ${U.seenBy} ${U.src[f.source]}</div></div><button class="lnk" type="button" data-k="${esc(key(f))}">${U.notIssue}</button></div>`).join('')||`<p>${U.noFind}</p>`;
  $('restore').hidden=!ignored.size;
  // law
  const n=res.gdpr.filter(g=>g.st===2).length;
  $('gdl').textContent=res.flags.priv?U.gdPriv:n?U.gdN(n,res.gdpr.length):U.gd0;
  const row=g=>`<div class="q"><span class="s" data-s="${g.st}">${U.status[g.st]}</span><div><h3>${esc(g.q)}</h3><p class="r"><a href="${g.ref.u}" target="_blank" rel="noopener">${g.ref.t}</a></p></div><div><p>${esc(g.a)}</p>${g.when?`<p class="w">${g.when}</p>`:''}</div></div>`;
  $('gq').innerHTML=res.gdpr.map(row).join('');$('aq').innerHTML=res.ai.map(row).join('');
}
$('flist').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){ignored.add(b.dataset.k);render()}});
$('restore').addEventListener('click',()=>{ignored.clear();render()});

// ---------- copy
async function copy(btn,t,ok){
  try{await navigator.clipboard.writeText(t);btn.textContent=ok}
  catch{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:0;opacity:0';document.body.append(a);a.select();let k=false;try{k=document.execCommand('copy')}catch{}a.remove();btn.textContent=k?ok:T.ui.copyFail}
  setTimeout(()=>btn.textContent=T.ui[btn.id],2200)}
$('copyclean').addEventListener('click',e=>copy(e.currentTarget,last.cleanText,T.ui.copiedClean));
$('copyrep').addEventListener('click',e=>copy(e.currentTarget,report(),T.ui.copiedRep));
function report(){ // never contains the pasted text or the values found
  const {res,F,matrix}=last,W=T.report,N=T.levels,ST=T.ui.status,c={};F.forEach(f=>c[label(f)]=(c[label(f)]||0)+1);
  return [W.title,`${W.answer}${T.colon}${N[res.level].name}`,`${W.date}${T.colon}${new Date().toLocaleDateString(T.locale,{day:'numeric',month:'long',year:'numeric'})}`,...($('pend').hidden?[]:[`${W.note}${T.colon}${$('pend').textContent}`]),'',
   W.answers,`${W.tool}${T.colon}${T.tools[A.tool]}`,`${W.role}${T.colon}${T.roles[A.role]}`,`${W.purpose}${T.colon}${T.purposes[A.purpose]}`,`${W.who}${T.colon}${T.who[A.who]}`,...(last.asks?[`${W.minor}${T.colon}${T.minor[last.ctx.minor]}${last.ctx.minorAuto&&last.hint?` (${W.auto})`:''}`]:[]),`${W.conf}${T.colon}${T.conf[A.conf]}`,'',
   W.found,...(Object.keys(c).length?Object.entries(c).map(([k,v])=>`- ${k}${T.colon}${v}`):[`- ${W.nothing}`]),'',
   W.why,...(res.issues.length?res.issues.flatMap(i=>[`- [${i.level?N[i.level].short:T.ui.good}] ${i.title}`,`  ${i.why}`,`  ${W.act}${T.colon}${i.act}`,`  ${W.see}${T.colon}${i.law.map(l=>l.t).join('; ')}`]):[`- ${W.norule}`]),'',
   W.matrix,...matrix.map(([t,a,b])=>`- ${T.toolShort[t]}${T.colon}${N[a].short} / ${N[b].short}`),'',
   W.gdpr,...res.gdpr.filter(g=>g.st).map(g=>`- [${ST[g.st]}] ${g.ref.t}. ${g.q} ${g.a}`),'',
   W.ai,...res.ai.filter(g=>g.st).map(g=>`- [${ST[g.st]}] ${g.ref.t}. ${g.q} ${g.a} (${g.when})`),'',
   W.end].join('\n')}

// ---------- Rampart and Rampart Edge (local models)
// base64 -> bytes in pieces, so a phone never holds one huge decoded string
function dec(src,size){const b=new Uint8Array(size),S=32768,txt=typeof src==='string';let o=0;
  for(let i=0;i<src.length;i+=S){const c=atob(txt?src.slice(i,i+S):String.fromCharCode.apply(null,src.subarray(i,i+S)));for(let k=0;k<c.length;k++)b[o++]=c.charCodeAt(k)}return b}
const tag=(id,size)=>{const e=$(id),b=dec(e.textContent.trim(),size);e.remove();return b};
const SZ={wasm:7638929,edge:1454373,edgeB64:1939164,vocab:173327,orig:14693379,origB64:19591172,vocab2:134750};
const TOTAL=SZ.wasm+SZ.edgeB64+SZ.vocab+SZ.origB64+SZ.vocab2;
let got=0;
async function get(u,n){const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const b=new Uint8Array(n);let o=0;const rd=r.body.getReader();
  for(;;){const{done,value}=await rd.read();if(done)break;if(o+value.length>n)throw new Error('size '+u);b.set(value,o);o+=value.length;got+=value.length;
    $('rbar').hidden=false;$('rbar').firstElementChild.style.width=Math.min(100,got/TOTAL*100)+'%';setR(ramStep?'load2':'load',Math.round(got/1e6),Math.round(TOTAL/1e6))}
  if(o!==n)throw new Error('size '+u);return b}
function startWorker(){
  worker=MODE==='offline'?new Worker(URL.createObjectURL(new Blob([atob($('a-worker').textContent.trim())],{type:'text/javascript'}))):new Worker('model/rampart.js');
  worker.addEventListener('message',({data:m})=>{if(m.run===run&&!m.ok)onRead(m)});
}
// hands one model to the worker and waits until it runs
const boot=m=>new Promise((ok,no)=>{const w=worker,end=()=>{w.removeEventListener('message',msg);w.removeEventListener('error',err)},msg=({data:d})=>{if(d.ok===m.op){end();ok()}else if(d.error&&d.run===undefined){end();no(new Error(d.error))}},err=e=>{end();no(new Error(e.message||'worker'))};
  w.addEventListener('message',msg);w.addEventListener('error',err);w.postMessage(m,Object.values(m).filter(x=>x instanceof Uint8Array).map(x=>x.buffer))});
async function loadRampart(){
  if(ramState==='loading'||ramState==='ready')return;ramState='loading';got=0;$('rgo').hidden=true;pending();
  const off=MODE==='offline',tick=()=>new Promise(r=>setTimeout(r,40));
  try{
    if(off){setR('starting');await tick()}
    if(!ramStep){
      worker?.terminate();startWorker();
      const f=off?{wasm:tag('a-wasm',SZ.wasm),vocab:tag('a-vocab',SZ.vocab),onnx:tag('a-onnx',SZ.edge)}
        :await Promise.all([get('model/ort.wasm',SZ.wasm),get('model/vocab.txt',SZ.vocab),get('model/rampart-edge.txt',SZ.edgeB64)]).then(([wasm,vocab,t])=>({wasm,vocab,onnx:dec(t,SZ.edge)}));
      await boot({op:'edge',...f});ramStep=1;readRampart();
    }
    if(off){setR('second');await tick()}
    const f2=off?{vocab:tag('a-vocab2',SZ.vocab2),onnx:tag('a-onnx2',SZ.orig)}
      :await Promise.all([get('model/rampart-original-vocab.txt',SZ.vocab2),get('model/rampart-original.txt',SZ.origB64)]).then(([vocab,t])=>({vocab,onnx:dec(t,SZ.orig)}));
    await boot({op:'original',...f2});ramStep=2;ramState='ready';$('rbar').hidden=true;readRampart();
  }catch(e){console.warn('Rampart did not load:',e);ramState='failed';$('rbar').hidden=true;setR(ramStep?'small':'fail');rgo='again';setBtn();$('rgo').hidden=MODE==='offline';pending()}
}
let slow=false,slowT;
function pending(){const t=$('text').value.trim(),w=!t?'':ramState==='ready'?(slow?T.ui.pend.slow:''):ramState==='loading'?T.ui.pend.loading:T.ui.pend.off;$('pend').textContent=w;$('pend').hidden=!w}
$('rgo').addEventListener('click',()=>loadRampart());
let edgeSpans=[];
function readRampart(){
  clearTimeout(slowT);slow=false;pending();if(!ramStep)return;const t=$('text').value;
  if(!t.trim()){if(ramState==='ready')setR('ready');return}
  if(ramState==='ready')setR('reading');
  slowT=setTimeout(()=>{slow=true;pending()},700);worker.postMessage({op:'read',run,text:t.slice(0,MAX)});
}
function onRead(m){ // only messages about the current text get here
  const t=$('text').value,full=ramState==='ready',stop=(...c)=>{clearTimeout(slowT);slow=false;pending();if(full)setR(...c)};
  if(m.part==='edge'){edgeSpans=fromRampart(t,m.spans);ramSpans=[...edgeSpans,...ramSpans.filter(f=>f.source==='rampart')];render()}
  else if(m.part==='original'){ramSpans=[...edgeSpans,...fromOriginal(t.slice(0,MAX),m.tokens)];render()}
  else if(m.progress){if(full&&slow)setR('pct',Math.round(m.progress*100))}
  else if(m.done)t.length>MAX?stop('part',MAX):stop('done');
  else if(m.error){console.warn(m.error);stop('error')}
}

// ---------- Gemini Nano (optional)
let nBusy=false;
async function nanoUI(){
  if(nBusy)return;const b=$('ngo'),t=$('text').value,me=run,a=await Nano.status(Nano.OUT[T.code]);if(me!==run)return;
  b.hidden=true;b.disabled=false;ngo='ngo';b.textContent=T.ui.ngo;
  if(a==='missing'||a==='unavailable'){setN(window.self===window.top?'none':'framed');return}
  if(nanoNote){setN(...nanoNote);return}
  const {ok,skipped}=Nano.parts(t);
  if(!ok.length){setN(skipped.some(x=>x.l==='nl')?'dutch':'other');return}
  setN(a==='available'?(skipped.length?'partly':'ready'):'get');
  if(a!=='available')b.textContent=T.ui[ngo='ngoGet'];b.hidden=false;
}
$('ngo').addEventListener('click',async()=>{const me=run,t=$('text').value;nBusy=true;$('ngo').disabled=true;setN('reading');
  try{const r=await Nano.read(t,p=>{if(p<1)setN('pct',Math.round(p*100));else setN('reading')},Nano.OUT[T.code]);
    if(me===run){nanoSpans=r.spans;nanoNote=['done',r.spans.length,r.skipped];render()}}
  catch(e){console.warn(e);nanoNote=['error']}
  nBusy=false;nanoUI()});

// ---------- licences
$('hostnote').hidden=MODE==='offline';
$('lic').addEventListener('toggle',async()=>{const p=$('lict');if(!$('lic').open||p.textContent)return;p.textContent=T.ui.loading;
  try{if(MODE==='offline'){const t=$('a-lic').textContent.trim();p.textContent=new TextDecoder().decode(Uint8Array.from(atob(t),c=>c.charCodeAt(0)))}else{const r=await fetch('licenses.txt');if(!r.ok)throw 0;p.textContent=await r.text()}}
  catch{p.textContent=T.ui.licFail}});

// ---------- start
const eye=new IntersectionObserver(e=>{const r=e[0];$('bar').hidden=r.isIntersecting||r.boundingClientRect.top<0||!$('text').value.trim()},{threshold:.15});
words();$('text').value=T.samples[0].t;render();nanoUI();eye.observe($('verdict'));
// the offline file holds its models below this script, so wait until the browser has read them
const parsed=f=>document.readyState==='loading'?addEventListener('DOMContentLoaded',f):f();
if(navigator.connection?.saveData&&MODE==='web'){setR('saver');$('rgo').hidden=false;pending()}else parsed(()=>setTimeout(loadRampart,300));
