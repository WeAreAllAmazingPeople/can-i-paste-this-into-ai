// Runs the original Rampart (14.7 MB) on the same ONNX runtime and tokenizer class as Rampart Edge.
// Returns one label per word piece, with positions in the text. Grouping into findings happens in detect.js.
export const ORIGINAL={
  model:{bytes:14693379,sha256:'9f27d24949b0581701071ea5ef522d77ccd3f50c525cc91eac4d265b0fc2afe5'},
  vocab:{bytes:134750,sha256:'0fbe6b50061feabb9be68af471e9aa6df07a4bc428bdca4b0eff1fcd3612dee5'}};
export const LABELS=['O',...['GIVEN_NAME','SURNAME','EMAIL','PHONE','URL','TAX_ID','BANK_ACCOUNT','ROUTING_NUMBER','GOVERNMENT_ID','PASSPORT','DRIVERS_LICENSE','BUILDING_NUMBER','STREET_NAME','SECONDARY_ADDRESS','CITY','STATE','ZIP_CODE'].flatMap(l=>[l,l])];
const WIN=440,OVER=60;
export async function createOriginal(ort,Tokenizer,bytes,vocab,options){
  const tok=new Tokenizer(vocab),s=await ort.InferenceSession.create(bytes,options),n=LABELS.length;
  const i64=(a,d)=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),d);
  return {async tokens(text,pause=()=>{}){
    const {ids,offsets}=tok.encodeWithOffsets(text),out=[];
    for(let a=0;a<ids.length;a+=WIN-OVER){
      const b=Math.min(ids.length,a+WIN),w=[tok.clsId,...ids.slice(a,b),tok.sepId],d=[1,w.length];
      const {logits}=await s.run({input_ids:i64(w,d),attention_mask:i64(w.map(()=>1),d),token_type_ids:i64(w.map(()=>0),d)}),L=logits.data;
      // in an overlap, each window owns its own half
      const from=a?a+OVER/2:0,to=b<ids.length?b-OVER/2:b;
      for(let i=from;i<to;i++){const r=(i-a+1)*n;let m=0,sum=0,mx=-1e9;for(let k=0;k<n;k++)if(L[r+k]>mx){mx=L[r+k];m=k}for(let k=0;k<n;k++)sum+=Math.exp(L[r+k]-mx);
        out.push({start:offsets[i][0],end:offsets[i][1],label:LABELS[m],p:1/sum})}
      if(b===ids.length)break;await pause(b/ids.length);
    }
    return out;
  }};
}
