// Locate exact duplicate blocks, ignoring indentation and whole-line comments.
// Do not normalize identifiers or literals. Different grammar rules can look
// almost identical and still have different observable behavior.
import {readdirSync,readFileSync} from 'node:fs';
import {extname,join} from 'node:path';

const buckets=new Map(),covered=new Set();
let blocks=0,files=0;
for(const dir of ['.','src','js','tools','evaluation','tests']){
  for(const path of readdirSync(dir,{recursive:dir!=='.'}).sort()){
    const file=join(dir,path),ext=file.endsWith('.blood.in')?'.blood':extname(file);
    if(!['.blood','.mjs','.c','.py','.ts','.mts'].includes(ext))continue;
    const lines=readFileSync(file,'utf8').split('\n')
      .map((s,i)=>({s:s.trim(),n:i+1}))
      .filter(({s})=>s&&!s.startsWith(ext==='.py'?'#':'//'));
    files++;
    for(let i=0;i+8<=lines.length;i++){
      const key=ext+'\n'+lines.slice(i,i+8).map(l=>l.s).join('\n');
      if(key.length<=ext.length+8+155)continue;
      const first=buckets.get(key);
      if(!first){buckets.set(key,{file,lines,i});continue;}
      if(covered.has(file+'#'+i))continue;
      let count=8;
      while(i+count<lines.length && lines[i+count].s===first.lines[first.i+count]?.s)count++;
      blocks++;
      console.log(first.file,first.lines[first.i].n,file,lines[i].n,count,'lines');
      for(let j=0;j<count;j++)covered.add(file+'#'+(i+j));
    }
  }
}
console.log({files,blocks,repeatedLines:covered.size});
