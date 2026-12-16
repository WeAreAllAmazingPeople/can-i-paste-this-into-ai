// Fetches the original Rampart weights (CC BY 4.0) from npm and checks them against the checksums
// that National Design Studio publishes in github.com/nationaldesignstudio/rampart (Git LFS pointers).
import {execFileSync} from 'child_process';import fs from 'fs';import os from 'os';import path from 'path';import {createHash} from 'crypto';
import {ORIGINAL} from '../src/rampart-original.js';
const F={model:['onnx/model_q4.onnx','models/rampart.onnx'],vocab:['vocab.txt','models/rampart-vocab.txt']};
const good=k=>fs.existsSync(F[k][1])&&createHash('sha256').update(fs.readFileSync(F[k][1])).digest('hex')===ORIGINAL[k].sha256;
if(!(good('model')&&good('vocab'))){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'rampart-'));
  const f=execFileSync('npm',['pack','@arcjet/sensitive-info-rampart@1.17.0','--silent'],{cwd:d,encoding:'utf8'}).trim().split('\n').pop();
  execFileSync('tar',['xzf',f],{cwd:d});fs.mkdirSync('models',{recursive:true});
  for(const k in F)fs.copyFileSync(path.join(d,'package/models/rampart',F[k][0]),F[k][1]);fs.rmSync(d,{recursive:true});
  for(const k in F)if(!good(k))throw new Error('Checksum mismatch: '+F[k][1]);
}
console.log('original Rampart: checksums OK');
