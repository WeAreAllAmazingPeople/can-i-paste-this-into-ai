// Scores four combinations of name finders. 'found' = at least 60% of the target, 'complete' = all of it.
import * as ortn from 'onnxruntime-node';import fs from 'fs';
import {createGateModel,Gate,WordPieceTokenizer} from '@nationaldesignstudio/rampart-edge';
import {createOriginal} from '../src/rampart-original.js';
import {detect,fromRampart,fromOriginal,fromNames,merge,finalize} from '../src/detect.js';
import * as v2 from './detect-v0.2.js'; // frozen copy of v0.2, for a fair before/after
const R=f=>fs.readFileSync(f),E='node_modules/@nationaldesignstudio/rampart-edge/model/';
const gate=new Gate(await createGateModel(ortn,new Uint8Array(R(E+'onnx/model_q4.onnx')),R(E+'vocab.txt').toString(),{executionProviders:['cpu']}));
const orig=await createOriginal(ortn,WordPieceTokenizer,new Uint8Array(R('../models/rampart.onnx')),R('../models/rampart-vocab.txt').toString());
export async function layers(t){const e=(await gate.check(t)).spans,o=await orig.tokens(t);return{R:detect(t),E:fromRampart(t,e),O:fromOriginal(t,o),N:fromNames(t),E2:v2.fromRampart(t,e),O2:v2.fromOriginal(t,o)}}
export const C={'v0.1 rules+Edge':['R','E2'],'v0.2 +Rampart':['R','E2','O2'],'list only':['R','N'],'v0.3 +name list':['R','E','O','N']};
const LASTC='v0.3 +name list';
// before v0.3 there was no step that looks for a known surname on its own
const fin=(n,t,l)=>n===LASTC?finalize(t,l):merge(l);export {fin,LASTC};
export async function score(sets,ordinary,log){
  for(const k in sets){const c={},miss=[];for(const [t,v,ph] of sets[k]){const l=await layers(t),i=t.indexOf(v);for(const n in C){const f=fin(n,t,C[n].flatMap(x=>l[x])).filter(x=>x.ph&&(!ph||x.ph===ph));
      let cov=0;for(let q=i;q<i+v.length;q++)cov+=f.some(x=>x.start<=q&&q<x.end);const full=cov===v.length;c[n]??=[0,0];c[n][0]+=cov>=.6*v.length;c[n][1]+=full;if(n===LASTC&&!full)miss.push(t)}}
    const N=sets[k].length;log(`${k} (${N})`);for(const n in C)log(`   ${n.padEnd(18)} found ${String(Math.round(c[n][0]/N*100)).padStart(3)}%   complete ${String(Math.round(c[n][1]/N*100)).padStart(3)}%`);miss.slice(0,5).forEach(x=>log('      not complete: '+x))}
  const fp={};const ex=[];for(const t of ordinary){const l=await layers(t);for(const n in C){const f=fin(n,t,C[n].flatMap(x=>l[x])).filter(x=>x.ph);fp[n]=(fp[n]||0)+(f.length>0);if(n===LASTC&&f.length)ex.push(t+'  -> '+f.map(x=>`${x.ph}:${x.value} (${x.source})`).join(', '))}}
  log(`ordinary sentences wrongly flagged (${ordinary.length})`);for(const n in C)log(`   ${n.padEnd(18)} ${fp[n]}`);ex.forEach(x=>log('      '+x))}
