// Compare Blood's diagnostics with the pinned public parsers, family by
// family: node tests/diagnose.mjs [family] [edits per source] [seed]
// Each corpus source is parsed as written and after small random edits.
// Everything must agree: acceptance, code, position, message and tokens.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {TextDecoder,TextEncoder} from 'node:util';

const [only='',copies='12',seed='12345']=process.argv.slice(2);
const context={TextEncoder,TextDecoder};
vm.runInNewContext(readFileSync('dist/model-syntax.js','utf8')+';this.syntax=modelSyntax',context);
const syntax=context.syntax;
const wasm=new WebAssembly.Module(readFileSync('dist/siren-web.wasm'));
let api;
const encoder=new TextEncoder,decoder=new TextDecoder;
function blood(type,front,text) {
  if(!api){
    api=new WebAssembly.Instance(wasm,{env:{siren_text_width:()=>-1,siren_inline:()=>0}}).exports;
    api.__wasm_call_ctors?.();
  }
  const head=encoder.encode(type+'\n'+front+'\0'),body=encoder.encode(text);
  const size=head.length+body.length,room=size*3+65536;
  try {
    const p=api.blood_alloc(size,16)>>>0,q=api.blood_alloc(room,16)>>>0;
    const memory=new Uint8Array(api.memory.buffer);
    memory.set(head,p);memory.set(body,p+head.length);
    const n=api.siren_fault(p,size,q,room);
    const out=n>0?decoder.decode(new Uint8Array(api.memory.buffer,q,n)):'';
    api.blood_free(q,room);api.blood_free(p,size);
    if(!out)return null;
    const [at,lexical,semantic,line,column,message,...detail]=out.split('\t');
    const offset=at===''?null:decoder.decode(body.subarray(0,+at)).length;
    return {offset,lexical:lexical==='true',code:semantic==='true'?'semantic':'syntax',line:+line,column:+column,message,detail:detail.join('\t')};
  } catch(error) { api=undefined; return {crash:String(error)} }
}
// Render Blood's record as the pinned locate() and syntaxError() do.
function written(src,f) {
  if(!f||f.crash)return f;
  let {line,column,offset,message,lexical,detail,code}=f,snippet='';
  if(offset!==null){
    const end=src.trimEnd().length;
    if(end>0 && offset>=end)offset=end;
    const from=src.lastIndexOf('\n',offset-1)+1;
    let to=src.indexOf('\n',offset);if(to<0)to=src.length;
    line=src.slice(0,offset).split('\n').length;column=offset-from+1;
    snippet=src.slice(from,to)+'\n'+'-'.repeat(column-1)+'^';
    if(!message)message=lexical?'Lexical error on line '+line+'. Unrecognized text.\n'+snippet:'Parse error on line '+line+':\n'+snippet+'\n'+detail;
  }
  return {code,line,column,message,snippet};
}
function pele(provider,text,pre) {
  try { provider.parse(text,pre.config,pre.title,0,{maxEdges:5000}); return null }
  catch(e) {
    if(!(e instanceof syntax.PeleError))return {skip:String(e)};
    return {code:e.code,line:e.line,column:e.column,message:e.message,snippet:e.snippet};
  }
}
let x=+seed>>>0;
const rnd=n=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x%n};
const bits=['"',"'",'`','[',']','(',')','{','}',';',':','-->','--','==','%%','%','#','@','&','<','>','|',',','.','\n','\n\n','end','end\n',' ','  ','$','~','*','+','=','/','\\','1','0','-1','2.5','é','😀','title x\n','accTitle: x\n','style a fill:red\n','click'];
const sources=new Map();
for(const file of ['upstream','mermaid13','trident','drawing']){
  let lines;
  try { lines=readFileSync('tests/corpora/'+file+'.jsonl','utf8').trimEnd().split('\n') } catch { continue }
  for(const line of lines){
    const text=JSON.parse(line).source;
    if(typeof text!=='string'||text.length>6000||sources.has(text))continue;
    try {
      const pre=syntax.preprocess(text),family=syntax.detectDiagram(pre.text);
      if(family && (!only||family.type===only))sources.set(text,{pre,type:family.type});
    } catch {}
  }
}
const table={},shown={};
const started=performance.now();
for(const [source,{type}] of sources){
  const provider=syntax.all.find(p=>p.type===type);
  const row=table[type]??={inputs:0,rejected:0,differ:0,acceptance:0,crash:0};
  for(let k=0;k<=+copies;k++){
    let text=source;
    if(k){
      const i=rnd(text.length+1);
      const form=k%4;
      text=form===0?text.slice(0,i)+text.slice(i+1+rnd(4)):form===1?text.slice(0,i)+bits[rnd(bits.length)]+text.slice(i)
        :form===2?text.slice(0,i):text.slice(0,i)+text[rnd(text.length)]+text.slice(i+1);
    }
    let pre;
    try { pre=syntax.preprocess(text); if(syntax.detectDiagram(pre.text)?.type!==type)continue } catch { continue }
    const front=text.replace(/\r\n?/g,'\n').match(/^\s*---\n([^]*?)\n\s*---/)?.[1]??'';
    const parsed=syntax.encodeEntities(provider.keepComments?pre.withComments:pre.text)+'\n';
    const a=pele(provider,parsed,pre);
    if(a?.skip)continue;
    row.inputs++;
    if(a)row.rejected++;
    const b=written(parsed,blood(type,front,parsed));
    if(JSON.stringify(a)===JSON.stringify(b))continue;
    row.differ++;
    if(!a!==!b)row.acceptance++;
    if(b?.crash)row.crash++;
    if(only && (shown[type]=(shown[type]??0)+1)<=12)console.log(JSON.stringify(parsed.slice(0,500)),'\n  pinned',JSON.stringify(a)?.slice(0,420),'\n  blood ',JSON.stringify(b)?.slice(0,420));
  }
}
console.table(table);
console.log(((performance.now()-started)/1000).toFixed(1)+' s');
if(Object.values(table).some(row=>row.differ))process.exitCode=1;
