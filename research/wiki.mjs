// Scores name detection on labelled Wikipedia text (WikiNER, CC BY). Labels are automatic, so some 'false alarms' are unlabelled people.
// node wiki.mjs dev  = sentences from the part used to build the list;  node wiki.mjs test = the untouched last 20%.
import fs from 'fs';import {layers,C,fin,LASTC} from './score.mjs';
const part=process.argv[2]||'test',N=+process.argv[3]||400,out=[],log=s=>{console.log(s);out.push(s)};
let seed=part==='test'?20261216:7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const JOIN=(ts)=>{let s='';const pos=[];for(const w of ts){if(s&&!/^[.,;:!?)\]%]$/.test(w)&&!/[(\[]$/.test(s))s+=' ';pos.push([s.length,s.length+w.length]);s+=w}return[s,pos]};
log(`WikiNER, ${part} part, ${N} sentences with and ${N} without a labelled person, per language`);
const tot={};
for(const l of ['nl','fr','en']){
  const L=fs.readFileSync(`wikiner/${l}.txt`,'utf8').split('\n').filter(Boolean),cut=Math.floor(L.length*.8),P=part==='test'?L.slice(cut):L.slice(0,cut),per=[],non=[];
  while(per.length<N||non.length<N){const s=P[Math.floor(rnd()*P.length)].split(' ').map(x=>x.split('|'));if(s.length<5||s.length>45)continue;
    const tags=s.map(x=>x[x.length-1]),isP=tags.some(t=>t.endsWith('PER'));const [t,pos]=JOIN(s.map(x=>x[0]));
    if(isP){if(per.length<N){const e=[];tags.forEach((g,i)=>{if(g.endsWith('PER')){if(i&&tags[i-1].endsWith('PER')&&!g.startsWith('B'))e[e.length-1][1]=pos[i][1];else e.push([...pos[i]])}});per.push([t,e])}}else if(non.length<N)non.push(t)}
  const hit={},fa={};let ents=0;const ex=[],miss=[];
  for(const [t,e] of per){const y=await layers(t);ents+=e.length;for(const n in C){const f=fin(n,t,C[n].flatMap(k=>y[k])).filter(x=>x.ph==='NAME');for(const [a,b] of e){let c=0;for(let q=a;q<b;q++)c+=f.some(x=>x.start<=q&&q<x.end);const ok=c>=.6*(b-a);hit[n]=(hit[n]||0)+ok;if(!ok&&n===LASTC&&miss.length<12)miss.push(t.slice(a,b))}}}
  for(const t of non){const y=await layers(t);const on={};for(const n in C){const f=fin(n,t,C[n].flatMap(k=>y[k])).filter(x=>x.ph==='NAME');on[n]=f;fa[n]=(fa[n]||0)+(f.length>0)}
    const old=on['v0.2 +Rampart'];for(const f of on[LASTC])if(!old.some(o=>o.start<f.end&&f.start<o.end))ex.push(f.value)}
  log(`\n${l}: ${ents} labelled names`);for(const n in C)log(`   ${n.padEnd(18)} names found ${String(Math.round(hit[n]/ents*100)).padStart(3)}%   sentences without a labelled person that get a name hit ${(fa[n]/N*100).toFixed(1).padStart(5)}%`);
  log('   extra hits by v0.3 in those: '+(ex.slice(0,part==='dev'?60:25).join(', ')||'none'));if(part==='dev')log('   missed: '+miss.join(', '));
}
if(part==='test')fs.writeFileSync('../results/names-wikipedia-test.txt',out.join('\n')+'\n');
