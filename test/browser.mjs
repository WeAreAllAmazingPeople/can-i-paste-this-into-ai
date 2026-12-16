// End-to-end check of both builds in Chrome. Needs Chrome; set CHROME_PATH if it isn't found.
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import assert from 'node:assert/strict';
// Served like GitHub Pages does it: in a subfolder, and without security headers from the server.
const SUB="/can-i-paste-this-into-ai/";
const T={html:'text/html',js:'text/javascript',wasm:'application/wasm',txt:'text/plain'};
const srv=http.createServer((q,r)=>{const f=path.join('dist/web',q.url===SUB?'index.html':path.normalize(q.url.replace(SUB,'/')));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[f.split('.').pop()]||''});r.end(d)})});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const WEB=`http://127.0.0.1:${srv.address().port}${SUB}`,OFF='file://'+path.resolve('dist/Can-I-paste-this-into-AI-offline.html'),SHOT=process.env.SHOTS;
const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
const ok=m=>console.log('ok   '+m);let bad=0;const step=async(m,f)=>{try{await f();ok(m)}catch(e){bad++;console.log('FAIL '+m+'\n     '+String(e.message).split('\n')[0])}};
const open=async(url,w,h,o={},init)=>{const c=await b.newContext({viewport:{width:w,height:h},...o}),p=await c.newPage();p.errs=[];p.ext=[];p.on('pageerror',e=>p.errs.push(String(e)));
  p.on('request',r=>{if(!r.url().startsWith(WEB)&&!/^(file|data|blob):/.test(r.url()))p.ext.push(r.url())});if(init)await p.addInitScript(init);await p.goto(url);return p};
const ready=p=>p.locator('#rst',{hasText:/^Done$/}).waitFor({timeout:40000});
const shot=(p,n,o={})=>SHOT?p.screenshot({path:`${SHOT}/${n}.png`,...o}):0;
const EXPECT=[['Patient note (Dutch)','clean'],['Job applicant','stop'],['Config file','clean'],['Strategy memo (Dutch)','stop'],['Trouble with the boss (Dutch)','cond'],['Pupil at school (Dutch)','clean'],['Harmless question','clear']];
for(const [n,url] of [['online',WEB],['offline',OFF]]){
  const p=await open(url,1280,900);
  await step(`${n}: both Rampart models load and read the text`,async()=>{await ready(p);assert.equal(await p.locator('#pend').isHidden(),true)});
  for(const [i,[name,lvl]] of EXPECT.entries())await step(`${n}: example "${name}" gives ${lvl}`,async()=>{await p.locator('#samples button').nth(i).click();await p.waitForTimeout(600);assert.equal(await p.locator('#verdict').getAttribute('data-l'),lvl);if(n==='online')await shot(p,`example-${i+1}-${lvl}`)});
  await step(`${n}: no script errors, no requests to other sites`,()=>{assert.deepEqual(p.errs,[]);assert.deepEqual(p.ext.filter(u=>u!=='https://example.com/'),[])});
  await step(`${n}: a newer text cancels the old one`,async()=>{await p.fill('#text','Pieter Janssens is tevreden. '.repeat(1500));await p.waitForTimeout(900);await p.fill('#text','Emma Claes called.');await p.locator('#rst',{hasText:/^Done$/}).waitFor({timeout:8000});assert.ok(!/Pieter/.test(await p.locator('#flist').innerText()))});
  await step(`${n}: the name list finds a lone first name`,async()=>{await p.fill('#text','Koen kwam te laat.');await p.locator('#flist .m',{hasText:'list of first names'}).waitFor({timeout:5000})});
  await step(`${n}: places, companies and Claude are not taken for people, real names are`,async()=>{await p.fill('#text','Vraag Claude om hulp. De vestiging van Colruyt in Edegem levert aan Marokko. Els en Wim De Smet zijn op de hoogte.');await p.waitForTimeout(500);await p.locator('#rst',{hasText:/^Done$/}).waitFor({timeout:8000});
    assert.deepEqual(await p.locator('#flist mark').allInnerTexts(),['Els','Wim De Smet'])});
  await step(`${n}: finds a plain name the first version missed`,async()=>{await p.fill('#text','Sarah Mertens called yesterday.');await p.locator('#flist mark',{hasText:/^Sarah Mertens$/}).waitFor({timeout:5000})});
  if(n==='offline')await step('offline: a 60,000-character text is read, and the page never freezes for over half a second',async()=>{await p.evaluate(()=>{window.__m=0;let l=performance.now();const f=()=>{const n=performance.now();window.__m=Math.max(window.__m,n-l);l=n;setTimeout(f,10)};f()});const t='Het project loopt goed en Pieter Janssens is tevreden over de planning van deze week. '.repeat(710);const a=Date.now();await p.fill('#text',t);await p.waitForTimeout(400);await p.locator('#rst',{hasText:/^Done/}).waitFor({timeout:60000});const m=Math.round(await p.evaluate('window.__m'));console.log('     took '+((Date.now()-a)/1000).toFixed(1)+' s, longest freeze '+m+' ms');assert.ok(m<500)});
  await step(`${n}: the page cannot send anything to another site`,async()=>assert.equal(await p.evaluate(()=>fetch('https://example.com').then(()=>'sent',()=>'blocked')),'blocked'));
  await step(`${n}: the question about minors appears, fills itself in, and follows the own answer`,async()=>{const on=id=>p.locator('#'+id).isChecked(),vis=()=>p.locator('#minorq').isVisible();
    await p.locator('#samples button').last().click();await p.waitForTimeout(500);assert.equal(await vis(),false);
    await p.locator('#samples button',{hasText:'Pupil'}).click();await p.waitForTimeout(500);assert.equal(await vis(),true);assert.ok(await on('minor-yes'));assert.match(await p.innerText('#minornote'),/Filled in because/);assert.match(await p.innerText('#issues'),/Someone in it is under 18/);
    await p.locator('label:has(#minor-no)').click();assert.ok(await on('minor-no'));assert.equal(await p.locator('#minornote').isHidden(),true);assert.match(await p.innerText('#issues'),/you said nobody is under 18/);
    await p.locator('label:has(#who-me)').click();assert.equal(await vis(),false);
    await p.click('#clear');await p.locator('label:has(#who-others)').click();await p.fill('#text','Dit is een gewone zin over iemand.');await p.waitForTimeout(500);assert.ok(await on('minor-unsure'));
    await p.fill('#text','Mijn zoon van 9 slaapt slecht.');await p.waitForTimeout(500);assert.ok(await on('minor-yes'))});
  await step(`${n}: shows all licence texts`,async()=>{await p.locator('#lic summary').click();await p.locator('#lict',{hasText:'Copyright (c) 2026 Amazing People'}).waitFor({timeout:8000});const t=await p.locator('#lict').textContent();
    for(const x of ['Copyright 2026 National Design Studio','CC0 1.0 Universal','Copyright (c) Microsoft Corporation','Apache License','Faker','Pieter-Jan Scheir','SIL OPEN FONT LICENSE','University of Illinois','protocolbuffers/protobuf'])assert.ok(t.includes(x),x)});
  if(n==='online'){await p.locator('#samples button').first().click();await p.waitForTimeout(600);await shot(p,'desktop-full',{fullPage:true});
    await step('online: "Not an issue" updates the findings, and can be undone',async()=>{const c=()=>p.locator('#flist .f').count(),a=await c();await p.locator('#flist button').first().click();assert.equal(await c(),a-1);await p.click('#restore');assert.equal(await c(),a)});
    await step('online: the copied report leaves out the values found',async()=>{await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__c=t}}}));await p.click('#copyrep');const t=await p.evaluate('window.__c');assert.match(t,/Answer: Not yet/);assert.ok(!/Annelies|84\.03\.12|0470/.test(t));if(SHOT)fs.writeFileSync(path.join(SHOT,'../sample-report.txt'),t)});
    await step('online: the cleaned-up copy has placeholders and no identifiers',async()=>{await p.click('#copyclean');const t=await p.evaluate('window.__c');assert.match(t,/\[NAME_1\]/);assert.ok(!/Annelies|Wouters|84\.03\.12|0470|Kerkstraat/.test(t));if(SHOT)fs.writeFileSync(path.join(SHOT,'../sample-cleaned.txt'),t)})}
}
{const c=await b.newContext(),p=await c.newPage();let go;const hold=new Promise(r=>go=r);await p.route('**/rampart-original.txt',async r=>{await hold;await r.abort()});await p.goto(WEB);
  await step('online: warns while names may still be missing',()=>p.locator('#pend',{hasText:'still loading'}).waitFor({timeout:15000}));
  await step('online: the small model already works in the meantime, for a name that is not on the list',async()=>{await p.fill('#text','Invoice for Oluwaseun Adeyemi, customer number 884213, total 240 euro.');await p.locator('#flist .m',{hasText:'Rampart Edge'}).first().waitFor({timeout:20000})});
  go();await step('online: says so when the large model fails, and offers a retry',async()=>{await p.locator('#pend',{hasText:'isn’t loaded'}).waitFor({timeout:15000});assert.equal(await p.locator('#rgo').isVisible(),true)});
  await p.unroute('**/rampart-original.txt');await step('online: the retry works',async()=>{await p.click('#rgo');await ready(p);assert.equal(await p.locator('#pend').isHidden(),true)})}
for(const scheme of ['light','dark']){const p=await open(WEB,390,844,{colorScheme:scheme});await ready(p).catch(()=>{});await step(`phone ${scheme}: no sideways scrolling`,async()=>assert.equal(await p.evaluate('document.documentElement.scrollWidth'),390));await shot(p,`phone-${scheme}-full`,{fullPage:true})}
const mock=()=>{window.__p=[];Object.defineProperty(window,'LanguageModel',{value:{availability:async()=>'available',create:async()=>({clone:async()=>({prompt:async t=>{window.__p.push(t);return JSON.stringify({items:[{quote:'the only female surgeon in Ghent',kind:'identifies a person',reason:'<b>Unique</b> role'},{quote:'not in the text',kind:'business secret',reason:'x'}]})},destroy(){}}),destroy(){}})}})};
const g=await open(OFF,1280,900,{},mock);
await step('Gemini Nano (SIMULATED): skips a Dutch text',()=>g.locator('#nst',{hasText:'Skipped: this text is in Dutch'}).waitFor({timeout:5000}));
await step('Gemini Nano (SIMULATED): gets only the English paragraph; invented quotes are dropped; markup is escaped',async()=>{
  await g.fill('#text','Dit is een tekst in het Nederlands die niet naar Nano mag gaan, omdat het model dat niet kan.\n\nPlease help me write a message to the only female surgeon in Ghent about the delay in the schedule.');
  await g.locator('#nst',{hasText:'Ready for the paragraphs'}).waitFor({timeout:5000});await g.click('#ngo');await g.locator('#nst',{hasText:/^Done, 1 suggestion, 1 paragraph skipped$/}).waitFor({timeout:5000});
  const s=await g.evaluate('window.__p');assert.equal(s.length,1);assert.ok(!/Nederlands/.test(s[0]));assert.equal(await g.locator('#flist b').count(),0)});
console.log(`\nChrome ${b.version()}. ${bad?bad+' FAILED':'All checks passed'}.`);await b.close();srv.close();process.exit(bad?1:0);
