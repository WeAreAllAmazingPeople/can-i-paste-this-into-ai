// Rules: findings + five answers -> verdict, reasons, legal references. No AI in here.
export const URLS={
 g:n=>`https://gdpr-info.eu/art-${n}-gdpr/`, a:n=>`https://artificialintelligenceact.eu/article/${n}/`,
 annex3:'https://artificialintelligenceact.eu/annex/3/', omni:'https://eur-lex.europa.eu/eli/reg/2026/1744/oj',
 ts:'https://eur-lex.europa.eu/eli/dir/2016/943/oj', cr:'https://eur-lex.europa.eu/eli/dir/2001/29/oj', nn:'https://www.claeysengels.be/en-gb/node/140',
 mdr:'https://eur-lex.europa.eu/eli/reg/2017/745/oj'};
const G=(n,x='')=>({t:`GDPR Art. ${n}${x}`,u:URLS.g(n)}), A=(n,x='')=>({t:`AI Act Art. ${n}${x}`,u:URLS.a(n)}), X3=p=>({t:`AI Act Annex III, point ${p}`,u:URLS.annex3});
const TS={t:'Trade Secrets Directive Art. 2(1)',u:URLS.ts};

export const TOOLS={free:'Free or personal account',unknown:'Not sure which terms apply',work:'Account approved by my organisation',local:'AI that runs on my own device'};
export const TOOLSHORT={free:'Free or personal account',unknown:'Unsure',work:'Approved work account',local:'Local AI'};
export const ROLES={work:'Work or study',priv:'Private life'};
export const PURPOSES={
 general:'Write, summarise, translate or brainstorm',code:'Write or fix code',data:'Analyse information about people',publish:'Make text or images I will publish',bot:'Feed a chatbot that talks to others',
 hr:'Select, assess or manage staff or applicants',edu:'Grade or admit students, or detect cheating',credit:'Decide on credit, insurance or benefits',justice:'Police, migration or court work',health:'Diagnose or treat a patient',
 emotion:'Read emotions of staff or students',score:'Score people’s behaviour or predict crime',fake:'Make intimate images of a real person'};
export const PGROUPS=[['Everyday use',['general','code','data','publish','bot']],['Decisions about people',['hr','edu','credit','justice','health']],['Sensitive uses',['emotion','score','fake']]];
export const WHO={none:'No real people',me:'Only me',others:'Other people',unsure:'Not sure'};
export const MINOR={no:'No',yes:'Yes',unsure:'Not sure'};
// the question only makes sense when other people may be in the text, or for images of a person
export const asksMinor=c=>c.who==='others'||c.who==='unsure'||c.purpose==='fake';
export const CONF={no:'No',yes:'Yes',unsure:'Not sure'};
export const LEVELS=[
 {k:'clear',name:'Nothing found to stop you',short:'Nothing found'},
 {k:'cond',name:'Yes, on conditions',short:'On conditions'},
 {k:'clean',name:'Not yet. Clean it up first',short:'Clean up first'},
 {k:'stop',name:'No. Cleaning it up won’t fix this',short:'No'}];
const HR={hr:['4','employment and staff management'],edu:['3','education'],credit:['5','access to essential services'],justice:['6 to 8','law enforcement, migration and justice']};
const uniq=a=>[...new Set(a)];
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
const low=s=>/^(?:IBAN|IP|API|GPS|Belgian|Dutch|French)/.test(s)?s:s[0].toLowerCase()+s.slice(1);
const W={NAME:'names',EMAIL:'email address',PHONE:'phone number',ADDRESS:'address',DATE_OF_BIRTH:'date of birth',IP:'IP address',PLATE:'number plate',PROFILE:'profile link',LOCATION:'location',REFERENCE:'reference number',IBAN:'bank account',CARD:'payment card',ACCOUNT:'account number',NATIONAL_NUMBER:'national number',ID_DOCUMENT:'identity document'};
const names=f=>list(uniq(f.map(x=>W[x.ph]||low(x.label))));

export function evaluate(c,F,now=new Date()){
  const by=k=>F.filter(x=>x.cat===k), I=[], push=(level,key,title,why,law,act,ev)=>I.push({level,key,title,why,law,act,ev});
  const secret=by('secret'),ids=[...by('id'),...by('fin')],person=by('person'),special=by('special'),crime=by('crime'),minor=by('minor'),hints=by('hint');
  const marks=by('marker').filter(x=>x.type==='marker'),strat=by('marker').filter(x=>x.type==='strategy'),copy=F.filter(x=>x.type==='copyright'),sal=F.filter(x=>x.type==='salary');
  const found=[...ids,...person], open=c.tool==='free'||c.tool==='unknown', loc=c.tool==='local', priv=c.role==='priv';
  const me=c.who==='me', others=c.who==='others'||(c.who==='unsure'&&(found.length>0||(c.minor==='yes'&&!c.minorAuto))), fict=c.who==='none';
  const people=others||me, sensitive=[...special,...crime];
  const kid=c.minor==='yes'&&asksMinor(c), R38={t:'GDPR Recital 38',u:'https://gdpr-info.eu/recitals/no-38/'};
  const toolWord=c.tool==='free'?'a free or personal account':c.tool==='unknown'?'a tool whose terms you don’t know':c.tool==='work'?'an approved work account':'AI on your own device';

  if(secret.length)push(loc?1:2,'secret','It contains a password, key or token',
    loc?'Even on your own device, secrets end up in chat history and logs.':'Anyone who can read the chat, its history or the provider’s logs could use it to get in. No account type makes this a good idea.',
    [G(32),G(5,'(1)(f)')],'Replace the secret with a placeholder. If you already pasted it somewhere, change it now.',secret);

  if(c.purpose==='fake'&&kid)push(3,'ban','Sexual images of anyone under 18 are illegal, also when AI makes them',
    'Consent changes nothing here. In Belgium, making and sharing them is a crime, also in private life. The AI Act bans this use of AI as well.',[A(5,'(1)(ba) and (bb)'),{t:'Regulation (EU) 2026/1744',u:URLS.omni}],'Stop. Did you come across such images? In Belgium, report them to Child Focus or the police.');
  else if(c.purpose==='fake')push(3,'ban','You can’t use AI for this in the EU',
    'Using AI to make realistic intimate or sexual images of an identifiable person without explicit consent has been a banned practice since 2 December 2026. National criminal law may also apply, including in private life. If the person is under 18, it is always illegal, with or without consent.',[A(5,'(1)(ba) and (bb)'),{t:'Regulation (EU) 2026/1744',u:URLS.omni}],'Don’t do this without the person’s explicit consent.');
  if(c.purpose==='score')push(3,'ban','This comes close to a banned AI practice',
    'The AI Act bans social scoring that leads to unjustified or unrelated bad treatment, and predicting that someone will commit a crime purely from profiling or personality traits. The ban has applied since 2 February 2025.',[A(5,'(1)(c) and (d)')],'Stop and get legal advice before going further. Removing names does not change the purpose.');
  if(c.purpose==='emotion')push(priv?1:2,'emotion','Reading emotions at work or school is mostly banned',
    'The ban covers emotions inferred from biometric data: face, voice, posture. Analysing written text falls outside it according to the Commission’s guidelines, but judging staff or students on their tone can still be high-risk and is rarely fair under the GDPR.',[A(5,'(1)(f)'),X3('3 and 4'),G(5,'(1)(a)')],'Never use face, voice or video for this. For text, remove who said what and look at themes, not at individuals.');

  if(c.conf==='yes'||marks.length){
    const t=marks.length&&c.conf!=='yes'?'The text is marked as confidential':'You said it is confidential';
    push(open?3:1,'conf',t,open?`Pasting it into ${toolWord} shares it with an outside company. Removing names leaves the secret itself in place. It can also breach an NDA, and a trade secret only stays protected while you take reasonable steps to keep it secret.`:loc?'It stays on your device, so the main question is who else can see that device and its chat history.':'An approved account helps, but check that the approval covers this level of confidentiality and any NDA you signed.',[TS],
      open?'Use an approved or local tool, or ask your question without the confidential facts.':'Check your confidentiality policy or NDA before pasting.',marks);
  }else if(c.conf==='unsure'||strat.length)push(1,'conf',strat.length?'It may be business-sensitive':'You’re not sure whether it is confidential',
    'Software can’t recognise a secret that isn’t labelled. Ask yourself: would it be a problem if a competitor, client or journalist read this?',[TS],'If the answer is yes, change “Is it confidential?” to Yes.',strat);

  if(ids.length&&!fict)push(loc?1:2,'ids',`It contains identity or bank numbers: ${names(ids)}`,
    `These numbers open the door to identity fraud, and an AI almost never needs them to answer.${ids.some(x=>x.type==='benat')?' In Belgium, using the national number generally needs a legal basis or an authorisation under the Act of 8 August 1983.':''}`,
    [G(5,'(1)(c)'),...(by('id').length?[G(87)]:[]),G(32),...(ids.some(x=>x.type==='benat')?[{t:'Belgian Act of 8 August 1983, Art. 8',u:URLS.nn}]:[])],'Remove the numbers. Your question will work just as well without them.',ids);

  if(sensitive.length&&others){
    const sp=special.length>0,w=uniq(sensitive.map(x=>x.label.toLowerCase()));
    push(open&&found.length?2:1,'special',found.length?`It links people to sensitive information: ${list(w)}`:`It describes sensitive information about people: ${list(w)}`,
      (sp?'The GDPR forbids processing this kind of data unless a specific exception applies, such as explicit consent or the provision of care. ':'')+(crime.length?'Information about offences may only be processed under official authority or where the law allows it. ':'')+
      (!found.length?'There are no names or numbers left, so it now depends on whether someone could still recognise the person from the story.':open?`In ${toolWord} you will rarely have such an exception.`:'An approved or local tool does not remove that requirement.'),
      [...(sp?[G(9)]:[]),...(crime.length?[G(10)]:[])],
      found.length?'Remove everything that points to a person, or leave the sensitive detail out.':'Blur rare details such as exact dates, places, job titles and unusual events.',sensitive);
  }else if(special.length&&me)push(open&&ids.length===0?1:1,'special','It says something sensitive about you','You can choose to share your own health, beliefs or private life. Once it is in someone else’s system, taking it back is hard.',[G(9,'(2)'),G(17)],'Leave out what the AI doesn’t need. Turn off training and chat history first.',special);

  if(kid&&others)push(open&&found.length?2:1,'minor','Someone in it is under 18',
    'The GDPR gives children extra protection, because they may see the risks less well than adults. '+
    (open?`In ${toolWord}, what you write about them can be stored and reused by an outside company, and they had no say in it. `:loc?'Nothing leaves your device, so the main question is who else can read it there. ':'An approved account helps, but a child’s interests weigh more heavily than an adult’s. Regular use may need an impact assessment. ')+
    (priv?'The GDPR usually doesn’t bind you in private life, but it is still someone’s child.':HR[c.purpose]||c.purpose==='data'?'Fully automated decisions with serious effects should not be made about children.':''),
    [R38,...(priv?[]:[G(6,'(1)(f)'),G(35)]),...(!priv&&(HR[c.purpose]||c.purpose==='data')?[{t:'GDPR Recital 71',u:'https://gdpr-info.eu/recitals/no-71/'}]:[])],
    found.length?'Leave out the child’s name, age, school and class. “A pupil” or “a child” is enough.':'Check whether someone could still recognise the child from the school, class, hobby or event.',minor);
  else if(c.minor==='unsure'&&others)push(1,'minor','Someone in it may be under 18','Children get extra protection under the GDPR. If someone in the text is under 18, the answer can get stricter.',[R38],'Find out, and answer “Is anyone in it under 18?”.');
  else if(c.minor==='no'&&others&&c.childHint)push(0,'minor','The text seems to mention a child, but you said nobody is under 18','Your answer counts. Change it if this was a mistake.',[R38],'Check the marked passage once more.',minor);

  if(others&&(person.length||c.who==='others')){
    const what=person.length?`It contains personal data of other people: ${names(person)}`:'It is about other people';
    if(priv)push(open&&sensitive.length?2:1,'people',what,'For purely personal use the GDPR usually doesn’t bind you. The people you write about still lose control over their details, and the AI company does have to follow the GDPR.',[G(2,'(2)(c)')],'Use first initials or roles (“my colleague”) instead of names. Would they be fine with this?',person);
    else push(open&&person.length?2:1,'people',what,
      open?`Pasting counts as processing and sharing. With ${toolWord} there is usually no data processing agreement, and your text may be used to train the model.`:loc?'Nothing leaves your device, which removes the sharing problem. The other GDPR principles still apply.':'An approved account can make this fine, if your organisation has a legal basis and a data processing agreement, and you only paste what’s needed.',
      [G(4,'(1)'),G(5,'(1)(c)'),G(6),...(loc?[]:[G(28)])],open?(person.length?'Remove the names and details, or switch to an approved account.':'Make sure nobody can be recognised from the story itself.'):'Paste only what the task needs, and check that the purpose fits why the data was collected.',person);
  }else if(me&&person.length)push(1,'people','It contains your own details','Your choice. Keep in mind that free tools may store your chats and train on them.',[G(13),G(17)],'Leave out what isn’t needed, and turn off training in the settings.',person);
  else if(fict&&found.length)push(0,'fict','It contains names or details, but you said no real people are involved','Fine if they are invented or the person is a public figure in a public role. If they belong to someone real, change your answer.',[G(4,'(1)')],'Double-check that the details are really invented.',found);

  if(HR[c.purpose]){const [p,w]=HR[c.purpose];
    push(open?3:1,'risk',`Using AI for ${w} is a high-risk use`,
     `${open?`Judging people with ${toolWord} is the wrong setup, with or without names. `:''}The AI Act puts systems for this purpose in its high-risk list. Those duties apply from 2 December 2027. Until then the GDPR already limits fully automated decisions about people. If you repurpose a general chatbot for this, you could even count as its provider.`,
     [X3(p),A(6),A(26),A(25,'(1)(c)'),G(22),G(35)],'Use AI only for preparatory help, let a person decide, and involve your DPO or legal team. Purely preparatory tasks can fall outside high-risk, but not when people are profiled.');}
  if(c.purpose==='health')push(open?3:1,'risk','Medical decisions need a tool made for that',
     'A general chatbot is not a medical device. Software with a medical purpose falls under the EU medical device rules, and many such AI systems become high-risk under the AI Act from 2 August 2028. Professional secrecy applies as well.',[{t:'Medical Devices Regulation (EU) 2017/745',u:URLS.mdr},A(6,'(1)'),G(9,'(2)(h)')],'Use a certified tool approved by your organisation. A clinician decides.');
  if(c.purpose==='data'&&others&&!priv)push(1,'data','Analysing people is profiling territory','Looking for patterns about individuals can count as profiling, which brings extra duties and often a data protection impact assessment.',[G(4,'(4)'),G(35)],'Work with totals or anonymous groups where you can.');
  if(c.purpose==='publish')push(1,'pub','Publishing AI content can need a label','Deepfakes must be disclosed as AI-made. So must AI-written text that informs the public about matters of public interest, unless a person reviewed it and someone takes editorial responsibility.',[A(50,'(4)')],'Review the result yourself, and label it where the rule applies.');
  if(c.purpose==='bot')push(1,'bot','People must know they’re talking to AI','Anything you feed a chatbot can come back out in an answer to a stranger. Systems that talk to people must make clear that they are AI.',[A(50,'(1)'),G(5,'(1)(f)')],'Only feed it information that may be public.');
  if(c.guess&&c.guess!==c.purpose&&c.guess!=='code'&&!HR[c.purpose])push(1,'guess',`This looks like: ${low(PURPOSES[c.guess])}`,'If that is what you are doing, other rules apply and the answer may change.',[X3(HR[c.guess][0])],'Check your answer to “What do you want the AI to do?”.');
  if(copy.length)push(1,'copy','It carries a copyright notice','Pasting someone else’s work makes a copy of it. Short extracts for your own understanding are rarely a problem, whole books or paid reports can be.',[{t:'Copyright Directive 2001/29/EC Art. 2',u:URLS.cr}],'Use short extracts, or check the licence.',copy);
  if(hints.length)push(1,'nano','Gemini Nano sees something the rules didn’t','A small AI model on your device flagged these passages. It can be wrong, so treat them as questions.',[G(4,'(1)')],'Read the passages and decide whether they reveal who or what this is about.',hints);

  I.sort((a,b)=>b.level-a.level);
  const level=I.reduce((m,x)=>Math.max(m,x.level),0);
  return {level,issues:I,ctx:c,flags:{secret,ids,person,special,crime,minor,marks,strat,sal,hints,copy,found,open,loc,priv,me,others,fict,people,sensitive},...legal(c,I,{found,ids,special,crime,minor,sensitive,open,loc,priv,me,others,fict,secret,kid:kid&&others,kidMaybe:c.minor==='unsure'&&others},now)};
}
// status: 2 applies, 1 check, 0 not triggered
function legal(c,I,f,now){
  const pd=f.others||f.me, on=pd&&!f.priv, hr=!!HR[c.purpose], s=(b,m=0)=>b?2:m?1:0;
  const gdpr=[
   {ref:G(2,'(2)(c)'),q:'Does the GDPR apply to you?',st:f.priv?0:pd?2:c.who==='unsure'?1:0,a:f.priv?'Probably not: purely personal use is exempt. Posting or sharing the result widely can end that exemption. The AI provider still has to comply.':pd?'Yes. You handle information about real people for work or study.':c.who==='unsure'?'Only if real people can be recognised, directly or by combining details.':'Not on this text, as long as nobody in it is real and recognisable.'},
   {ref:G(4,'(1)'),q:'Is it personal data?',st:s(pd&&f.found.length,pd||c.who==='unsure'),a:f.found.length&&!f.fict?`Yes: ${names(f.found)}. Replacing names by codes is pseudonymisation, and the result is usually still personal data.`:'No identifiers found. A description can still point to one person: “the only female surgeon in Ghent” contains no name.'},
   {ref:G(9),q:'Is it a special category?',st:s(pd&&f.special.length,f.special.length),a:f.special.length?`The text mentions ${list(uniq(f.special.map(x=>x.label.toLowerCase())))}. ${pd?'Linked to a person, this is forbidden unless an exception in paragraph 2 applies.':'Not a problem while it isn’t about a real person.'}`:'No words found about health, beliefs, politics, union membership, origin, sexual life, genetics or biometrics.'},
   {ref:G(10),q:'Is it about offences?',st:s(pd&&f.crime.length,f.crime.length),a:f.crime.length?'Possibly. Criminal convictions and offences may only be processed under official authority or where national or EU law allows it.':'No signs of it.'},
   {ref:{t:'GDPR Recital 38 and Art. 8',u:'https://gdpr-info.eu/recitals/no-38/'},q:'Is a child involved?',st:f.kid?(f.priv?1:2):f.kidMaybe?1:0,a:f.kid||f.kidMaybe?`${f.kid?'Yes':'Maybe'}. Children get extra protection: their interests weigh more heavily, and they count as vulnerable people. The Belgian age limit of 13 (Article 8) is about children who sign up for an online service themselves. It doesn’t mean you can freely paste something about a 14-year-old.`:'Not according to your answers.'},
   {ref:G(5,'(1)(b)–(c)'),q:'Do you need all of it?',st:on?2:pd?1:0,a:pd?'Purpose limitation and data minimisation: use data only for the reason it was collected, and only what the task needs. This is why a cleanup is usually the quickest fix.':'Good habit, no obligation here.'},
   {ref:G(6),q:'What is your legal basis?',st:on?1:0,a:on?'You need one, such as a contract, a legal duty or a legitimate interest you have weighed up. “It was handy” is not on the list. Your organisation decides this, not the tool.':'Not needed for this text.'},
   {ref:G(13),q:'Do people know?',st:on&&f.others?1:0,a:on&&f.others?'People should be told which kinds of recipients get their data (Articles 13 and 14). Check whether your privacy notice mentions AI tools.':'Not needed for this text.'},
   {ref:G(28),q:'Is there a data processing agreement?',st:!on||f.loc?0:c.tool==='work'?1:2,a:f.loc?'Not needed: no outside company receives the text.':!on?'Not needed for this text.':c.tool==='work'?'There should be. “Approved” should mean your organisation signed one and checked it.':'Required when a company processes personal data for you. Free and personal accounts normally don’t come with one.'},
   {ref:G(44),q:'Does the data leave the EU?',st:!on||f.loc?0:1,a:f.loc?'No, it stays on your device.':!on?'Not relevant for this text.':'Many AI providers are based in, or use servers in, the United States. That needs a valid transfer mechanism under Chapter V (Articles 44 to 49).'},
   {ref:G(22),q:'Is a machine deciding about someone?',st:hr?2:c.purpose==='data'?1:0,a:hr?'People have the right not to be subject to a purely automated decision with serious effects. A person must really decide, not just click “approve”.'+(f.kid?' For children, such automated decisions should be avoided altogether (Recital 71).':''):'No sign of it in your answers.'},
   {ref:G(35),q:'Is an impact assessment needed?',st:on&&(hr||c.purpose==='health'||f.special.length||f.kid)?1:0,a:on&&(hr||c.purpose==='health'||f.special.length||f.kid)?`Likely, if this becomes routine: new technology combined with ${f.kid?'data about children, ':''}sensitive data or evaluating people is a classic trigger. Ask your DPO.`:'Unlikely for a one-off like this.'},
   {ref:G(33),q:'What if you already pasted it?',st:on&&f.open&&f.found.length?1:0,a:'It may be a data breach. Tell your DPO or manager straight away: your organisation has 72 hours from becoming aware to notify the authority, unless a risk to people is unlikely.'}];
  const d=(y,m,x)=>new Date(y,m-1,x), when=(t,l)=>now>=t?`In force since ${l}`:`Applies from ${l}`;
  const ban=['fake','score','emotion'].includes(c.purpose);
  const ai=[
   {ref:A(2,'(10)'),q:'Does the AI Act apply to you?',st:f.priv?0:2,when:when(d(2025,2,2),'2 February 2025, in stages'),a:f.priv?'Deployers’ duties don’t apply to purely personal, non-professional use.':'Yes. Using an AI system professionally makes your organisation a “deployer” (Article 3(4)). The Act looks at what you use AI for. It does not ban pasting certain words.'},
   {ref:A(5),q:'Is the use banned?',st:ban?(c.purpose==='emotion'?1:2):0,when:'In force since 2 February 2025, extended on 2 December 2026',a:c.purpose==='fake'?'Yes, without explicit consent of the person shown: points (ba) and (bb).':c.purpose==='score'?'Very possibly: points (c) and (d).':c.purpose==='emotion'?'Yes when it works on face, voice or other biometric data, except for medical or safety reasons. Plain text falls outside this ban.':'Nothing in your answers points to manipulation, social scoring, crime prediction, face scraping, emotion reading at work or school, or intimate images.'},
   {ref:X3(hr?HR[c.purpose][0]:'1 to 8'),q:'Is the use high-risk?',st:hr?2:(c.purpose==='health'||c.purpose==='emotion'||(c.guess&&HR[c.guess]))?1:0,when:'Annex III from 2 December 2027, AI in regulated products from 2 August 2028',a:hr?`Yes, this purpose is on the list. Article 6(3) makes an exception for narrow or preparatory tasks, but never when people are profiled.`:c.purpose==='health'?'Likely, through the medical device route in Article 6(1) and Annex I.':(c.guess&&HR[c.guess])?`The text looks like ${HR[c.guess][1]}, which is on the list. Your answer says otherwise.`:'Not from your answers. The list covers recruitment, education, credit, benefits, policing, migration, justice and more.'},
   {ref:A(26),q:'What must a deployer of high-risk AI do?',st:hr?1:0,when:'Applies from 2 December 2027',a:hr?'Follow the instructions for use, put a competent person in charge, use relevant input data, keep logs, and inform workers and the people affected. Some organisations also need a fundamental rights impact assessment (Article 27).':'Not triggered.'},
   {ref:A(25,'(1)(c)'),q:'Could you become the provider?',st:hr?1:0,when:'Applies from 2 December 2027',a:hr?'Yes, if you change what a general AI tool is meant for so that it becomes high-risk. You would then carry the provider’s duties.':'Not triggered.'},
   {ref:A(50),q:'Do you have to tell people it’s AI?',st:c.purpose==='publish'||c.purpose==='bot'?2:0,when:when(d(2026,8,2),'2 August 2026'),a:c.purpose==='publish'?'For deepfakes always. For text on matters of public interest, unless a person reviewed it and someone carries editorial responsibility.':c.purpose==='bot'?'Yes, unless it is obvious to a reasonably attentive person.':'Not for this use. It would if you publish the result.'},
   {ref:A(4),q:'Does your organisation support AI literacy?',st:f.priv?0:1,when:'In force since 2 February 2025, reworded on 27 July 2026',a:f.priv?'An obligation for organisations.':'Organisations must take measures to support their staff’s AI literacy. Checking before you paste is exactly that.'}];
  return {gdpr,ai};
}
