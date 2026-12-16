import {detect,fromNames,fromRampart,fromOriginal,finalize,clean,guessPurpose,childSignal} from './detect.js';
import * as R from './rules.js';
import * as Nano from './nano.js';

const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MODE=document.documentElement.dataset.mode, MAX=60000;
const SAMPLES=[
 {n:'Patient note (Dutch)',a:{tool:'free',role:'work',purpose:'general',who:'others',minor:'no',conf:'unsure'},t:`Vat deze nota samen voor de huisarts.

Patiënt Annelies De Smet (geboortedatum 12/03/1984, rijksregisternummer 84.03.12-998.39) werd op 8 december opgenomen met een longontsteking. Ze neemt medicatie voor diabetes type 2 en woont alleen in de Kerkstraat 14, 9000 Gent.

Contact: haar broer Tom Wouters, 0470 12 34 56.`},
 {n:'Job applicant',a:{tool:'unknown',role:'work',purpose:'hr',who:'others',minor:'no',conf:'no'},t:`Score this candidate from 1 to 10 for our sales role and tell me if we should invite her.

Sarah Mertens, 34, lives in Leuven. Five years in sales at a bank, then a gap of 14 months because of burn-out. Speaks Dutch, French and English. sarah.mertens@example.com`},
 {n:'Config file',a:{tool:'work',role:'work',purpose:'code',who:'none',conf:'no'},t:`Why does this connection time out?

DB_HOST=db.internal.example.com
DB_PASSWORD=Zomer2026!
DATABASE_URL=postgres://admin:Zomer2026!@db.internal.example.com/prod
AWS_KEY=AKIAIOSFODNN7EXAMPLE`},
 {n:'Strategy memo (Dutch)',a:{tool:'free',role:'work',purpose:'general',who:'none',conf:'yes'},t:`Maak van deze tekst drie slides voor het directiecomité.

Strikt vertrouwelijk. In het tweede kwartaal van 2027 ronden we de overname af van onze grootste concurrent in de Benelux. Tot dan houden we onze prijzen gelijk, daarna verhogen we ze met 8%.`},
 {n:'Trouble with the boss (Dutch)',a:{tool:'free',role:'priv',purpose:'general',who:'others',minor:'no',conf:'no'},t:`Mijn baas Koen negeert al weken mijn mails en neemt beslissingen zonder mij. Hoe pak ik dat gesprek het best aan zonder dat het ontploft?`},
 {n:'Pupil at school (Dutch)',a:{tool:'free',role:'work',purpose:'general',who:'others',conf:'no'},t:`Schrijf een vriendelijk bericht aan de ouders van Noor Claes (9) uit 3B.

Noor heeft de voorbije weken vaak ruzie op de speelplaats en maakt haar huiswerk niet. We willen graag samen een gesprek plannen.`},
 {n:'Harmless question',a:{tool:'free',role:'priv',purpose:'general',who:'none',conf:'no'},t:`Explain how photosynthesis works to a ten-year-old, in five sentences and with one fun comparison.`}];

// minor: what the person answered, or undefined: then the text decides, and the form shows it
let A={...SAMPLES[0].a}, isSample=true, ignored=new Set(), worker=null, ramStep=0, ramState='idle', ramSpans=[], nanoSpans=[], nanoNote='', run=0, last=null;
const key=f=>f.type+'|'+f.value.toLowerCase();

// ---------- form
const radios=(q,o)=>{document.querySelector(`[data-q=${q}]`).innerHTML=Object.entries(o).map(([k,v])=>`<label><input type="radio" name="${q}" id="${q}-${k}" value="${k}"><span>${v}</span></label>`).join('')};
radios('tool',R.TOOLS);radios('role',R.ROLES);radios('who',R.WHO);radios('minor',R.MINOR);radios('conf',R.CONF);
$('purpose').innerHTML=R.PGROUPS.map(([g,ks])=>`<optgroup label="${g}">${ks.map(k=>`<option value="${k}">${R.PURPOSES[k]}</option>`).join('')}</optgroup>`).join('');
$('samples').innerHTML=SAMPLES.map((s,i)=>`<button type="button" class="chip" data-s="${i}">${s.n}</button>`).join('');
const showAnswers=()=>{for(const k of ['tool','role','who','conf'])$(`${k}-${A[k]}`).checked=true;$('purpose').value=A.purpose};
$('q').addEventListener('change',e=>{A[e.target.name||'purpose']=e.target.value;render()});
$('samples').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;const s=SAMPLES[b.dataset.s];A={...s.a};isSample=true;$('text').value=s.t;showAnswers();changed(0)});
$('clear').addEventListener('click',()=>{$('text').value='';isSample=false;A={...A,purpose:'general',who:'unsure',conf:'unsure',minor:undefined};showAnswers();changed(0);$('text').focus()});
let timer;function changed(ms=350){clearTimeout(timer);ignored=new Set();ramSpans=[];nanoSpans=[];nanoNote='';run++;$('exnote').hidden=!isSample;$('clear').textContent=isSample?'Clear and paste mine':'Clear';timer=setTimeout(()=>{render();readRampart();nanoUI()},ms)}
$('text').addEventListener('input',()=>{if(isSample){isSample=false;A.minor=undefined}changed()});
$('text').addEventListener('paste',()=>{if(isSample){$('text').select();A={...A,purpose:'general',who:'unsure',conf:'unsure',minor:undefined};showAnswers()}});

// ---------- evaluation
function state(){
  const text=$('text').value, all=finalize(text,[...detect(text),...fromNames(text),...ramSpans,...nanoSpans]), F=all.filter(f=>!ignored.has(key(f)));
  const guess=guessPurpose(text), hint=childSignal(F), asks=R.asksMinor(A), ctx={...A,guess,minor:asks?A.minor||(hint?'yes':'unsure'):'no',minorAuto:!A.minor,childHint:!!hint};
  const cleaned=F.filter(f=>!f.ph);
  const matrix=Object.keys(R.TOOLS).map(t=>[t,R.evaluate({...ctx,tool:t},F).level,R.evaluate({...ctx,tool:t},cleaned).level]);
  return {text,all,F,ctx,hint,asks,res:R.evaluate(ctx,F),after:R.evaluate(ctx,cleaned),matrix,cleanText:clean(text,F),n:new Set(F.filter(f=>f.ph).map(f=>f.ph+f.value.toLowerCase())).size};
}
const tick='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M3 10h12M10 4.5 15.5 10 10 15.5"/></svg>';
function render(){
  const s=last=state(), {res,F}=s, empty=!s.text.trim(), L=R.LEVELS[res.level], V=$('verdict');
  // follow-up question about minors
  $('minorq').hidden=!s.asks;$(`minor-${s.asks?s.ctx.minor:'unsure'}`).checked=true;
  const auto=s.asks&&!A.minor&&s.hint;$('minornote').hidden=!auto;$('minornote').textContent=auto?(s.hint.cat==='minor'?`Filled in because the text says “${s.hint.value}”. Change it if that’s wrong.`:'Filled in because of a date of birth in the text. Change it if that’s wrong.'):'';
  V.dataset.l=$('bar').dataset.l=empty?'idle':L.k;
  for(const id of ['why','found','gdpr','aiact','mx','copyrep'])$(id).hidden=empty;document.querySelector('nav').hidden=empty;
  if(empty){$('vt').textContent='Paste a text to get an answer';$('vr').textContent='Nothing leaves this page.';$('vdo').innerHTML='';$('copyclean').hidden=true;$('vnote').textContent='';$('bar').hidden=true;return}
  $('vt').textContent=L.name;$('bar').innerHTML=`${L.name}<span>See why</span>`;
  const top=res.issues.filter(i=>i.level===res.level&&i.level>0), more=res.issues.filter(i=>i.level>0).length-1;
  $('vr').textContent=top.length?`${top[0].title}. ${more>0?`There ${more===1?'is one more point':`are ${more} more points`} to look at.`:''}`:`No personal data, secrets or risky use spotted${A.conf==='no'?'':', and you decide whether it’s confidential'}. That doesn’t prove it’s safe, so give it a quick read yourself.`;
  const acts=[...new Set(res.issues.filter(i=>i.level>0).map(i=>i.act))].slice(0,3);
  $('vdo').innerHTML=acts.map(a=>`<li>${tick}<span>${esc(a)}</span></li>`).join('');
  $('copyclean').hidden=!s.n||res.level===3;
  $('vnote').textContent=!s.n?'':res.level===3?'A cleaned-up copy would not change this answer.':s.after.level<res.level?`After cleanup the answer becomes: ${R.LEVELS[s.after.level].name.toLowerCase()}. The copy replaces ${s.n} detail${s.n>1?'s':''} with placeholders. Read it through before you paste it.`:`The cleaned-up copy replaces ${s.n} detail${s.n>1?'s':''} with placeholders. Read it through before you paste it.`;
  $('mxb').innerHTML=s.matrix.map(([t,a,b])=>`<tr class="${t===A.tool?'on':''}"><th scope="row">${R.TOOLSHORT[t]}</th>${[a,b].map((x,i)=>`<td data-l="${R.LEVELS[x].k}" class="${t===A.tool&&!i?'now':''}">${R.LEVELS[x].short}</td>`).join('')}</tr>`).join('');
  // why
  $('whyl').textContent=res.issues.length?'The strictest point decides the answer.':'No rule was triggered by the text or by your answers.';
  $('issues').innerHTML=res.issues.map(i=>`<article class="issue"><span class="tag" data-l="${R.LEVELS[i.level].k}">${i.level?R.LEVELS[i.level].short:'Good to know'}</span><div><h3>${esc(i.title)}</h3><p>${esc(i.why)}</p><div class="law">${i.law.map(l=>`<a href="${l.u}" target="_blank" rel="noopener">${l.t}</a>`).join('')}</div></div><div class="do"><p><strong>What to do</strong>${esc(i.act)}</p></div></article>`).join('');
  // found
  const uniq=[...new Map(F.map(f=>[key(f),f])).values()];
  $('foundh').textContent=uniq.length?`${uniq.length} thing${uniq.length>1?'s':''} stood out in your text`:'Nothing stood out in your text';
  let h='',p=0;for(const f of F){h+=esc(s.text.slice(p,f.start))+`<mark data-c="${f.cat}" title="${esc(f.label)}">${esc(s.text.slice(f.start,f.end))}</mark>`;p=f.end}$('marked').innerHTML=h+esc(s.text.slice(p));
  const src={rules:'fixed rules',names:'the list of first names',edge:'Rampart Edge',rampart:'Rampart',nano:'Gemini Nano'};
  $('flist').innerHTML=uniq.map(f=>`<div class="f"><div><div class="v"><mark data-c="${f.cat}">${esc(f.value.length>70?f.value.slice(0,67)+'…':f.value)}</mark></div><div class="m">${esc(f.label)}${f.note?`: ${esc(f.note)}`:''}, seen by ${src[f.source]}</div></div><button class="lnk" type="button" data-k="${esc(key(f))}">Not an issue</button></div>`).join('')||'<p>No findings. The sections below still show which rules matter for your use.</p>';
  $('restore').hidden=!ignored.size;
  // law
  const n=res.gdpr.filter(g=>g.st===2).length;
  $('gdl').textContent=res.flags.priv?'For private use most of this doesn’t bind you. It does show what a company would have to consider.':n?`${n} of these ${res.gdpr.length} questions clearly matter${n===1?'s':''} for your text.`:'Nothing here clearly applies to this text.';
  const ST=['Not here','Check this','Applies'],row=g=>`<div class="q"><span class="s" data-s="${g.st}">${ST[g.st]}</span><div><h3>${esc(g.q)}</h3><p class="r"><a href="${g.ref.u}" target="_blank" rel="noopener">${g.ref.t}</a></p></div><div><p>${esc(g.a)}</p>${g.when?`<p class="w">${g.when}</p>`:''}</div></div>`;
  $('gq').innerHTML=res.gdpr.map(row).join('');$('aq').innerHTML=res.ai.map(row).join('');
}
$('flist').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){ignored.add(b.dataset.k);render()}});
$('restore').addEventListener('click',()=>{ignored.clear();render()});

// ---------- copy
async function copy(btn,t,ok){const o=btn.dataset.t||(btn.dataset.t=btn.textContent);
  try{await navigator.clipboard.writeText(t);btn.textContent=ok}
  catch{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:0;opacity:0';document.body.append(a);a.select();let k=false;try{k=document.execCommand('copy')}catch{}a.remove();btn.textContent=k?ok:'Copy was blocked'}
  setTimeout(()=>btn.textContent=o,2200)}
$('copyclean').addEventListener('click',e=>copy(e.currentTarget,last.cleanText,'Copied, now read it through'));
$('copyrep').addEventListener('click',e=>copy(e.currentTarget,report(),'Report copied'));
function report(){ // never contains the pasted text or the values found
  const {res,F,after,matrix}=last,N=x=>R.LEVELS[x].name,ST=['Not here','Check','Applies'],c={};F.forEach(f=>c[f.label]=(c[f.label]||0)+1);
  return [`CAN I PASTE THIS INTO AI?`,`Answer: ${N(res.level)}`,`Date: ${new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}`,...($('pend').hidden?[]:[`Note: ${$('pend').textContent}`]),'',
   'YOUR ANSWERS',`Tool: ${R.TOOLS[A.tool]}`,`Context: ${R.ROLES[A.role]}`,`Purpose: ${R.PURPOSES[A.purpose]}`,`About: ${R.WHO[A.who]}`,...(last.asks?[`Anyone under 18: ${R.MINOR[last.ctx.minor]}${last.ctx.minorAuto&&last.hint?' (suggested by the text)':''}`]:[]),`Confidential: ${R.CONF[A.conf]}`,'',
   'FOUND (values left out on purpose)',...(Object.keys(c).length?Object.entries(c).map(([k,v])=>`- ${k}: ${v}`):['- Nothing']),'',
   'WHY',...(res.issues.length?res.issues.flatMap(i=>[`- [${i.level?R.LEVELS[i.level].short:'Good to know'}] ${i.title}`,`  ${i.why}`,`  Do: ${i.act}`,`  See: ${i.law.map(l=>l.t).join('; ')}`]):['- No rule was triggered']),'',
   'SAME TEXT, OTHER TOOL (as it is / cleaned up)',...matrix.map(([t,a,b])=>`- ${R.TOOLSHORT[t]}: ${R.LEVELS[a].short} / ${R.LEVELS[b].short}`),'',
   'GDPR',...res.gdpr.filter(g=>g.st).map(g=>`- [${ST[g.st]}] ${g.ref.t}. ${g.q} ${g.a}`),'',
   'EU AI ACT',...res.ai.filter(g=>g.st).map(g=>`- [${ST[g.st]}] ${g.ref.t}. ${g.q} ${g.a} (${g.when})`),'',
   'General information for awareness, not legal advice. “Nothing found” does not mean “safe”.'].join('\n')}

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
    $('rbar').hidden=false;$('rbar').firstElementChild.style.width=Math.min(100,got/TOTAL*100)+'%';$('rst').textContent=`${ramStep?'Reading names, still loading the second model':'Loading'}, ${Math.round(got/1e6)} of ${Math.round(TOTAL/1e6)} MB`}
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
    if(off){$('rst').textContent='Starting';await tick()}
    if(!ramStep){
      worker?.terminate();startWorker();
      const f=off?{wasm:tag('a-wasm',SZ.wasm),vocab:tag('a-vocab',SZ.vocab),onnx:tag('a-onnx',SZ.edge)}
        :await Promise.all([get('model/ort.wasm',SZ.wasm),get('model/vocab.txt',SZ.vocab),get('model/rampart-edge.txt',SZ.edgeB64)]).then(([wasm,vocab,t])=>({wasm,vocab,onnx:dec(t,SZ.edge)}));
      await boot({op:'edge',...f});ramStep=1;readRampart();
    }
    if(off){$('rst').textContent='Reading names, starting the second model';await tick()}
    const f2=off?{vocab:tag('a-vocab2',SZ.vocab2),onnx:tag('a-onnx2',SZ.orig)}
      :await Promise.all([get('model/rampart-original-vocab.txt',SZ.vocab2),get('model/rampart-original.txt',SZ.origB64)]).then(([vocab,t])=>({vocab,onnx:dec(t,SZ.orig)}));
    await boot({op:'original',...f2});ramStep=2;ramState='ready';$('rbar').hidden=true;readRampart();
  }catch(e){console.warn('Rampart did not load:',e);ramState='failed';$('rbar').hidden=true;$('rst').textContent=ramStep?'Only the small model loaded, so many names will be missed.':'Could not load. The rules still work, but most names will be missed.';$('rgo').textContent='Try again';$('rgo').hidden=MODE==='offline';pending()}
}
let slow=false,slowT;
function pending(){const t=$('text').value.trim(),w=!t?'':ramState==='ready'?(slow?'Still reading the text for names, so this answer may change.':''):ramState==='loading'?'The name finder is still loading, so names may be missing from this answer.':'The name finder isn’t loaded, so names may be missing from this answer.';$('pend').textContent=w;$('pend').hidden=!w}
$('rgo').addEventListener('click',()=>loadRampart());
let edgeSpans=[];
function readRampart(){
  clearTimeout(slowT);slow=false;pending();if(!ramStep)return;const t=$('text').value;
  if(!t.trim()){if(ramState==='ready')$('rst').textContent='Ready';return}
  if(ramState==='ready')$('rst').textContent='Reading';
  slowT=setTimeout(()=>{slow=true;pending()},700);worker.postMessage({op:'read',run,text:t.slice(0,MAX)});
}
function onRead(m){ // only messages about the current text get here
  const t=$('text').value,full=ramState==='ready',stop=s=>{clearTimeout(slowT);slow=false;pending();if(full)$('rst').textContent=s};
  if(m.part==='edge'){edgeSpans=fromRampart(t,m.spans);ramSpans=[...edgeSpans,...ramSpans.filter(f=>f.source==='rampart')];render()}
  else if(m.part==='original'){ramSpans=[...edgeSpans,...fromOriginal(t.slice(0,MAX),m.tokens)];render()}
  else if(m.progress){if(full&&slow)$('rst').textContent=`Reading, ${Math.round(m.progress*100)}%`}
  else if(m.done)stop(t.length>MAX?`Done, first ${MAX.toLocaleString('en')} characters only`:'Done');
  else if(m.error){console.warn(m.error);stop('Could not read this text')}
}

// ---------- Gemini Nano (optional)
let nBusy=false;
async function nanoUI(){
  if(nBusy)return;const b=$('ngo'),st=$('nst'),t=$('text').value,me=run,a=await Nano.status();if(me!==run)return;
  b.hidden=true;b.disabled=false;b.textContent='Ask Gemini Nano too';
  if(a==='missing'||a==='unavailable'){st.textContent=window.self===window.top?'Not available. It needs Chrome 148 or later on a capable computer.':'Not available inside another page. Open this page on its own, in Chrome on a computer.';return}
  if(nanoNote){st.textContent=nanoNote;return}
  const {ok,skipped}=Nano.parts(t);
  if(!ok.length){st.textContent=skipped.some(x=>x.l==='nl')?'Skipped: this text is in Dutch':'Skipped: too short, or a language it doesn’t support';return}
  st.textContent=a==='available'?(skipped.length?'Ready for the paragraphs that aren’t in Dutch':'Ready'):'Chrome has to download the model first. That takes several GB and 22 GB of free space.';
  if(a!=='available')b.textContent='Download and ask';b.hidden=false;
}
$('ngo').addEventListener('click',async()=>{const me=run,t=$('text').value;nBusy=true;$('ngo').disabled=true;$('nst').textContent='Reading';
  try{const r=await Nano.read(t,p=>{if(p<1)$('nst').textContent=`Downloading, ${Math.round(p*100)}%`;else $('nst').textContent='Reading'});
    if(me===run){nanoSpans=r.spans;nanoNote=`Done, ${r.spans.length||'no'} suggestion${r.spans.length===1?'':'s'}${r.skipped?`, ${r.skipped} paragraph${r.skipped>1?'s':''} skipped`:''}`;render()}}
  catch(e){console.warn(e);nanoNote='Gemini Nano could not read this text'}
  nBusy=false;nanoUI()});

// ---------- licences
$('hostnote').hidden=MODE==='offline';
$('lic').addEventListener('toggle',async()=>{const p=$('lict');if(!$('lic').open||p.textContent)return;p.textContent='Loading';
  try{if(MODE==='offline'){const t=$('a-lic').textContent.trim();p.textContent=new TextDecoder().decode(Uint8Array.from(atob(t),c=>c.charCodeAt(0)))}else{const r=await fetch('licenses.txt');if(!r.ok)throw 0;p.textContent=await r.text()}}
  catch{p.textContent='Could not load. The same texts are in the licenses folder of the source code.'}});

// ---------- start
const eye=new IntersectionObserver(e=>{const r=e[0];$('bar').hidden=r.isIntersecting||r.boundingClientRect.top<0||!$('text').value.trim()},{threshold:.15});
$('text').value=SAMPLES[0].t;showAnswers();render();nanoUI();eye.observe($('verdict'));
if(navigator.connection?.saveData&&MODE==='web'){$('rst').textContent='Not loaded, because data saver is on';$('rgo').hidden=false;pending()}else setTimeout(loadRampart,300);
