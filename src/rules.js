// Rules: findings + answers -> verdict, reasons, legal references. No AI in here.
// All wording lives in src/lang/. This file only decides which text applies.
import EN from './lang/en.js';
export const PURPOSE_GROUPS=[['general','code','data','publish','bot'],['hr','edu','credit','justice','health'],['emotion','score','fake']];
export const LEVELS=['clear','cond','clean','stop'];
const HR={hr:'4',edu:'3',credit:'5',justice:'6 to 8'}; // points in Annex III of the AI Act
// the question only makes sense when other people may be in the text, or for images of a person
export const asksMinor=c=>c.who==='others'||c.who==='unsure'||c.purpose==='fake';
const uniq=a=>[...new Set(a)];

export function evaluate(c,F,{now=new Date(),t=EN}={}){
  const W=t.why,list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+t.and+a[a.length-1],label=f=>t.labels[f.label]||f.label;
  const names=f=>list(uniq(f.map(x=>t.ids[x.ph]||t.lc(label(x))))),topics=f=>list(uniq(f.map(x=>t.lc(label(x)))));
  const G=(n,x='')=>({t:t.ref.g(n,x),u:t.url.g(n)}),A=(n,x='')=>({t:t.ref.a(n,x),u:t.url.a(n)}),X3=p=>({t:t.ref.x3(p),u:t.url.annex3}),REC=n=>({t:t.ref.rec(n),u:t.url.rec(n)}),L=k=>({t:t.ref[k],u:t.url[k]});
  const by=k=>F.filter(x=>x.cat===k),I=[],push=(level,key,title,why,law,act,ev)=>I.push({level,key,title,why,law,act,ev});
  const secret=by('secret'),ids=[...by('id'),...by('fin')],person=by('person'),special=by('special'),crime=by('crime'),minor=by('minor'),hints=by('hint');
  const marks=by('marker').filter(x=>x.type==='marker'),strat=by('marker').filter(x=>x.type==='strategy'),copy=F.filter(x=>x.type==='copyright');
  const found=[...ids,...person],open=c.tool==='free'||c.tool==='unknown',loc=c.tool==='local',priv=c.role==='priv',tw=t.toolWord[c.tool];
  const me=c.who==='me',others=c.who==='others'||(c.who==='unsure'&&(found.length>0||(c.minor==='yes'&&!c.minorAuto))),fict=c.who==='none';
  const sensitive=[...special,...crime],kid=c.minor==='yes'&&asksMinor(c),decide=!!HR[c.purpose]||c.purpose==='data';

  if(secret.length)push(loc?1:2,'secret',W.secret.t,W.secret.w(loc),[G(32),G(5,'(1)(f)')],W.secret.a,secret);

  if(c.purpose==='fake'){const w=kid?W.fakeKid:W.fake;push(3,'ban',w.t,w.w,[A(5,'(1)(ba) and (bb)'),L('omni')],w.a)}
  if(c.purpose==='score')push(3,'ban',W.score.t,W.score.w,[A(5,'(1)(c) and (d)')],W.score.a);
  if(c.purpose==='emotion')push(priv?1:2,'emotion',W.emotion.t,W.emotion.w,[A(5,'(1)(f)'),X3('3 and 4'),G(5,'(1)(a)')],W.emotion.a);

  if(c.conf==='yes'||marks.length)push(open?3:1,'conf',W.conf.t(marks.length&&c.conf!=='yes'),W.conf.w({open,loc,tw}),[L('ts')],W.conf.a(open),marks);
  else if(c.conf==='unsure'||strat.length)push(1,'conf',W.confMaybe.t(strat.length>0),W.confMaybe.w,[L('ts')],W.confMaybe.a,strat);

  if(ids.length&&!fict){const be=ids.some(x=>x.type==='benat');push(loc?1:2,'ids',W.ids.t(names(ids)),W.ids.w(be),[G(5,'(1)(c)'),...(by('id').length?[G(87)]:[]),G(32),...(be?[L('nn')]:[])],W.ids.a,ids)}

  if(sensitive.length&&others)push(open&&found.length?2:1,'special',W.special.t(found.length>0,topics(sensitive)),W.special.w({sp:special.length>0,crime:crime.length>0,found:found.length>0,open,tw}),[...(special.length?[G(9)]:[]),...(crime.length?[G(10)]:[])],W.special.a(found.length>0),sensitive);
  else if(special.length&&me)push(1,'special',W.specialMe.t,W.specialMe.w,[G(9,'(2)'),G(17)],W.specialMe.a,special);

  if(kid&&others)push(open&&found.length?2:1,'minor',W.minor.t,W.minor.w({open,loc,priv,decide,tw}),[REC(38),...(priv?[]:[G(6,'(1)(f)'),G(35)]),...(!priv&&decide?[REC(71)]:[])],W.minor.a(found.length>0),minor);
  else if(c.minor==='unsure'&&others)push(1,'minor',W.minorMaybe.t,W.minorMaybe.w,[REC(38)],W.minorMaybe.a);
  else if(c.minor==='no'&&others&&c.childHint)push(0,'minor',W.minorNo.t,W.minorNo.w,[REC(38)],W.minorNo.a,minor);

  if(others&&(person.length||c.who==='others')){
    const title=W.people.t(person.length?names(person):'');
    if(priv)push(open&&sensitive.length?2:1,'people',title,W.peoplePriv.w,[G(2,'(2)(c)')],W.peoplePriv.a,person);
    else push(open&&person.length?2:1,'people',title,W.people.w({open,loc,tw}),[G(4,'(1)'),G(5,'(1)(c)'),G(6),...(loc?[]:[G(28)])],W.people.a({open,person:person.length>0}),person);
  }else if(me&&person.length)push(1,'people',W.mine.t,W.mine.w,[G(13),G(17)],W.mine.a,person);
  else if(fict&&found.length)push(0,'fict',W.fict.t,W.fict.w,[G(4,'(1)')],W.fict.a,found);

  if(HR[c.purpose])push(open?3:1,'risk',W.risk.t(t.hr[c.purpose]),W.risk.w({open,tw}),[X3(HR[c.purpose]),A(6),A(26),A(25,'(1)(c)'),G(22),G(35)],W.risk.a);
  if(c.purpose==='health')push(open?3:1,'risk',W.health.t,W.health.w,[L('mdr'),A(6,'(1)'),G(9,'(2)(h)')],W.health.a);
  if(c.purpose==='data'&&others&&!priv)push(1,'data',W.data.t,W.data.w,[G(4,'(4)'),G(35)],W.data.a);
  if(c.purpose==='publish')push(1,'pub',W.pub.t,W.pub.w,[A(50,'(4)')],W.pub.a);
  if(c.purpose==='bot')push(1,'bot',W.bot.t,W.bot.w,[A(50,'(1)'),G(5,'(1)(f)')],W.bot.a);
  if(c.guess&&c.guess!==c.purpose&&c.guess!=='code'&&!HR[c.purpose])push(1,'guess',W.guess.t(t.lc(t.purposes[c.guess])),W.guess.w,[X3(HR[c.guess])],W.guess.a);
  if(copy.length)push(1,'copy',W.copy.t,W.copy.w,[L('cr')],W.copy.a,copy);
  if(hints.length)push(1,'nano',W.nano.t,W.nano.w,[G(4,'(1)')],W.nano.a,hints);

  I.sort((a,b)=>b.level-a.level);
  const level=I.reduce((m,x)=>Math.max(m,x.level),0);

  // ---- the two lists of questions. status: 2 applies, 1 check, 0 not triggered
  const pd=others||me,on=pd&&!priv,hr=!!HR[c.purpose],q=t.gdpr,a=t.ai,kidHere=kid&&others,kidMaybe=c.minor==='unsure'&&others,dpia=on&&(hr||c.purpose==='health'||special.length>0||kidHere);
  const row=(ref,text,st,answer,when)=>({ref,q:text.q,st,...(when?{when}:{}),a:answer});
  const gdpr=[
   row(G(2,'(2)(c)'),q.scope,priv?0:pd?2:c.who==='unsure'?1:0,priv?q.scope.priv:pd?q.scope.yes:c.who==='unsure'?q.scope.unsure:q.scope.no),
   row(G(4,'(1)'),q.pd,pd&&found.length?2:pd||c.who==='unsure'?1:0,found.length&&!fict?q.pd.yes(names(found)):q.pd.no),
   row(G(9),q.special,special.length?(pd?2:1):0,special.length?q.special.yes(topics(special),pd):q.special.no),
   row(G(10),q.crime,crime.length?(pd?2:1):0,crime.length?q.crime.yes:q.crime.no),
   row({t:t.ref.r38,u:t.url.rec(38)},q.child,kidHere?(priv?1:2):kidMaybe?1:0,kidHere||kidMaybe?q.child.yes(kidHere):q.child.no),
   row(G(5,'(1)(b)–(c)'),q.min,on?2:pd?1:0,pd?q.min.yes:q.min.no),
   row(G(6),q.basis,on?1:0,on?q.basis.yes:q.notNeeded),
   row(G(13),q.know,on&&others?1:0,on&&others?q.know.yes:q.notNeeded),
   row(G(28),q.dpa,!on||loc?0:c.tool==='work'?1:2,loc?q.dpa.loc:!on?q.notNeeded:c.tool==='work'?q.dpa.work:q.dpa.open),
   row(G(44),q.eu,!on||loc?0:1,loc?q.eu.loc:!on?q.eu.no:q.eu.yes),
   row(G(22),q.auto,hr?2:c.purpose==='data'?1:0,hr?q.auto.yes(kidHere):q.auto.no),
   row(G(35),q.dpia,dpia?1:0,dpia?q.dpia.yes(kidHere):q.dpia.no),
   row(G(33),q.breach,on&&open&&found.length?1:0,q.breach.yes)];
  const when=(y,m,d,text)=>now>=new Date(y,m-1,d)?a.inForce(text):a.from(text),ban=['fake','score','emotion'].includes(c.purpose),guess=c.guess&&HR[c.guess];
  const ai=[
   row(A(2,'(10)'),a.scope,priv?0:2,priv?a.scope.priv:a.scope.yes,when(2025,2,2,a.scope.when)),
   row(A(5),a.ban,ban?(c.purpose==='emotion'?1:2):0,ban?a.ban[c.purpose]:a.ban.no,a.ban.when),
   row(X3(hr?HR[c.purpose]:'1 to 8'),a.risk,hr?2:c.purpose==='health'||c.purpose==='emotion'||guess?1:0,hr?a.risk.yes:c.purpose==='health'?a.risk.health:guess?a.risk.guess(t.hr[c.guess]):a.risk.no,a.risk.when),
   row(A(26),a.duties,hr?1:0,hr?a.duties.yes:a.no,a.later),
   row(A(25,'(1)(c)'),a.provider,hr?1:0,hr?a.provider.yes:a.no,a.later),
   row(A(50),a.tell,c.purpose==='publish'||c.purpose==='bot'?2:0,c.purpose==='publish'?a.tell.publish:c.purpose==='bot'?a.tell.bot:a.tell.no,when(2026,8,2,a.tell.when)),
   row(A(4),a.literacy,priv?0:1,priv?a.literacy.priv:a.literacy.yes,a.literacy.when)];
  return {level,issues:I,ctx:c,flags:{priv,found},gdpr,ai};
}
