// Fetches WikiNER (CC BY) as redistributed in github.com/dice-group/FOX. About 30 MB.
import {execSync} from 'child_process';import fs from 'fs';
if(!fs.existsSync('wikiner/nl.txt')){
  execSync('rm -rf .fox && git clone -q --depth 1 --filter=blob:none --sparse https://github.com/dice-group/FOX.git .fox && git -C .fox sparse-checkout set input/Wikiner',{stdio:'inherit'});
  fs.mkdirSync('wikiner',{recursive:true});for(const l of ['nl','fr','en','de'])execSync(`bunzip2 -kc .fox/input/Wikiner/aij-wikiner-${l}-wp3.bz2 > wikiner/${l}.txt`);
  fs.rmSync('.fox',{recursive:true})}
console.log('WikiNER ready');
