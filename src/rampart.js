// Web Worker: both local name finders on one ONNX runtime, off the page's main thread.
// in : {op:'edge',wasm,onnx,vocab} | {op:'original',onnx,vocab} | {op:'read',run,text}
// out: {ok:op} | {error} | {run,part:'edge',spans} | {run,part:'original',tokens} | {run,progress} | {run,done} | {run,error}
import * as ort from 'onnxruntime-web/wasm';
import {createGateModel,Gate,WordPieceTokenizer,verifyPinned,MODEL_FILES} from '@nationaldesignstudio/rampart-edge';
import {createOriginal,ORIGINAL} from './rampart-original.js';
ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
const ep={executionProviders:['wasm']},str=b=>new TextDecoder().decode(b),CHUNK=4000;
let edge=null,original=null,latest=0;
// lets newer messages in; stops when a newer text is waiting
const pause=run=>new Promise((ok,no)=>setTimeout(()=>run===latest?ok():no(STALE))),STALE=Symbol();
export function chunks(t,n=CHUNK){const o=[];let a=0;while(a<t.length){let b=Math.min(t.length,a+n);if(b<t.length){const c=Math.max(t.lastIndexOf('\n',b),t.lastIndexOf('. ',b)+1);if(c>a+n/2)b=c;else{const s=t.lastIndexOf(' ',b);if(s>a)b=s}}o.push([a,t.slice(a,b)]);a=b}return o}
async function read({run,text}){
  latest=run;const total=text.length*(original?2:1)||1;let done=0;
  try{
    await pause(run);const spans=[];
    for(const [a,t] of chunks(text)){for(const s of (await edge.check(t)).spans)spans.push({...s,start:s.start+a,end:s.end+a});done+=t.length;postMessage({run,progress:done/total});await pause(run)}
    postMessage({run,part:'edge',spans});
    if(original)postMessage({run,part:'original',tokens:await original.tokens(text,p=>{postMessage({run,progress:(done+p*text.length)/total});return pause(run)})});
    postMessage({run,done:true});
  }catch(e){if(e!==STALE)postMessage({run,error:String(e&&e.message||e)})}
}
self.onmessage=async({data:m})=>{
  if(m.op==='read')return read(m);
  try{
    if(m.op==='edge'){
      await verifyPinned('onnx/model_q4.onnx',m.onnx,MODEL_FILES['onnx/model_q4.onnx']);await verifyPinned('vocab.txt',m.vocab,MODEL_FILES['vocab.txt']);
      ort.env.wasm.wasmBinary=m.wasm;edge=new Gate(await createGateModel(ort,m.onnx,str(m.vocab),ep));
    }else{
      await verifyPinned('rampart.onnx',m.onnx,ORIGINAL.model);await verifyPinned('rampart-vocab.txt',m.vocab,ORIGINAL.vocab);
      original=await createOriginal(ort,WordPieceTokenizer,m.onnx,str(m.vocab),ep);
    }
    postMessage({ok:m.op});
  }catch(e){postMessage({error:String(e&&e.message||e)})}
};
