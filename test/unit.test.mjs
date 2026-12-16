import test from 'node:test';import assert from 'node:assert/strict';
import {detect,fromRampart,fromOriginal,fromNames,plausible,childSignal,finalize,clean,lang,guessPurpose} from '../src/detect.js';
import {evaluate,TOOLS,ROLES,PURPOSES,WHO,CONF,MINOR} from '../src/rules.js';
import {parts} from '../src/nano.js';
const has=(t,type,v)=>assert.ok(detect(t).some(f=>f.type===type&&f.value===v),`${type} "${v}" not found in: ${JSON.stringify(detect(t).map(f=>[f.type,f.value]))}`);
const none=(t,...types)=>assert.deepEqual(detect(t).filter(f=>types.length?types.includes(f.type):true).map(f=>f.value),[]);
const base={tool:'free',role:'work',purpose:'general',who:'others',conf:'no'};
const ev=(t,c={},now)=>evaluate({...base,guess:guessPurpose(t),...c},detect(t),now);

test('finds structured identifiers',()=>{
  has('nummer 85.07.30-033.28','benat','85.07.30-033.28');has('IBAN BE68 5390 0754 7034,','iban','BE68 5390 0754 7034');has('kaart 4111 1111 1111 1111.','card','4111 1111 1111 1111');
  has('mail jan.peeters@firma.be','email','jan.peeters@firma.be');has('bel 0470 12 34 56 nu','phone','0470 12 34 56');has('of +32 9 123 45 67.','phone','+32 9 123 45 67');
  has('nummerplaat 1-ABC-123','plate','1-ABC-123');has('klantnummer 884213','ref','884213');has('BTW BE 0403.170.701','vat','BE 0403.170.701');has('Né le 12/03/1980.','dob','12/03/1980')});
test('rejects numbers with a wrong checksum',()=>{none('85.07.30-033.29','benat');none('BE68 5390 0754 7035','iban');none('4111 1111 1111 1112','card')});
test('finds addresses in Dutch and French',()=>{has('in de Kerkstraat 14, 9000 Gent.','address','Kerkstraat 14, 9000 Gent');has('au 12 rue de la Loi, 1000 Bruxelles.','address','12 rue de la Loi, 1000 Bruxelles')});
test('finds names next to a relation or title',()=>{has('Mijn baas Koen is lastig','firstname','Koen');has('Mevrouw De Smet belde','firstname','De Smet');has('haar broer Tom Wouters, vandaag','firstname','Tom Wouters')});
test('finds secrets',()=>{has('DB_PASSWORD=Zomer2026!','password','Zomer2026!');has('AKIAIOSFODNN7EXAMPLE','apikey','AKIAIOSFODNN7EXAMPLE');has('postgres://admin:hunter2@db.example.com/prod','connstr','postgres://admin:hunter2@db.example.com/prod')});
test('leaves ordinary text alone',()=>{['Write a formula that sums column B in Excel if column A says Paid.','Order 2026-12-01, version 1.2.3.4, total 1.234.567 euro','Schrijf een gedicht over de herfst in Antwerpen.','Ik ben 5 km op weg 12 en de markt 2026 groeit. Het wachtwoord is vergeten.','Van 01/02/2026 tot 31/12/2026 met budget 250 000 euro'].forEach(t=>none(t))});
test('treats info@ as a general mailbox, not a person',()=>assert.equal(detect('info@firma.be')[0].cat,'company'));
test('repairs or drops weak Rampart spans',()=>{const t='in de Kerkstraat 14, 9000 Gent. Summarise dit. haar broer Tom';
  const r=fromRampart(t,[{source:'model',type:'ADDRESS',start:10,end:25,probability:.7},{source:'model',type:'NAME',start:38,end:41,probability:.59},{source:'model',type:'ADDRESS',start:54,end:59,probability:.8}]);
  assert.deepEqual(r.map(x=>x.value),['Kerkstraat 14, 9000'])});
const tk=(t,...L)=>{let i=0;return L.map(([w,label,p=.9])=>{const start=t.indexOf(w,i);i=start+w.length;return{start,end:i,label,p}})};
const orig=(t,...L)=>fromOriginal(t,tk(t,...L)).map(f=>f.ph+':'+f.value);
test('groups word pieces from the original Rampart',()=>{
  assert.deepEqual(orig('Bel Sarah Mertens nu',['Sa','GIVEN_NAME'],['rah','GIVEN_NAME'],['Mer','SURNAME'],['tens','SURNAME']),['NAME:Sarah Mertens']);
  assert.deepEqual(orig('van Annelies De Smet?',['Annelies','GIVEN_NAME'],['De','O'],['Smet','O']),['NAME:Annelies De Smet']);
  assert.deepEqual(orig('met Bart Van den Broeck.',['Bart','GIVEN_NAME'],['Van','O'],['den','O'],['Broeck','SURNAME']),['NAME:Bart Van den Broeck']);
  assert.deepEqual(orig('Emma a appelé',['Emma','GIVEN_NAME'],['a','O']),['NAME:Emma']);
  assert.deepEqual(orig('in Meir 78, 2000 Antwerpen nu',['Meir','STREET_NAME'],['78','BUILDING_NUMBER'],['2000','ZIP_CODE'],['Antwerpen','CITY']),['ADDRESS:Meir 78, 2000 Antwerpen'])});
test('drops weak hits from the original Rampart',()=>{
  assert.deepEqual(orig('in zaal 3',['zaal','STREET_NAME'],['3','BUILDING_NUMBER']),[]);assert.deepEqual(orig('naar Antwerpen',['Antwerpen','CITY']),[]);
  assert.deepEqual(orig('de roos bloeit',['roos','GIVEN_NAME']),[]);assert.deepEqual(orig('Bel Emma',['Emma','GIVEN_NAME',.3]),[])});
test('three finders that agree give one finding, the widest',()=>{const t='Bel Nguyen Thi Lan',f=(s,e,source)=>({start:s,end:e,value:t.slice(s,e),type:'name',cat:'person',label:'Name',ph:'NAME',source});
  assert.deepEqual(finalize(t,[f(4,14,'rampart'),f(4,18,'edge')]).map(x=>x.value),['Nguyen Thi Lan'])});
const nm=t=>finalize(t,[...detect(t),...fromNames(t)]).filter(f=>f.ph==='NAME').map(f=>f.value);
test('the list finds first names, with or without a surname',()=>{
  assert.deepEqual(nm('Koen belde gisteren.'),['Koen']);assert.deepEqual(nm('Els en Wim De Smet komen.'),['Els','Wim De Smet']);assert.deepEqual(nm('Pieter-Jan Van den Broeck is ziek.'),['Pieter-Jan Van den Broeck']);
  assert.deepEqual(nm('wim claes belde met nathalie van damme en koen'),['wim claes','nathalie van damme','koen'])});
test('names that are also words need context',()=>{
  assert.deepEqual(nm('Roos is een kleur. Geef dit aan Roos.'),['Roos']);assert.deepEqual(nm('Mark de zinnen in het geel.'),[]);assert.deepEqual(nm('An Overview of AI'),[]);assert.deepEqual(nm('An Peeters komt.'),['An Peeters']);
  assert.deepEqual(nm('Victoria Falls is mooi. Victoria Lemmens ook.'),['Victoria Lemmens'])});
test('leaves streets, saints, brands and the AI called Claude alone',()=>['Het Jan Breydelstadion','Sint-Jan is een feestdag','Albert Heijn opent morgen','Vraag Claude Code om hulp','Vraag Claude om hulp','jan.peeters@firma.be'].forEach(t=>assert.deepEqual(nm(t),[])));
test('a known surname or first name on its own counts too',()=>{assert.deepEqual(nm('Jan Peeters belde. Peeters is boos.'),['Jan Peeters','Peeters']);assert.deepEqual(nm('Over Noor Claes. Noor heeft ruzie.'),['Noor Claes','Noor'])});
test('cleanup also replaces the age and the class of a child',()=>{const t='Noor Claes (9) uit 3B. Noor heeft ruzie.';assert.equal(clean(t,finalize(t,[...detect(t),...fromNames(t)])),'[NAME_1] [AGE_1] [CLASS_1]. [NAME_2] heeft ruzie.')});
test('drops places, companies and ordinary words that a model took for a name',()=>{for(const v of ['Edegem','Marokko','Philips','CNN','joodse bakkers','Meestal','Claude','Claude Code'])assert.equal(plausible(v),null,v);
  assert.equal(plausible('rijke Koen'),'Koen');for(const v of ['Sarah Mertens','Claude Dubois','Bart Van den Broeck','Özdemir','wim claes'])assert.equal(plausible(v),v)});
test('cleanup gives the same value the same placeholder',()=>{const s='Jan Peeters (jan@x.be) en Jan Peeters';const m=(a,b)=>({source:'model',type:'NAME',start:a,end:b,probability:.9});
  assert.equal(clean(s,finalize(s,[...detect(s),...fromRampart(s,[m(0,11),m(26,37)])])),'[NAME_1] ([EMAIL_1]) en [NAME_1]')});

test('verdict 0: nothing found',()=>assert.equal(ev('Explain how photosynthesis works.',{who:'none',role:'priv'}).level,0));
test('verdict 1: conditions with an approved account',()=>assert.equal(ev('mail jan.peeters@firma.be',{tool:'work'}).level,1));
test('verdict 2: clean up first in a free account',()=>assert.equal(ev('mail jan.peeters@firma.be').level,2));
test('verdict 3: confidential text in a free account, even after cleanup',()=>{const t='Strikt vertrouwelijk: mail jan.peeters@firma.be',c=detect(t).filter(f=>!f.ph);assert.equal(ev(t).level,3);assert.equal(evaluate(base,c).level,3)});
test('verdict 3: banned uses, whatever the tool',()=>{for(const p of ['fake','score'])for(const tool in TOOLS)assert.equal(ev('x',{purpose:p,tool}).level,3)});
test('secrets: clean up in any online tool, conditions on device',()=>{const t='DB_PASSWORD=Zomer2026!';for(const tool of ['free','unknown','work'])assert.equal(ev(t,{tool}).level,2);assert.equal(ev(t,{tool:'local'}).level,1)});
test('health plus identifier drops from 2 to 1 after cleanup',()=>{const t='De patiënt, mail an@x.be, heeft diabetes';assert.equal(ev(t).level,2);assert.equal(evaluate(base,detect(t).filter(f=>!f.ph)).level,1)});
test('AI Act dates switch from future to in force',()=>{const w=d=>ev('x',{},d).ai.find(a=>a.ref.t==='AI Act Art. 50').when;assert.match(w(new Date(2026,6,1)),/^Applies from/);assert.match(w(new Date(2026,11,16)),/^In force since/)});
test('every combination of answers gives a complete report',()=>{let n=0;const T=['x','Patiënt an@x.be, rijksregisternummer 85.07.30-033.28, diabetes, vertrouwelijk, strafblad, leerling','sollicitant, All rights reserved'];
  for(const t of T)for(const tool in TOOLS)for(const role in ROLES)for(const purpose in PURPOSES)for(const who in WHO)for(const conf in CONF)for(const minor in MINOR){
    const r=ev(t,{tool,role,purpose,who,conf,minor});n++;assert.ok(r.level>=0&&r.level<=3);assert.equal(r.gdpr.length,13);assert.equal(r.ai.length,7);
    assert.ok(!/undefined|NaN|\[object/.test(JSON.stringify(r)));for(const i of r.issues)assert.ok(i.title&&i.why&&i.act&&i.law.length&&i.law.every(l=>l.u.startsWith('https://')))}
  assert.equal(n,11232)});
test('cleanup never makes the verdict stricter',()=>{const t='Patiënt an@x.be, 85.07.30-033.28, diabetes. Mijn baas Koen. DB_PASSWORD=Zomer2026!';
  for(const tool in TOOLS)for(const role in ROLES)for(const purpose in PURPOSES)for(const who in WHO)for(const conf in CONF)for(const minor in MINOR){const c={...base,tool,role,purpose,who,conf,minor},F=detect(t);assert.ok(evaluate(c,F.filter(f=>!f.ph)).level<=evaluate(c,F).level)}});
test('language guess, and Nano never gets Dutch paragraphs',()=>{assert.equal(lang('Dit is een tekst die niet in het Engels is'),'nl');assert.equal(lang('This is a text that is not in Dutch'),'en');
  const p=parts('Dit is een tekst in het Nederlands die er niet naar toe mag.\n\nThis is the English part of the text that it can read.');assert.equal(p.ok.length,1);assert.equal(p.ok[0].l,'en');assert.equal(p.skipped.length,1)});

const kid=t=>childSignal(finalize(t,[...detect(t),...fromNames(t)]),new Date(2026,11,16));
test('recognises that a text is about a child',()=>{for(const t of ['Emma Peeters (9) slaat andere kinderen.','Onze dochter Lotte van 12 wordt gepest.','My son Arthur, age 7, struggles.','Een jongen uit 3B heeft problemen.','De 12-jarige Noah kwam te laat.','Emma, 9, houdt van lezen.','Elle a 11 ans et s’appelle Inès.','Léa, âgée de 8 ans, est absente.','Sie ist 15 und heißt Lena.','Geboortedatum: 03/04/2016',`Rijksregisternummer 16.04.03-001.${String(97-2160403001%97).padStart(2,'0')}`,'She is 14 and lives in Ghent.','He is a 6-year-old boy.','Mijn kind eet niet.','Hij is pas 10 jaar.','De tiener belde.','Noah Claes (14 jaar) is ziek.'])assert.ok(kid(t),t)});
test('does not take other numbers and words for a child',()=>{for(const t of ['Kind regards, Tom','Ik heb 12 jaar ervaring in sales.','Een 10-jarig bestaan vieren we groots.','Zie artikel 5 en Bijlage (3).','Artikel (3) en Stap (2) zijn klaar.','Il y a 12 ans, nous avons commencé.','A minor bug in version 3.','Emma, 34, woont in Leuven.','Emma Peeters (45) is manager.','De prijs is 12 euro.','Ze is 5 minuten te laat.','Een contract van 12 maanden.','Een korting van 12 procent.','Render dit in 3D en 4K.','Geboortedatum: 12/03/1984','Rijksregisternummer 84.03.12-998.39','Teams van 12 medewerkers','Average 15 and page 7.','Sarah Mertens, 5 years of experience.','Een 5-jarige overeenkomst.','Hij is 12 jaar getrouwd.','Brussel (1) en Gent (2) scoren goed.','Marktaandeel van 15% voor Philips (3)','Damage 12 and Stage 3 and package 4.','She is 5 minutes late.'])assert.ok(!kid(t),t+' -> '+kid(t)?.value)});
test('under 18: stricter in private use, clearer at work, and gone again after cleanup',()=>{const t='Emma Peeters belde.',F=[...detect(t),...fromNames(t)],e=c=>evaluate({...base,...c},F);
  assert.equal(e({role:'priv',minor:'no'}).level,1);assert.equal(e({role:'priv',minor:'yes'}).level,2);assert.equal(e({tool:'work',minor:'yes'}).level,1);assert.ok(e({minor:'yes'}).issues.some(i=>i.key==='minor'&&i.level===2));
  assert.equal(evaluate({...base,role:'priv',minor:'yes'},[]).level,1)});
test('under 18: only counts when other people can be in the text, and the own answer wins',()=>{const F=detect('De leerling belde.');
  assert.ok(!evaluate({...base,who:'me',minor:'yes'},F).issues.some(i=>i.key==='minor'));assert.equal(evaluate({...base,minor:'no',childHint:true},F).issues.find(i=>i.key==='minor').level,0);
  assert.equal(evaluate({...base,who:'unsure',minor:'yes',minorAuto:true},F).level,0);assert.equal(evaluate({...base,who:'unsure',minor:'yes'},F).level,1)});
test('intimate images of a minor: consent is never offered as a way out',()=>{for(const tool in TOOLS){const r=evaluate({...base,tool,purpose:'fake',who:'none',minor:'yes'},[]);assert.equal(r.level,3);assert.match(r.issues[0].title,/illegal/);assert.ok(!/without (explicit )?consent|explicit consent/.test(r.issues[0].act))}});
