// Discovery only. Compare two real Pele modules, including removed inputs.
// These observations never redefine Siren's pinned regression baseline.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {readFileSync} from 'node:fs';
import {hash} from '../tests/contract.mjs';
import {cases} from '../tests/options.mjs';
import {regressions} from './regressions.mjs';

export function surface(before,after) {
  const names=new Set([...Object.keys(before),...Object.keys(after)]);
  return [...names].sort().filter(k=>!Object.hasOwn(before,k)||!Object.hasOwn(after,k)||typeof before[k]!==typeof after[k])
    .map(name=>({name,before:typeof before[name],after:typeof after[name]}));
}

export function observe(api,source,options) {
  try {
    const {svg,...result}=api.render(source,options);
    return {...result,svg:hash(svg)};
  } catch(error) {
    if(!(error instanceof api.PeleError) || !error.code) throw error;
    const {message,code,type,mermaidType,line,column,snippet}=error;
    return {code,message,type,mermaidType,line,column,snippet};
  }
}

export function changes(before,after,inputs,now) {
  const result={total:0,rejectedBefore:0,rejectedAfter:0,changed:0,fields:{},differences:[]};
  for(const {id,source,options} of inputs){
    const args={now,...options};
    const old=observe(before,source,args),target=observe(after,source,args);
    result.total++;
    if(old.code) result.rejectedBefore++;
    if(target.code) result.rejectedAfter++;
    const fields=!!old.code!==!!target.code ? ['acceptance'] :
      [...new Set([...Object.keys(old),...Object.keys(target)])].filter(k=>!isDeepStrictEqual(old[k],target[k]));
    if(!fields.length) continue;
    result.changed++;
    for(const field of fields) result.fields[field]=(result.fields[field]??0)+1;
    result.differences.push({id,sourceHash:hash(source),options,fields,old,target});
  }
  return result;
}

export async function upgrade({base,candidate,before,after,inputs,now}) {
  const read=p=>JSON.parse(readFileSync(p));
  const manifests=[base,candidate].map(root=>read(root+'/package.json'));
  const versions=manifests.map(m=>m.version);
  const [left,right]=manifests.map(m=>m.exports??{});
  const entryChanges=[...new Set([...Object.keys(left),...Object.keys(right)])]
    .filter(name=>!isDeepStrictEqual(left[name],right[name]));
  const pinned=read('tests/corpora/lock.json').upstream;
  const fixtures=readFileSync('tests/corpora/upstream.jsonl','utf8');
  assert.equal(hash(fixtures),pinned.sha256,'Changed Siren upstream fixtures');
  const all=new Set(fixtures.trimEnd().split('\n').map(r=>JSON.parse(r).source));
  // Each checkout supplies its own static tests and corpus selectors.
  for(const repo of [base,candidate]){
    for(const source of await regressions(repo,{includeSafety:true})) all.add(source);
  }
  for(const source of inputs.values()) all.delete(source);
  const docs=[...inputs].map(([id,source])=>({id,source}));
  const tests=[...all].map(source=>({id:'regression-'+hash(source).slice(0,12),source}));
  // Exercise defaults on every input, then explicit switches and limits.
  const options=cases.concat([
    {id:'fontSize',source:'pie\n"X":1',options:{fontSize:21}},
    {id:'fit',source:'flowchart LR\nA-->B-->C',options:{maxWidth:110,autoDirection:false}},
  ]);
  const report={versions,now,entryChanges,exports:surface(before,after),
    documentation:changes(before,after,docs,now),
    regressions:changes(before,after,tests,now),
    options:changes(before,after,options,now)};
  console.log('Pele',versions.join(' → '),'changed exports:',report.exports.length,'changed entry points:',entryChanges.length);
  for(const name of ['documentation','regressions','options']){
    const {total,changed,fields}=report[name];
    console.log('  '+name,changed+' of '+total+' changed',fields);
  }
  return report;
}
