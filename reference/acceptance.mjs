// Does Siren accept what Pele accepts? compare.mjs replays a fixed panel, so
// repeated runs see the same inputs. This damages each fixture once per seed.
//   npm run acceptance --prefix reference -- [seed] [--family name] [--strict]
// It reports known differences and exits 0. --strict fails on any.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import assert from 'node:assert/strict';
import * as pele from 'pele';
import {root} from './checkout.mjs';

const {values:{family,strict},positionals:[seed='424242']}=parseArgs({allowPositionals:true,
  options:{family:{type:'string'},strict:{type:'boolean',default:false}}});
assert.ok(Number.isSafeInteger(+seed) && +seed>0,'The seed must be a positive integer');
const now=Date.UTC(2026,0,15,12);
process.env.TZ='UTC';
process.chdir(root);
const siren=await import(process.env.SIREN_MODULE??join(root,'dist/index.js'));
const draw=(engine,text)=>{
  try { return {type:engine.render(text,{now}).type} } catch(error) { return {error:error.message} }
};

// A small xorshift keeps every run reproducible from its seed.
let state=+seed>>>0;
const pick=n=>{state^=state<<13;state>>>=0;state^=state>>>17;state^=state<<5;state>>>=0;return state%n};
const fragments=['"','[',']','(',')','{','}',';',':','-->','%%','#','@','<','>','|',',','\n','end','1',' ','$','~'];
function damage(text) {
  const at=pick(text.length+1),form=pick(4);
  if(form===0)return text.slice(0,at)+text.slice(at+1+pick(3));
  if(form===1)return text.slice(0,at)+fragments[pick(fragments.length)]+text.slice(at);
  if(form===2)return text.slice(0,at);
  return text.slice(0,at)+text[pick(text.length)]+text.slice(at+1);
}

const sources=new Set();
for(const name of ['upstream','mermaid13','trident']){
  for(const line of readFileSync('tests/corpora/'+name+'.jsonl','utf8').trimEnd().split('\n')){
    const {source}=JSON.parse(line);
    if(typeof source==='string' && source && source.length<4000)sources.add(source);
  }
}
const table={},examples=[];
for(const source of sources){
  const {type}=draw(pele,source);
  // Damage before filtering so that --family keeps the same inputs.
  const text=damage(source);
  if(!type || family && type!==family)continue;
  const expected=draw(pele,text),actual=draw(siren,text);
  const row=table[type]??={inputs:0,rejected:0,loose:0,strict:0};
  row.inputs++;
  if(expected.error)row.rejected++;
  if(!expected.error===!actual.error)continue;
  const kind=expected.error?'loose':'strict';
  row[kind]++;
  examples.push({type,kind,text,message:expected.error??actual.error});
}
assert.ok(Object.keys(table).length,'No fixture has the type '+family);
const total={inputs:0,rejected:0,loose:0,strict:0};
for(const row of Object.values(table))for(const key in total)total[key]+=row[key];
console.table({...Object.fromEntries(Object.entries(table).sort(([a],[b])=>a<b?-1:1)),total});
for(const {type,kind,text,message} of family?examples:examples.slice(0,5)){
  console.log('\n'+type+' '+kind+'\n'+text+'\n  => '+message.split('\n').slice(0,2).join(' '));
}
if(strict)assert.equal(examples.length,0,examples.length+' decisions differ');
