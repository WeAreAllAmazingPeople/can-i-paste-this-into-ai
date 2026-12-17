import test from 'node:test';import assert from 'node:assert/strict';
import {detect,fromRampart,fromOriginal,fromNames,plausible,childSignal,finalize,clean,lang,guessPurpose} from '../src/detect.js';
import {evaluate,PURPOSE_GROUPS,LEVELS} from '../src/rules.js';import EN from '../src/lang/en.js';import NL from '../src/lang/nl.js';import FR from '../src/lang/fr.js';import {pickLang} from '../src/lang/index.js';import fs from 'node:fs';
import {parts} from '../src/nano.js';
const has=(t,type,v)=>assert.ok(detect(t).some(f=>f.type===type&&f.value===v),`${type} "${v}" not found in: ${JSON.stringify(detect(t).map(f=>[f.type,f.value]))}`);
const none=(t,...types)=>assert.deepEqual(detect(t).filter(f=>types.length?types.includes(f.type):true).map(f=>f.value),[]);
const base={tool:'free',role:'work',purpose:'general',who:'others',conf:'no'};
const {tools:TOOLS,roles:ROLES,purposes:PURPOSES,who:WHO,conf:CONF,minor:MINOR}=EN;
const ev=(t,c={},now,T=EN)=>evaluate({...base,guess:guessPurpose(t),...c},detect(t),{now,t:T});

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

// ---- three languages
const ALL=[['Dutch',NL],['French',FR]];
const ENGLISH=/\b(the|and|you|your|with|this|that|not|are|from|they|clean(ed)? up|paste|applies)\b/i;
for(const [L,X] of ALL)test(`English and ${L} have exactly the same texts`,()=>{const walk=(a,b,p)=>{assert.deepEqual(Object.keys(b).sort(),Object.keys(a).sort(),p);for(const k in a){assert.equal(typeof b[k],typeof a[k],p+k);if(typeof a[k]==='object')walk(a[k],b[k],p+k+'.');else if(typeof a[k]==='function')assert.equal(b[k].length,a[k].length,p+k);else assert.ok(b[k].trim(),p+k)}};
  const bare=({labels,placeholders,...x})=>x;walk(bare(EN),bare(X),'');assert.deepEqual(PURPOSE_GROUPS.flat().sort(),Object.keys(PURPOSES).sort());assert.equal(LEVELS.length,EN.levels.length);assert.equal(PURPOSE_GROUPS.length,EN.pgroups.length)});
for(const [L,X] of ALL)test(`every label and placeholder the finders can give has a ${L} word`,()=>{const src=fs.readFileSync(new URL('../src/detect.js',import.meta.url),'utf8');
  const words=[...src.matchAll(/'([A-Z][^'\n]{2,60})'/g)].map(m=>m[1]),caps=[...new Set(words.filter(w=>/^[A-Z_]+$/.test(w)&&w.length>1))],lab=[...new Set(words.filter(w=>/^[A-Z][A-Za-z]*[a-z ,(]/.test(w)&&!/^[A-Z_]+$/.test(w)))];
  assert.ok(lab.length>35,lab.length);assert.deepEqual(lab.filter(l=>l!=='Claude'&&!X.labels[l]),[]);assert.ok(caps.length>14);assert.deepEqual(caps.filter(c=>!/^(GOV_ID|FINANCIAL|OTHER_ID|GIVEN_NAME|STREET_NAME)$/.test(c)&&!X.placeholders[c]),[],'the names left out here are Rampart’s own and never shown');
  for(const k of ['identifies a person','sensitive about a person','business secret'])assert.ok(X.labels['Possibly: '+k])});
for(const [L,X] of ALL)test(`every combination of answers gives the same verdict in ${L}, fully in ${L}`,()=>{let n=0;const T=['x','Patiënt an@x.be, rijksregisternummer 85.07.30-033.28, diabetes, vertrouwelijk, strafblad, leerling','sollicitant, All rights reserved'];
  for(const t of T)for(const tool in TOOLS)for(const role in ROLES)for(const purpose in PURPOSES)for(const who in WHO)for(const conf in CONF)for(const minor in MINOR){const c={tool,role,purpose,who,conf,minor},a=ev(t,c),b=ev(t,c,undefined,X);n++;
    assert.equal(b.level,a.level);assert.deepEqual(b.issues.map(i=>[i.key,i.level,i.law.length]),a.issues.map(i=>[i.key,i.level,i.law.length]));assert.deepEqual([...b.gdpr,...b.ai].map(g=>g.st),[...a.gdpr,...a.ai].map(g=>g.st));
    const s=JSON.stringify([b.issues.map(({ev,law,...i})=>[i,law.map(l=>l.t)]),b.gdpr.map(g=>[g.q,g.a,g.ref.t]),b.ai.map(g=>[g.q,g.a,g.when,g.ref.t])]);assert.ok(!/undefined|NaN|\[object/.test(s));assert.ok(!ENGLISH.test(s),s.match(ENGLISH)?.[0]+' in '+s.slice(Math.max(0,s.search(ENGLISH)-60),s.search(ENGLISH)+60))}
  assert.equal(n,11232)});
for(const [L,X] of ALL)test(`no English left in the fixed ${L} texts`,()=>{const walk=(o,p)=>{for(const k in o){if(p===''&&['url','samples'].includes(k))continue;const v=o[k];if(typeof v==='object')walk(v,p+k+'.');else if(typeof v==='string')assert.ok(!ENGLISH.test(v.replace(/<[^>]*>/g,' ')),p+k+': '+v.slice(0,90))}};walk(X,'')});
test('language: link, then saved choice, then the browser, then English',()=>{assert.equal(pickLang('?lang=nl','en',['en']),'nl');assert.equal(pickLang('?lang=xx','nl',['en']),'nl');assert.equal(pickLang('','nl',['en-GB']),'nl');assert.equal(pickLang('','',['nl-BE','en']),'nl');assert.equal(pickLang('','',['fr-BE','nl-BE','en']),'fr');assert.equal(pickLang('','',['de-BE','nl-BE','fr']),'nl');
  assert.equal(pickLang('','',['en-US','nl']),'en');assert.equal(pickLang('','',['es-ES','de']),'en');assert.equal(pickLang('','',undefined),'en');assert.equal(pickLang('?lang=constructor','__proto__',['toString']),'en')});
test('Dutch placeholders are used in the cleaned-up copy, and are not found again',()=>{const t=NL.samples[0].t,F=s=>finalize(s,[...detect(s),...fromNames(s)]),c=clean(t,F(t),NL.placeholders);assert.match(c,/\[NAAM_1\]/);assert.match(c,/\[GEBOORTEDATUM_1\]/);assert.ok(!/Annelies|84\.03\.12|0470|Kerkstraat/.test(c));assert.deepEqual(F(c).filter(f=>f.ph).map(f=>f.value),[])});
test('examples give the same findings in all languages',()=>{const c=s=>[...new Set(finalize(s,[...detect(s),...fromNames(s)]).map(f=>f.cat))].sort();for(const [,X] of ALL)EN.samples.forEach((s,i)=>assert.deepEqual(c(X.samples[i].t),c(s.t),s.n))});
test('French placeholders are used in the cleaned-up copy, and are not found again',()=>{const t=FR.samples[0].t,F=s=>finalize(s,[...detect(s),...fromNames(s)]),c=clean(t,F(t),FR.placeholders);assert.match(c,/\[NOM_1\]/);assert.ok(!/Sophie|84\.03\.12|0470|Rue de/.test(c));assert.deepEqual(F(c).filter(f=>f.ph).map(f=>f.value),[])});
test('finds French addresses, health words, ages and classes, and leaves look-alikes alone',()=>{const F=s=>finalize(s,[...detect(s),...fromNames(s)]).map(f=>f.value);
  for(const [s,v] of [['Il habite Rue de Bruxelles 14, 5000 Namur.','Rue de Bruxelles 14, 5000 Namur'],['Avenue Louise 149','Avenue Louise 149'],['Elle a un diabète.','diabète'],['Il prend des médicaments.','médicaments'],['Elle est hospitalisée.','hospitalisée'],['Ma fille Léa de 12 ans dort mal.','de 12 ans'],['Elle n’a que 8 ans.','8 ans'],['Noé est dans la classe de 3B avec les autres.','3B'],['Noé est en 2e primaire.','2e primaire'],['Elle est syndiquée.','syndiquée']])assert.ok(F(s).includes(v),s+' -> '+F(s));
  for(const s of ['Place your order before 5 pm','Le film en 3D et la 5G, en 4G.','Bijlagen 3A en 3B zijn klaar.','Son contrat de 12 ans est fini.','Je soupçonne que le parlement vote pour la loi.','Une allée avec 12 arbres'])assert.deepEqual(F(s),[],s)});
test('a French job application is recognised as such',()=>{for(const t of ['Évaluez ce candidat','Le recrutement de demain','L’entretien d’embauche'])assert.equal(guessPurpose(t),'hr')});
test('trims loose words the models put in front of a French street name',()=>{const t='Diabète de type 2 et vit seule, Rue de Bruxelles 14, 5000 Namur.',r=(s,v)=>{const a=s.indexOf(v);return fromRampart(s,[{source:'model',type:'ADDRESS',start:a,end:a+v.length,probability:.9}])[0].value};
  assert.equal(r(t,'2 et vit seule, Rue de Bruxelles 14'),'Rue de Bruxelles 14');assert.equal(r('au 12 bis, rue de la Loi 3','12 bis, rue de la Loi 3'),'12 bis, rue de la Loi 3');assert.equal(r('at 5th Avenue 12','5th Avenue 12'),'5th Avenue 12');assert.equal(r('Kerkstraat 14, 9000 Gent','Kerkstraat 14, 9000 Gent'),'Kerkstraat 14, 9000 Gent')});
