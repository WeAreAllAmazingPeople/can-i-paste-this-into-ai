import {STRONG,WORD,PLACE as MIXED,LOWER,LAST,NOT} from './names.js';
// Deterministic detectors. Pure functions, no network, no AI.
const L='(?<![\\p{L}\\p{N}])', R='(?![\\p{L}\\p{N}])';
const dg=s=>s.replace(/\D/g,'');
export const mod97=s=>{let r=0;for(const c of s)r=(r*10+ +c)%97;return r};
export const iban=s=>{s=s.replace(/[\s.-]/g,'').toUpperCase();if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s))return false;
  const n={BE:16,NL:18,FR:27,DE:22,LU:20,ES:24,IT:27,GB:22,PT:25,AT:20,IE:22}[s.slice(0,2)];if(n&&s.length!==n)return false;
  return mod97((s.slice(4)+s.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55))===1};
export const luhn=s=>{s=dg(s);let t=0;for(let i=0;i<s.length;i++){let d=+s[s.length-1-i];if(i%2){d*=2;if(d>9)d-=9}t+=d}return t%10===0&&!/^(\d)\1+$/.test(s)};
export const beNat=s=>{s=dg(s);if(s.length!==11)return false;const m=+s.slice(2,4)%20,d=+s.slice(4,6);if(m>12||d>31)return false;
  const b=s.slice(0,9),k=+s.slice(9);return 97-mod97(b)===k||97-mod97('2'+b)===k};
export const bsn=s=>{s=dg(s);if(s.length!==9)return false;let t=0;for(let i=0;i<8;i++)t+=(9-i)*s[i];return (t-s[8])%11===0&&+s>0};
export const beVat=s=>{s=dg(s);if(s.length===9)s='0'+s;return s.length===10&&/^[01]/.test(s)&&97-mod97(s.slice(0,8))===+s.slice(8)};
const frNir=s=>{s=s.replace(/\s/g,'');return /^[12]\d{14}$/.test(s)&&97-mod97(s.slice(0,13))===+s.slice(13)};

// cat: secret | id | fin | person | company | marker | special | crime | minor | work
const cue=w=>new RegExp(L+'(?:'+w+')','iu');
const before=(t,i,re,n=60)=>re.test(t.slice(Math.max(0,i-n),i));
const D=[];
const add=(type,cat,label,ph,re,ok,grp)=>D.push({type,cat,label,ph,re,ok,grp});

add('privkey','secret','Private key','SECRET',/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g);
add('apikey','secret','API key or token','SECRET',/(?<![\w-])(?:sk-(?:ant-|proj-)?[\w-]{16,}|(?:AKIA|ASIA)[A-Z0-9]{16}|gh[pousr]_\w{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|AIza[\w-]{35}|xox[abprs]-[\w-]{10,}|hf_\w{30,}|(?:sk|rk|pk)_live_\w{16,}|SG\.[\w-]{16,}\.[\w-]{16,}|npm_\w{36})/g);
add('jwt','secret','Login token (JWT)','SECRET',/eyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/g);
add('connstr','secret','Connection string with password','SECRET',/\b[a-z][a-z+]{2,}:\/\/[^\s:@\/]+:[^\s@\/]+@[^\s"']+/gi);
add('password','secret','Password or secret','SECRET',/(?<![\p{L}\p{N}])(?:password|passwd|pwd|passphrase|wachtwoord|paswoord|mot de passe|passwort|kennwort|client_secret|secret_?key|api_?key|access_?token|auth_?token|pincode)["']?\s*(?:is|=|:|est|ist)\s*["']?([^\s"',;]{4,})/giu,m=>!/^(?:\*+|x{3,}|your|uw|<|\$\{|process\.|os\.|null|none|true|false|vergeten|required|verplicht|niet|not|nooit)/i.test(m),1);
add('iban','fin','Bank account (IBAN, checksum valid)','IBAN',/(?<![A-Z0-9])[A-Z]{2}\d{2}(?:[ .-]?[A-Z0-9]){11,30}(?![A-Z0-9])/g,iban);
add('card','fin','Payment card (checksum valid)','CARD',/(?<![\d.])(?:[3-6]\d{3})(?:[ -]?\d){9,15}(?!\d)/g,s=>dg(s).length>=13&&dg(s).length<=19&&luhn(s));
add('benat','id','Belgian national number (checksum valid)','NATIONAL_NUMBER',/(?<!\d)\d{2}[. ]?\d{2}[. ]?\d{2}[- ]?\d{3}[. ]?\d{2}(?!\d)/g,beNat);
add('nir','id','French social security number','NATIONAL_NUMBER',/(?<!\d)[12] ?\d{2} ?\d{2} ?\d{2} ?\d{3} ?\d{3} ?\d{2}(?!\d)/g,frNir);
add('bsn','id','Dutch BSN','NATIONAL_NUMBER',/(?<!\d)\d{9}(?!\d)/g,(s,t,i)=>bsn(s)&&before(t,i,cue('bsn|burgerservicenummer|sofi'),40));
add('iddoc','id','Identity document number','ID_DOCUMENT',/(?<![\p{L}\p{N}])(?:identiteitskaart|paspoort|rijbewijs|passport|driving licence|driver'?s license|identity card|id card|passeport|carte d'identit[ée]|permis de conduire|reisepass|personalausweis|eID)(?:\s*(?:nummer|number|nr\.?|no\.?|num[ée]ro|n°|kaart))*\s*(?:is|:|=|est)?\s*([A-Z]{0,3}[\d][\d -]{5,14}\d|[A-Z]{1,3}\d{5,9})/giu,null,1);
add('email','person','Email address','EMAIL',/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g);
add('vat','company','Company number (checksum valid)','COMPANY_NO',/(?<![\dA-Z])(?:BE ?)?[01]?\d{3}[. ]?\d{3}[. ]?\d{3}(?!\d)/g,(s,t,i)=>beVat(s)&&(/BE|\./.test(s)||before(t,i,cue('btw|kbo|bce|tva|vat|ondernemingsnummer|company'),40)));
add('phone','person','Phone number','PHONE',/(?<![\w.,])(?:(?:\+|00)(?:31|32|33|34|39|41|43|44|45|46|47|48|49|351|352|353|1)[ .\/-]?(?:\(0\))?(?:[ .\/-]?\d){7,11}|0\d{1,3}[ .\/-]\d{2,3}(?:[ .\/-]?\d{2,3}){1,3}|04\d{8})(?!\d|\.\d)/g,s=>{const n=dg(s).length;return n>=9&&n<=14});
add('ip','person','IP address','IP',/(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g,(s,t,i)=>!/^(?:127|10|0|255|192\.168)\./.test(s)&&!before(t,i,/v(?:ersion|ersie)?\.? ?$/i,12));
add('plate','person','Number plate','PLATE',/(?<![\w-])[1-9O]-[A-Z]{3}-\d{3}(?![\w-])/g);
add('dob','person','Date of birth','DATE_OF_BIRTH',/(?<![\p{L}\p{N}])(?:geboortedatum|geboren(?: op)?|geb\.|date of birth|dob|born(?: on)?|n[ée]e? le|date de naissance|geburtsdatum|geboren am)\s*:?\s*(\d{1,2}[\/. -]\d{1,2}[\/. -]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\.? \p{L}{3,9} \d{4})/giu,null,1);
add('address','person','Street address','ADDRESS',/(?<![\p{L}\p{N}])(?:(?:\p{Lu}[\p{L}'’.-]*\s){0,3}(?:\p{Lu}[\p{L}'’-]*)?(?:straat|laan|steenweg|weg|plein|dreef|kaai|markt|lei|vest|pad|singel|gracht|straße|strasse|platz|allee)\s+\d{1,4}\s?[a-zA-Z]?(?:\s?(?:bus|box|bte)\s?\w{1,4})?|\d{1,4}\s?(?:bis|ter)?,?\s(?:rue|avenue|boulevard|chauss[ée]e|place|quai|all[ée]e|chemin)\s(?:(?:de|du|des|la|le|les|l'|d')\s?)*[\p{L}'’-]+(?:\s\p{Lu}[\p{L}'’-]+)*|(?:rue|avenue|boulevard|chauss[ée]e|place)\s(?:[\p{L}'’-]+\s){1,4}\d{1,4}|(?:[Rr]ue|[Aa]venue|[Bb]oulevard|[Cc]hauss[ée]e|[Pp]lace|[Qq]uai|[Aa]ll[ée]e|[Cc]hemin|[Cc]los|[Dd]r[èe]ve|[Ii]mpasse)\s(?:(?:(?:de|du|des|la|le|les|aux?)\s|[ld]['’])*\p{Lu}[\p{L}'’-]*,?\s){1,4}(?:n°\s?)?\d{1,4}(?:\s?(?:bus|bte|bo[iî]te)\s?\w{1,4}|[A-Za-z](?!\p{L}))?|\d{1,4}\s(?:\p{Lu}[\p{L}'’-]+\s){1,3}(?:Street|Road|Avenue|Lane|Drive|Square|Court))(?:,?\s(?:B-|BE-)?\d{4,5}(?:\s?[A-Z]{2})?\s\p{Lu}[\p{L}-]+)?(?![\p{L}\p{N}])/gu,s=>/^[\p{Lu}\d]|^(?:rue|avenue|boulevard|chauss|place)/u.test(s)&&!/\s(?:19|20)\d\d$/.test(s));
add('handle','person','Profile link or handle','PROFILE',/https?:\/\/(?:www\.)?(?:linkedin\.com\/in|facebook\.com|instagram\.com|x\.com|twitter\.com|tiktok\.com)\/@?[\w.%-]+/gi);
add('gps','person','Exact location (GPS)','LOCATION',/(?<![\d.])-?\d{1,2}\.\d{4,},\s?-?\d{1,3}\.\d{4,}(?![\d.])/g);
add('ref','person','Customer, patient or case number','REFERENCE',/(?<![\p{L}\p{N}])(?:klant|pati[ëe]nt(?:en)?|dossier|personeels|lidmaatschaps|leerling|student(?:en)?|polis|customer|patient|case|employee|client|member|policy|num[ée]ro de (?:client|dossier|patient)|kunden|akten|personal)[ -]?(?:nummer|number|nr\.?|no\.?|id|code|n°)?\s*[:#=]?\s*([A-Z]{0,4}[-\/]?\d[\d\/.-]{3,14}\d)/giu,(s,t,i)=>!/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(s),1);
add('firstname','person','Name of a person','NAME',/(?<![\p{L}\p{N}])(?:(?:[Mm]ijn|[Oo]nze?|[Hh]aar|[Zz]ijn|[Hh]un|[Hh]er|[Hh]is|[Tt]heir|[Ss]on|[Ss]a|[Ss]eine?|[Ii]hre?|[Mm]y|[Oo]ur|[Mm]on|[Mm]a|[Nn]otre|[Mm]eine?|[Uu]nsere?)\s(?:baas|collega|vrouw|man|vriend(?:in)?|partner|ex|zoon|dochter|buurman|buurvrouw|klant|manager|moeder|vader|broer|zus|boss|colleague|wife|husband|friend|girlfriend|boyfriend|son|daughter|neighbou?r|client|mother|father|brother|sister|chef|coll[èe]gue|femme|mari|fils|fille|ami|amie|Chef|Kollegin|Kollege|Frau|Mann|Sohn|Tochter)|[Dd]e heer|[Mm]evrouw|[Mm]eneer|[Mm]evr\.|[Dd]hr\.|[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Mm]onsieur|[Mm]adame|[Hh]err|[Ff]rau)\s(\p{Lu}[\p{L}'’-]+(?:\s(?:(?:van|de|der|den|von|el|al|le|du)\s)*\p{Lu}[\p{L}'’-]+){0,2})/gu,null,1);

// vocabulary signals: sensitive topics (nl, fr, en, de)
const V=(type,cat,label,w)=>D.push({type,cat,label,ph:null,re:new RegExp(L+'(?:'+w+')'+R,'giu'),vocab:true});
V('health','special','Health','pati[ëe]nt(?:e|en|in|innen|s)?|ziekte\\p{L}*|zieken\\p{L}+|ziekgemeld|arbeidsongeschikt\\p{L}*|diagnos\\p{L}*|diagnostic\\p{L}*|kanker|tumor|diabet\\p{L}*|depressi\\p{L}*|burn-?out|autis\\p{L}*|adhd|hiv|epilepsie|epilepsy|zwanger\\p{L}*|medicatie|medication|longontsteking|operatie|handicap|chemo\\p{L}*|sick leave|illness|cancer|disabilit\\p{L}*|pregnan\\p{L}*|mental health|psychiat\\p{L}*|maladie\\p{L}*|grossesse|enceinte|d[ée]pression|arr[êe]t maladie|traitement m[ée]dical|krankheit\\p{L}*|krankgeschrieben|krebs|schwanger\\p{L}*|behinderung|pneumonia|allerg\\p{L}*|diab[èe]t\\p{L}*|pneumonies?|m[ée]dicaments?|m[ée]dications?|hospitalis\\p{L}*|incapacit[ée] de travail|tumeurs?|d[ée]pressi(?:f|ve)s?|[ée]pilep\\p{L}*|vih|chimio\\p{L}*|sant[ée] mentale|[ée]puisement professionnel|diagnostiqu\\p{L}*|prises? de sang|invalidit[ée]|bloedwaarden|blood test');
V('religion','special','Religion or belief','moslim\\p{L}*|muslim\\p{L}*|musulman\\p{L}*|islam\\p{L}*|katholiek\\p{L}*|catholi\\p{L}*|joods\\p{L}*|jewish|juive?s?|jüdisch\\p{L}*|hindoe\\p{L}*|hindu\\p{L}*|protestant\\p{L}*|atheïst\\p{L}*|atheist\\p{L}*|ath[ée]es?|hindoue?s?|convictions? religieuses?|geloofsovertuiging|ramadan');
V('politics','special','Political opinion','partijlid\\p{L}*|politieke (?:voorkeur|overtuiging)|stemt op|political (?:opinion|affiliation|views)|votes? for|opinions? politiques?|convictions? politiques?|membre d[\'’]un parti|(?:il|elle|je) vote pour|parteimitglied\\p{L}*');
V('union','special','Trade union membership','vakbond\\p{L}*|syndicaal|syndicale|syndicat\\p{L}*|syndiqu[ée]\\p{L}*|d[ée]l[ée]gu[ée]e? syndicale?|trade union\\p{L}*|union (?:member|rep)\\p{L}*|gewerkschaft\\p{L}*|ABVV|ACV|ACLVB|FGTB|CSC');
V('ethnic','special','Ethnic origin','etnisch\\p{L}*|ethnic\\p{L}*|huidskleur|skin colou?r|migratieachtergrond|racial|couleur de peau|origines? ethniques?|ethnisch\\p{L}*');
V('sex','special','Sexual orientation or sex life','homoseksue\\p{L}*|homosexu\\p{L}*|biseksue\\p{L}*|bisexual|lesbisch\\p{L}*|lesbian|transgender\\p{L}*|seksuele geaardheid|sexual orientation|orientation sexuelle|vie sexuelle|lesbiennes?|transgenres?');
V('bio','special','Genetic or biometric data','vingerafdruk\\p{L}*|fingerprint\\p{L}*|gezichtsherkenning|facial recognition|dna-?\\p{L}*|biometri\\p{L}*|genetic\\p{L}*|genetisch\\p{L}*|empreintes? digitales?|reconnaissance faciale|donn[ée]es g[ée]n[ée]tiques');
V('crime','crime','Offences or convictions','strafblad|veroordeeld\\p{L}*|veroordeling|criminal record|convicted|conviction|casier judiciaire|condamn[ée]\\p{L}*|vorbestraft|verdachte|suspect|fraudeur\\p{L}*|diefstal|soup[çc]onnée?s?|infractions? p[ée]nales?');
V('minor','minor','Children','minderjarig\\p{L}*|leerling\\p{L}*|scholier\\p{L}*|kleuter\\p{L}*|peuter\\p{L}*|tieners?|pubers?|kinderen|kindje|(?:het|een|mijn|ons|haar|zijn|hun|dit|elk|dat) kind|meisjes?|jongetjes?|baby\\p{L}*|pupils?|minors|a minor(?=[.,;:!?)]|\\s(?:was|is|has|who|under)\\b)|child|children|teenagers?|teens|toddlers?|schoolboys?|schoolgirls?|[ée]l[èe]ves?|enfants?|adolescente?s?|fillettes?|mineure?s? d.[âa]ge|des mineurs|schüler\\p{L}*|kindergarten|jugendliche\\p{L}*');
// ages under 18. Group 1 is what gets marked.
const N18='(?:1[0-7]|[1-9])',AGE=(re,ok)=>add('age','minor','Age under 18','AGE',re,ok,1);
const KID='(?:zoon|zoontje|dochter|dochtertje|kind|jongen|jongetje|meisje|leerling|broertje|zusje|neefje|nichtje|kleinzoon|kleindochter)';
AGE(new RegExp(`\\p{Lu}[\\p{L}'’-]+\\s(\\(${N18}(?:\\s?(?:jaar|j\\.?|ans|years?|y/?o|Jahre))?\\))`,'gu'),(v,t,i)=>/\p{L}/u.test(v)||(t.slice(Math.max(0,i-45),i).match(/(?:[\p{L}'’-]+\s){1,3}$/u)||[''])[0].trim().split(' ').some(w=>STRONG.has(w)||LAST.has(w.toLowerCase())));   // "Emma Peeters (9)", not "Artikel (3)"
AGE(new RegExp(`\\p{Lu}[\\p{L}'’-]+,\\s(${N18})(?=,\\s\\p{Ll}|\\s(?:jaar|ans|years?|Jahre))(?!\\s(?:jaar|ans|years?|Jahre)\\s(?:ervaring|geleden|of|experience|ago|d’exp))`,'gu'),(v,t,i)=>{const w=(t.slice(0,i).match(/([\p{L}'’-]+),\s$/u)||[])[1]||'';return STRONG.has(w)||LAST.has(w.toLowerCase())});   // "Emma, 9, ..."
AGE(new RegExp(`(?<![\\p{L}])${KID}(?:\\s\\p{Lu}[\\p{L}'’-]+){0,3}\\s(van\\s${N18}(?:\\sjaar)?)(?![\\d%€]|[.,]\\d|\\s(?:euro|keer|uur|dagen|weken|maanden))`,'giu'));                              // "dochter Lotte van 12"
AGE(new RegExp(`(?<![\\d.,])(${N18}[ -]?(?:jarigen?|jährigen?r?|year-olds?|years?[ -]old|jaar oud|Jahre alt|y/?o))(?![\\p{L}])(?!\\s(?:bestaan|contract|overeenkomst|looptijd|garantie|termijn|periode|lening|ervaring|huur|plan|Vertrag|Laufzeit))`,'giu'));
AGE(new RegExp(`(?<![\\p{L}])((?:aged?|leeftijd|[âa]ge|alter)\\s?:?\\s?${N18})(?![\\d%]|[.,]\\d|\\p{L})`,'giu'));
AGE(new RegExp(`(?<![\\p{L}])([âa]g[ée]e?s? de ${N18} ans|(?<!y )a ${N18} ans(?! d)|(?:hij|zij|ze) is (?:nog maar |pas )?${N18}(?: jaar)?|(?:he|she)(?:['’]s| is) ${N18}|(?:er|sie) ist ${N18})(?![\\d%€]|[.,]\\d|\\s(?:euro|keer|uur|dagen|weken|maanden|minuten|minutes|hours|days|weeks|cm|meter|feet|ft|points|punten|Uhr|Tage|(?:jaar )?(?:getrouwd|in dienst|geleden)))`,'giu'));
AGE(new RegExp(`(?<![\\p{L}])(?:fils|fille|fillette|gar[çc]on|[ée]l[èe]ve|neveu|ni[èe]ce|fr[èe]re|s(?:œ|oe)ur|enfant|jumeaux|jumelles)(?:\\s\\p{Lu}[\\p{L}'’-]+){0,3}\\s(de\\s${N18}\\sans)(?!\\p{L})`,'giu'));   // "ma fille Léa de 12 ans"
AGE(new RegExp(`(?<![\\p{L}])n['’]a que (${N18} ans)(?! d)`,'giu'));
add('classfr','minor','School class','CLASS',/(?<![\p{L}])(?:en|de)\s([1-6](?:(?:re|[èe]re|e|[èe]me)\s(?:ann[ée]e\s)?(?:primaire|maternelle|secondaire)|(?:e|[èe]me)?\s?[A-CEFH-J]))(?![\p{L}\p{N}])/gu,(v,t)=>/aire|maternelle/.test(v)||lang(t)==='fr',1); // "en 3B", "en 2e primaire"
add('class','minor','School class','CLASS',/(?<![\p{L}])(klas\s[1-6]\s?[A-Z]?|uit\s[1-6][A-CE-J])(?![\p{L}\p{N}])/gu,null,1);                                        // "jongen uit 3B"
V('marker','marker','Confidentiality marking','strikt vertrouwelijk|vertrouwelijk\\p{L}*|geheim|geheimhouding\\p{L}*|intern gebruik|niet verspreiden|bedrijfsgeheim\\p{L}*|onder embargo|embargo|confidential|strictly private|internal use only|internal only|do not (?:share|distribute)|not for distribution|nda|non-disclosure|trade secret|unreleased|unpublished|confidentiel\\p{L}*|usage interne|ne pas (?:diffuser|partager)|secrets? d[\'’]affaires|accord de confidentialit[ée]|secret professionnel|beroepsgeheim|vertraulich\\p{L}*|nur intern');
V('strategy','marker','Sounds like business-sensitive information','overname\\p{L}*|overnemen|acquisition|acquire|fusie|merger|term sheet|prijsstrategie|pricing strategy|roadmap|businessplan|business plan|marge\\p{L}*|profit margin|ontslagronde|herstructurering|layoffs?|restructuring|rachat|restructuration|licenciements? collectifs?|strat[ée]gie de prix|plan d[\'’]affaires|appel d[\'’]offres|lettre d[\'’]intention|übernahme|aanbesteding|offertebedrag');
V('salary','work','Pay or personal finances','salaris\\p{L}*|brutoloon|nettoloon|loonbrief\\p{L}*|loonfiche|salary|payslip|salaire|fiche de paie|r[ée]mun[ée]ration|dettes?|gehalt|schulden|debts?');
V('copyright','work','Copyright notice','all rights reserved|alle rechten voorbehouden|tous droits r[ée]serv[ée]s|alle rechte vorbehalten|©|isbn');
D[D.length-1].re=/(?:all rights reserved|alle rechten voorbehouden|tous droits r[ée]serv[ée]s|alle rechte vorbehalten|©|ISBN[ -:]?[\d-]+)/giu;

const ROLE=/^(?:info|contact|support|sales|hello|hallo|noreply|no-reply|admin|office|hr|jobs|privacy|press|help|helpdesk|webmaster|service|klantendienst)@/i;
export function detect(text){
  const out=[];
  for(const d of D){d.re.lastIndex=0;let m;
    while((m=d.re.exec(text))){
      if(!m[0]){d.re.lastIndex++;continue}
      let v=m[0],i=m.index;
      if(d.grp){v=m[d.grp];if(v==null)continue;i=m.index+m[0].lastIndexOf(v)}
      const tr=v.match(/[\s.,;:]+$/);if(tr&&d.type!=='firstname')v=v.slice(0,-tr[0].length);
      if(d.ok&&!d.ok(v,text,i))continue;
      let cat=d.cat,label=d.label;
      if(d.type==='email'&&ROLE.test(v)){cat='company';label='General mailbox'}
      out.push({start:i,end:i+v.length,value:v,type:d.type,cat,label,ph:d.ph,source:'rules',vocab:!!d.vocab});
    }}
  return merge(out);
}
const LISTED=w=>STRONG.has(w)||WORD.has(w)||MIXED.has(w)||w.includes('-')&&w.split('-').some(x=>STRONG.has(x));
// The models also take places, companies and ordinary words for names. Keeps the part that can be a person, or returns null.
export function plausible(v){
  let w=v.split(/ +/);const no=x=>NOT.has(x.replace(/['’]s$/,''))&&!LISTED(x);
  while(w.length&&!LISTED(w[0])&&(no(w[0])||w.length>1&&/^\p{Ll}/u.test(w[0])&&/\p{Lu}/u.test(v)&&!/^(?:van|von|de|der|den|el|al|ben)$/.test(w[0])))w=w.slice(1);
  while(w.length&&no(w[w.length-1])&&!(w.length>1&&LISTED(w[0])))w=w.slice(0,-1);
  if(w[0]==='Claude'&&(w.length===1||NOTNEXT.test(w[1])))return null;                               // the AI, not a person
  if(!w.length||w.every(x=>/^(?:van|von|de|der|den|el|al|ben|du|le|la)$/i.test(x)))return null;
  if(w.length===1&&/^[\p{Lu}'’-]{2,}$/u.test(w[0]))return null;                                     // CNN, FIDE
  if(!/\p{Lu}/u.test(w.join(' '))&&!(LOWER.has(w[0])||LAST.has(w[w.length-1])||STRONG.has(w[0][0].toUpperCase()+w[0].slice(1))))return null; // "joodse bakkers"
  return w.join(' ');
}
const RT={NAME:['name','person','Name of a person','NAME'],ADDRESS:['address','person','Address','ADDRESS'],EMAIL:['email','person','Email address','EMAIL'],PHONE:['phone','person','Phone number','PHONE'],GOV_ID:['iddoc','id','Government identifier','ID_DOCUMENT'],FINANCIAL:['fin','fin','Financial identifier','ACCOUNT'],DOB_KEYED:['dob','person','Date of birth','DATE_OF_BIRTH'],URL_HANDLE:['handle','person','Profile link or handle','PROFILE'],OTHER_ID:['ref','person','Reference number','REFERENCE']};
// Rampart spans: snap to whole words, drop fragments that are clearly not names.
// "2 et vit seule, Rue de Bruxelles 14" -> "Rue de Bruxelles 14": loose words in front of a French street name are not part of the address
const street=v=>{const m=v.match(/^(.*?)((?:\d{1,4}\s?(?:bis|ter)?,?\s)?(?<!\p{L})(?:rue|avenue|boulevard|chauss[ée]e|place|quai|all[ée]e|chemin)\s.*\d.*)$/iu);return m&&/(?:^|\s)\p{Ll}[\p{L}'’]*[\s,]/u.test(m[1])?m[2]:v};
export function fromRampart(text,spans){
  const w=/[\p{L}\p{N}'’_-]/u,out=[];
  for(const s of spans){
    if(s.source!=='model'||!RT[s.type])continue;
    let a=s.start,b=s.end;const frag=a>0&&w.test(text[a])&&w.test(text[a-1]);
    while(a>0&&w.test(text[a])&&w.test(text[a-1]))a--;
    while(b<text.length&&w.test(text[b-1])&&w.test(text[b]))b++;
    const v=text.slice(a,b).trim(),[type,cat,label,ph]=RT[s.type];
    if(s.type==='NAME'&&(!/^\p{Lu}/u.test(v)||v.length<3||(frag&&s.probability<.8)))continue;
    if((s.type==='GOV_ID'||s.type==='FINANCIAL'||s.type==='OTHER_ID'||s.type==='PHONE')&&!/\d{4}/.test(dg(v)))continue;
    if(s.type==='ADDRESS'&&!/\d/.test(v))continue;
    if(s.probability<.5)continue;
    const x=s.type==='NAME'?plausible(v):s.type==='ADDRESS'?street(v):v;if(!x)continue;
    a=text.indexOf(x,a);out.push({start:a,end:a+x.length,value:x,type,cat,label,ph,source:'edge',p:s.probability});
  }
  return out;
}
// Original Rampart: word pieces -> words -> names and addresses. Numbers without a checksum count as a reference, never as an identity number.
const NM=/^(?:GIVEN_NAME|SURNAME)$/,AD=/^(?:STREET_NAME|BUILDING_NUMBER|SECONDARY_ADDRESS)$/,PLACE=/^(?:ZIP_CODE|CITY)$/,NO=/^(?:TAX_ID|BANK_ACCOUNT|ROUTING_NUMBER|GOVERNMENT_ID|PASSPORT|DRIVERS_LICENSE)$/;
const PART=/^(?:van|de|der|den|des|von|zu|el|al|la|le|du|di|da|dos|ben|bin|ten|ter|’t|'t)$/i,STREETISH=/(?:straat|laan|steenweg|weg|plein|dreef|kaai|markt|lei|vest|baan|straße|strasse|platz|allee|rue|avenue|boulevard|chauss[ée]e|place|street|road|lane|drive|square)/i;
export function fromOriginal(text,tokens,min=.4){
  const words=[],W=/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;let m,i=0;
  while(m=W.exec(text)){ // a word takes the most certain label of its pieces
    const a=m.index,b=a+m[0].length;while(i<tokens.length&&tokens[i].end<=a)i++;
    let l='O',p=0;for(let j=i;j<tokens.length&&tokens[j].start<b;j++){const t=tokens[j];if(t.label!=='O'&&t.p>=min&&t.p>p){l=t.label;p=t.p}}
    words.push({a,b,w:m[0],l,p});
  }
  const out=[],gap=(x,y)=>text.slice(x.b,y.a),put=(g,type,label,ph)=>{const a=g[0].a,b=g[g.length-1].b;out.push({start:a,end:b,value:text.slice(a,b),type,cat:'person',label,ph,source:'rampart',p:g.reduce((s,x)=>s+x.p,0)/g.length})};
  for(let k=0;k<words.length;k++){
    const x=words[k];
    if(NM.test(x.l)){
      const g=[x];let j=k+1;
      for(;j<words.length;j++){const y=words[j];if(!/^\s?\.?\s?$/.test(gap(words[j-1],y))&&!/^ ?['’-] ?$/.test(gap(words[j-1],y)))break;
        if(NM.test(y.l)){g.push(y);continue}
        // particles between two name parts: "van der", "El"
        let z=j;while(z<words.length&&PART.test(words[z].w)&&/^\s$/.test(gap(words[z-1],words[z])))z++;
        if(z>j&&z<words.length&&NM.test(words[z].l)&&/^\s$/.test(gap(words[z-1],words[z]))){for(let q=j;q<=z;q++)g.push(words[q]);j=z;continue}
        break}
      // a first name followed directly by capitalised words: take them as the surname the model missed ("Annelies" + "De Smet")
      if(g[g.length-1].l==='GIVEN_NAME')for(let q=j,n=0;n<3&&q<words.length&&/^[ ]$/.test(gap(words[q-1],words[q]))&&(/^\p{Lu}\p{L}/u.test(words[q].w)||PART.test(words[q].w));q++,n++){
        if(/^\p{Lu}/u.test(words[q].w)&&!(PART.test(words[q].w)&&!/^ \p{Lu}/u.test(text.slice(words[q].b)))){for(;j<=q;j++)g.push(words[j]);if(!PART.test(words[q].w))break}}
      k=j-1;
      const real=g.filter(y=>NM.test(y.l)),v=text.slice(g[0].a,g[g.length-1].b),cap=/\p{Lu}/u.test(v),mean=real.reduce((s,y)=>s+y.p,0)/real.length;
      if(/\d/.test(v)||v.length<2)continue;
      if(!cap&&(real.length<2||mean<.7))continue;       // lower case: only a convincing full name
      const keep=plausible(v);if(!keep)continue;
      put(g,'name','Name of a person','NAME');const o=out[out.length-1];o.start+=v.indexOf(keep);o.end=o.start+keep.length;o.value=keep;
    }else if(AD.test(x.l)){
      const g=[x];let j=k+1;for(;j<words.length&&(AD.test(words[j].l)||PLACE.test(words[j].l))&&/^[\s,.\/]{1,3}$/.test(gap(words[j-1],words[j]));j++)g.push(words[j]);
      k=j-1;const v=text.slice(g[0].a,g[g.length-1].b);
      if(!g.some(y=>y.l==='STREET_NAME')||!/\d/.test(v)||!(/\p{Lu}/u.test(v)||STREETISH.test(v)))continue;
      put(g,'address','Address','ADDRESS');const o=out[out.length-1],keep=street(o.value);o.start=o.end-keep.length;o.value=keep;
    }else if(NO.test(x.l)){
      const g=[x];let j=k+1;for(;j<words.length&&NO.test(words[j].l)&&/^[\s.\/-]{1,2}$/.test(gap(words[j-1],words[j]));j++)g.push(words[j]);
      k=j-1;const v=text.slice(g[0].a,g[g.length-1].b);if(dg(v).length<5||g[0].p<.6)continue;
      put(g,'ref','Looks like a personal or reference number','REFERENCE');
    }
  }
  return out;
}
// First-name list: a fixed rule, no AI.
const PT=/^(?:van|de|der|den|des|von|el|al|la|le|du|di|da|ben|ten|ter)$/i;
const NOTBEFORE=/(?:^|[^\p{L}])(?:sint|saint|sainte|st\.?|santa|san|rue|avenue|place|boulevard|fort|villa|hotel|hôtel|caf[ée]|kasteel|château|orkaan|storm|hurricane|prix)[ -]$/iu;
const NOTNEXT=/^(?:National|Park|Stadium|Stadion|Museum|Airport|University|College|Street|Road|Avenue|Foundation|Award|Prize|Falls|Island|Islands|Festival|Hospital|School|Institute|Center|Centre|Bank|Group|Inc|Ltd|NV|BV|BVBA|SA|Code|Opus|Sonnet|Haiku|Fable|Pro|Desktop|AI|API|Cup|Day|Beach|Bay|Lake|County|City)$|(?:straat|laan|plein|steenweg|stadion|park|brug|museum|college|school|stichting|fonds|prijs|instituut|ziekenhuis|kerk|toren|dreef|kaai)$/u;
const BRAND=/^(?:Albert Heijn|Marie Claire|Louis Vuitton|Philip Morris|Calvin Klein|Tommy Hilfiger|Thomas Cook|Jack Daniel|Max Mara|Hugo Boss|Pierre Cardin|Yves Rocher|Yves Saint|Jean Paul Gaultier|Martin Luther King Day|Max Havelaar|Leonidas)/;
const CUE=/(?:^|[^\p{L}])(?:aan|met|door|volgens|dat|als|bij|tegen|namens|beste|dag|hoi|hallo|liefste|avec|par|selon|chez|cher|chère|bonjour|salut|with|by|to|from|dear|hi|hello|tell|ask|that|mit|bei|laut|liebe|lieber|hallo)\s$/iu;
const ART=/(?:^|[^\p{L}])(?:de|het|een|deze|die|dit|in|te|op|uit|naar|the|a|an|this|on|at|of|no|le|la|les|un|une|des|du|en|à|au|der|die|das|ein|eine|im)\s$/iu;
export function fromNames(text){
  const german=lang(text)==='de';
  const out=[],put=(a,b)=>out.push({start:a,end:b,value:text.slice(a,b),type:'name',cat:'person',label:'Name of a person',ph:'NAME',source:'names'});
  const W=/(?<![\p{L}\p{N}@._\/-])\p{L}[\p{L}]*(?:[-'’]\p{L}+)*(?![\p{L}\p{N}@_\/])/gu,ws=[...text.matchAll(W)].map(m=>({a:m.index,b:m.index+m[0].length,w:m[0]}));
  const inSet=(s,w)=>s.has(w)||(w.includes('-')&&w.split('-').every(x=>STRONG.has(x)));
  const sp=(i,j)=>ws[j]&&text.slice(ws[i].b,ws[j].a)===' ',up=w=>/^\p{Lu}\p{L}*\p{Ll}/u.test(w);
  for(let i=0;i<ws.length;i++){const {a,b,w}=ws[i],pre=text.slice(Math.max(0,a-14),a);
    if(up(w)){
      const S=inSet(STRONG,w),O=!S&&WORD.has(w),P=!S&&!O&&MIXED.has(w);if(!S&&!O&&!P||NOTBEFORE.test(pre)||BRAND.test(text.slice(a,a+24)))continue;
      // surname: particles and one or two capitalised words
      let j=i+1,e=i,n=0;while(j<ws.length&&n<2&&sp(j-1,j)){if(PT.test(ws[j].w)&&!(up(ws[j].w)&&!sp(j,j+1))){j++;continue}if(!up(ws[j].w)||NOTNEXT.test(ws[j].w))break;e=j;n++;j++;if(!STRONG.has(ws[e].w)&&!PT.test(ws[j]?.w||''))break}
      const next=sp(i,i+1)?ws[i+1].w:'',sur=e>i&&text.slice(ws[i].b+1,ws[e].b);
      if(NOTNEXT.test(next))continue;
      if(w==='Claude'&&!sur)continue;                 // far more often the AI than a person in this context
      const known=sur&&(LAST.has(ws[e].w.toLowerCase())||PT.test(next)),mid=/\p{Ll}[ ]$/u.test(pre)&&!german&&!ART.test(pre);
      if(O&&!known&&!CUE.test(pre)&&!mid)continue;       // "Roos" mid-sentence is a person, "Roos" at the start may be a flower
      if(P&&!known&&!CUE.test(pre))continue;             // "met Florence" is a person, "in Florence" is not
      put(a,ws[e].b);i=e;
    }else if(LOWER.has(w)||sp(i,i+1)&&LAST.has(ws[i+1].w)&&STRONG.has(w[0].toUpperCase()+w.slice(1))){
      let j=i+1;while(sp(j-1,j)&&PT.test(ws[j].w))j++;
      if(sp(j-1,j)&&(LAST.has(ws[j].w)||j>i+1&&/^\p{Ll}{3,}$/u.test(ws[j].w))){put(a,ws[j].b);i=j}else put(a,b);
    }}
  return out;
}
// Once a full name is known, its first name and surname on their own count too ("Jan Peeters ... Peeters ... Jan").
export function surnames(text,list){const out=[],done=new Set();
  for(const f of list){if(f.ph!=='NAME')continue;const p=f.value.split(/\s+/);if(p.length<2)continue;
    for(const s of [p[p.length-1],p[0]]){if(s.length<(s===p[0]?3:4)||!/^\p{Lu}\p{Ll}/u.test(s)||done.has(s))continue;done.add(s);
    for(const m of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}-])${s.replace(/[^\p{L}]/gu,'.')}(?![\\p{L}\\p{N}-])`,'gu'))){if(NOTNEXT.test((text.slice(m.index+s.length).match(/^ ([\p{L}]+)/u)||[])[1]||''))continue;out.push({...f,start:m.index,end:m.index+s.length,value:s})}}}
  return out}
const RANK={secret:9,fin:8,id:8,person:6,company:7,marker:3,special:3,crime:3,minor:3,work:2};
export function merge(list){
  // identifiers never overlap each other; vocabulary signals may sit anywhere except inside an identifier
  const s=[...list].sort((a,b)=>RANK[b.cat]-RANK[a.cat]||(a.source==='rules'?0:1)-(b.source==='rules'?0:1)||(b.end-b.start)-(a.end-a.start)),keep=[];
  for(const x of s){
    const o=keep.filter(k=>x.start<k.end&&k.start<x.end);
    if(!o.length){keep.push({...x});continue}
    // same kind from two detectors: keep the wider one
    const k=o[0];if(o.length===1&&k.ph&&k.ph===x.ph&&(x.end-x.start)>(k.end-k.start)){k.start=Math.min(k.start,x.start);k.end=Math.max(k.end,x.end);k.grown=true}
  }
  return keep.sort((a,b)=>a.start-b.start);
}
export function finalize(text,list){const l=merge(list);return merge([...l,...surnames(text,l)]).map(x=>x.grown?{...x,value:text.slice(x.start,x.end)}:x)}
// Does the text itself suggest that someone is under 18? Looks at words, ages, dates of birth and Belgian national numbers.
export function childSignal(F,now=new Date()){
  const under=(y,m,d)=>{const a=now.getFullYear()-y-((now.getMonth()+1<m||now.getMonth()+1===m&&now.getDate()<d)?1:0);return a>=0&&a<18},yy=y=>y<100?y+(y<=now.getFullYear()%100?2000:1900):y;
  return F.find(f=>f.cat==='minor')||F.find(f=>{
    if(f.type==='dob'){const n=f.value.match(/\d+/g).map(Number);if(/^\d{4}/.test(f.value))return under(n[0],n[1]||1,n[2]||1);return n.length>2?under(yy(n[2]),n[1],n[0]):n.length===2&&under(yy(n[1]),1,1)}
    if(f.type==='benat'){const s=dg(f.value),b=s.slice(0,9);return 97-mod97('2'+b)===+s.slice(9)&&under(2000+ +s.slice(0,2),+s.slice(2,4)%20||1,+s.slice(4,6)||1)}
    return false})||null;
}
export function clean(text,list,words={}){
  const ids={},n={};let out='',p=0;
  for(const x of list){if(!x.ph)continue;const k=x.ph+'|'+x.value.toLowerCase();
    if(!ids[k]){n[x.ph]=(n[x.ph]||0)+1;ids[k]=`[${words[x.ph]||x.ph}_${n[x.ph]}]`}
    out+=text.slice(p,x.start)+ids[k];p=x.end}
  return out+text.slice(p);
}
const SW={nl:'de het een en van ik je dat niet is zijn voor met op aan er ook naar wat deze werd om bij onze mijn kan hoe heeft',fr:'le la les des une et est que pour dans pas sur avec nous vous je qui au du ce cette mon notre sont',en:'the and of to is in that for it with this you are on be was our my how what from your can',de:'der die das und ist nicht ein eine mit für auf von zu ich wir sie den dem wie wird sind im auch',es:'el los las una que por para con no es en del se mi su como está'};
export function lang(t){
  const w=(t.toLowerCase().match(/\p{L}+/gu)||[]),c={};
  for(const k in SW){const s=new Set(SW[k].split(' '));c[k]=w.filter(x=>s.has(x)).length}
  const r=Object.entries(c).sort((a,b)=>b[1]-a[1]);return r[0][1]===0||(w.length>12&&r[0][1]/w.length<.06)?'?':r[0][0];
}
const G={hr:/(?:sollicita\p{L}*|kandida(?:at|te|ten|ture|tures)|curriculum vitae|(?<!\p{L})cv'?s?(?!\p{L})|job applicant\p{L}*|applicants?|candidates?|shortlist|functioneringsgesprek|performance review|entretien d['’]embauche|candidat\p{L}*|recrutement|lettre de motivation|bewerb\p{L}*|evaluatiegesprek)/iu,
 edu:/(?:(?:grade|score|mark) (?:this|these|the) (?:essays?|exams?|papers?)|(?:verbeter|quoteer|beoordeel) (?:dit|deze|het) (?:examen|opstel|taak|toets)|examen ?antwoord|note cette copie|(?:notez|corrigez|[ée]valuez) (?:cette|cet|ces|ce) (?:copies?|examens?|r[ée]dactions?|devoirs?))/iu,
 credit:/(?:kredietwaardig\p{L}*|kredietaanvraag|creditworth\p{L}*|credit score|loan application|leefloon|uitkeringsaanvraag|insurance claim|schadeclaim|solvabilit[ée]|demande de (?:cr[ée]dit|pr[êe]t)|d[ée]claration de sinistre)/iu,
 code:/(?:\bfunction\s*\w*\(|=>\s*[{(]|\bdef \w+\(|^\s*import [\w{*]|\bSELECT\b.+\bFROM\b|#include|<\/\w+>|console\.log|public (?:static|class)|^\s*[A-Z_]{4,}=)/m};
export function guessPurpose(t){for(const k in G)if(G[k].test(t))return k;return null}
