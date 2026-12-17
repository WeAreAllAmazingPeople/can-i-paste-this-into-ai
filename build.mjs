// Builds dist/web (online page) and dist/*-offline.html (single file). Run: npm ci && npm run build (which first fetches the model)
import {build} from 'esbuild';import fs from 'fs';import EN from './src/lang/en.js';
const nm='node_modules/',M=nm+'@nationaldesignstudio/rampart-edge/',OFFLINE='dist/Can-I-paste-this-into-AI-offline.html';
const glue=fs.realpathSync(M+'runtime/ort-wasm-simd-threaded.mjs');
const patch={name:'glue',setup(b){
  b.onResolve({filter:/^onnxruntime-web(\/wasm)?$/},()=>({path:fs.realpathSync(nm+'onnxruntime-web/dist/ort.wasm.mjs')}));
  b.onLoad({filter:/threaded\.mjs$/},a=>({contents:fs.readFileSync(a.path,'utf8').replace(/await import\("worker_threads"\)/g,'{}'),loader:'js'}));
  b.onLoad({filter:/ort\.wasm\.mjs$/},a=>{let s=fs.readFileSync(a.path,'utf8');const n=(s.match(/await import\([\s\S]{0,80}?\)/g)||[]);
    s=s.replace(/\(await import\([\s\S]{0,120}?\burl\s*\)\)\.default/g,'__glue');console.log('dynamic imports',n.length,'patched',(s.match(/__glue/g)||[]).length);
    return{contents:`import __glue from ${JSON.stringify(glue)};\n`+s,loader:'js'}});
}};
const common={bundle:true,format:'iife',write:false,platform:'browser',target:'es2022',logLevel:'warning',define:{'import.meta.url':'"https://localhost/"'}};
const ram=(await build({...common,entryPoints:['src/rampart.js'],plugins:[patch],minify:true,external:['module','worker_threads','fs','path','url']})).outputFiles[0].text;
const ui=(await build({...common,entryPoints:['src/ui.js'],charset:'utf8'})).outputFiles[0].text;
const b64=p=>fs.readFileSync(p).toString('base64');
const face=(n,f)=>`@font-face{font-family:"${n}";font-weight:300 900;font-display:swap;src:url(data:font/woff2;base64,${b64(nm+`@fontsource-variable/${f}/files/${f}-latin-wght-normal.woff2`)}) format("woff2")}`;
const fonts=face('Red Hat Display','red-hat-display')+'\n'+face('Red Hat Text','red-hat-text');
// the page is delivered with its English texts in place; src/ui.js swaps them when another language fits better
const word=k=>{if(typeof EN.page[k]!=='string')throw new Error('no text for '+k);return EN.page[k]};
const tpl=fs.readFileSync('src/page.html','utf8').replace('{{title}}',word('title')).replace(/(data-t="(\w+)"[^>]*>)(?=<\/)/g,(m,a,k)=>a+word(k)).replace(/(?:placeholder="" )?data-ta="([\w-]+):(\w+)"/g,(m,a,k)=>`${a}="${word(k)}" data-ta="${a}:${k}"`);const esc=s=>s.replace(/<\/script/gi,'<\\/script');
const put=(s,o)=>{for(const k in o)s=s.replace(`{{${k}}}`,()=>o[k]);return s};
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/web/model',{recursive:true});
// every licence text travels with both versions
const LIC=['LICENSE','LICENSE-TEXTS','THIRD-PARTY.md',...fs.readdirSync('licenses').sort().map(f=>'licenses/'+f)].map(f=>`${'='.repeat(78)}\n${f}\n${'='.repeat(78)}\n\n${fs.readFileSync(f,'utf8').trim()}\n`).join('\n');
fs.writeFileSync('dist/web/licenses.txt',LIC);
// the online page may only talk to its own site, to fetch the models; everything else is blocked
const webCsp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'">`;
fs.writeFileSync('dist/web/index.html',put(tpl,{csp:webCsp,fonts,assets:'',ui:esc(ui),mode:'web'}));
fs.writeFileSync('dist/web/model/rampart.js',ram);fs.writeFileSync('dist/web/model/rampart-edge.txt',b64(M+'model/onnx/model_q4.onnx'));
fs.copyFileSync(M+'model/vocab.txt','dist/web/model/vocab.txt');fs.copyFileSync(M+'runtime/ort-wasm-simd-threaded.wasm','dist/web/model/ort.wasm');fs.chmodSync('dist/web/model/ort.wasm',0o644);
fs.writeFileSync('dist/web/model/rampart-original.txt',b64('models/rampart.onnx'));fs.copyFileSync('models/rampart-vocab.txt','dist/web/model/rampart-original-vocab.txt');
const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'">`;
const A=(id,p)=>`<script type="text/plain" id="${id}">${b64(p)}</script>\n`;
fs.writeFileSync(OFFLINE,put(tpl,{csp,fonts,mode:'offline',ui:esc(ui),assets:A('a-wasm',M+'runtime/ort-wasm-simd-threaded.wasm')+A('a-onnx',M+'model/onnx/model_q4.onnx')+A('a-vocab',M+'model/vocab.txt')+A('a-onnx2','models/rampart.onnx')+`<script type="text/plain" id="a-lic">${Buffer.from(LIC).toString('base64')}</script>\n`+A('a-vocab2','models/rampart-vocab.txt')+`<script type="text/plain" id="a-worker">${Buffer.from(ram).toString('base64')}</script>\n`}));
