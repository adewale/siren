import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempDisposableSync,readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hash,checkRegression,exactDocument,compare,enforce,verifyMatrix,layoutFingerprint,traceFingerprint,outcomes} from './contract.mjs';
import {checkSvg} from './runner.mjs';
const head='<svg xmlns="http://www.w3.org/2000/svg" aria-roledescription="state" width="20" height="20">';
const correct=head+'<text>Still</text></svg>';
const reference={svg:correct,type:'state',mermaidType:'stateDiagram',width:20,height:20,links:[]};
const doc={id:'gate-control',actual:hash(correct),target:hash(correct),exact:true,dimensions:true,detected:true};

test('the differential report locates a one-byte SVG change between two matching cases',async()=>{
  // Nimaki's referee self-test, run through the real probe and report writer.
  // Resolve only these two imports against Pele, even before dist exists.
  const self=new URL('./differential.mjs?self',import.meta.url).href;
  const changed=new URL('./differential.mjs?changed',import.meta.url).href;
  const upstream=import.meta.resolve('pele');
  const mutant='data:text/javascript,'+encodeURIComponent(`
    import * as pele from ${JSON.stringify(upstream)};
    export const {detectType,supports,PeleError:SirenError}=pele;
    export function render(...args) {
      const result=pele.render(...args);
      return {...result,svg:result.svg.replace('>Sentinel<','>SentineX<')};
    }
  `);
  const hooks=registerHooks({resolve(specifier,context,next){
    const {parentURL}=context;
    if(specifier==='@ade_oshineye/siren' && (parentURL===self || parentURL===changed))
      return {shortCircuit:true,url:parentURL===self?upstream:mutant};
    return next(specifier,context);
  }});
  let clean,dirty;
  try { [clean,dirty]=await Promise.all([import(self),import(changed)]) }
  finally { hooks.deregister() }
  const inputs=[
    {id:'first',source:'pie\n"North": 4'},
    {id:'caption',source:'flowchart LR\nA[Sentinel]-->B'},
    {id:'last',source:'sequenceDiagram\nA->>B: Last'},
  ];
  const work=mkdtempDisposableSync(join(tmpdir(),'siren-self-test-'));
  try {
    const baseline=clean.record('self',inputs.map(clean.probe),false,work.path);
    assert.equal(baseline.exact,3);
    assert.equal(baseline.incompatible,0);
    const rows=inputs.map(dirty.probe);
    const summary=dirty.record('changed',rows,true,work.path);
    const saved=JSON.parse(readFileSync(join(work.path,'changed.json'),'utf8'));
    assert.deepEqual(saved.summary,summary);
    assert.equal(summary.total,3);
    assert.equal(summary.exact,2);
    assert.equal(summary.renderMatch,2);
    assert.equal(summary.incompatible,1);
    assert.deepEqual(summary.byField,{svg:1});
    assert.deepEqual(saved.rows.map(r=>r.id),inputs.map(r=>r.id));
    assert.deepEqual(saved.rows.filter(r=>r.differences.length).map(r=>r.id),['caption']);
    const diff=saved.rows[1].firstDifference;
    assert.equal(diff.pele[0],'l');
    assert.equal(diff.siren[0],'X');
    assert.equal(diff.pele.slice(1),diff.siren.slice(1));
    assert.throws(()=>dirty.record('strict',rows,false,work.path),/1\/3 cases.*caption/);
  } finally { work.remove() }
});

test('blank well-formed SVG with matching dimensions must fail',()=>{
  const empty=head+'</svg>';
  checkSvg(empty,'state');
  const blank={...doc,actual:hash(empty),exact:false};
  assert.deepEqual(compare(reference,{...reference,svg:empty}),['svg']);
  // The historical predicate would accept this well-formed but blank document.
  assert.ok(blank.detected && blank.actual);
  checkRegression([blank],{[doc.id]:blank.actual});
  assert.throws(()=>enforce('compatibility',[blank],exactDocument),/1\/1/);
  assert.throws(()=>checkRegression([blank],{[doc.id]:hash('known difference')}));
  assert.throws(()=>checkRegression([blank],{[doc.id]:'exact'}));
  assert.throws(()=>checkRegression([blank],{[doc.id]:'actual'}));
  checkRegression([doc],{[doc.id]:hash('known difference')});
});
test('the compatibility decision cannot use partial credit or an empty set',()=>{
  for(const key of ['detected','exact','dimensions','actual','target']) {
    assert.throws(()=>enforce('corpus',[{...doc,[key]:false}],exactDocument));
  }
  assert.throws(()=>enforce('corpus',[],exactDocument));
  assert.throws(()=>checkRegression([doc,doc],{[doc.id]:'exact'}));
  enforce('corpus',[doc],exactDocument);
});
test('independent wrong result fields and rejection codes are observable',()=>{
  for(const field of Object.keys(reference)){
    const copy={...reference};delete copy[field];
    assert.deepEqual(compare(reference,copy),[field]);
  }
  assert.deepEqual(compare({error:'syntax'},{error:'limit'}),['errorCode']);
  assert.deepEqual(compare({error:'syntax'},reference),['acceptance']);
  assert.deepEqual(compare(reference,{error:'syntax'}),['acceptance']);
  assert.deepEqual(compare(reference,reference),[]);
});

test('link checks separate inert text from image origins and navigation',()=>{
  const image=href=>head+'<image href="'+href+'"/></svg>';
  const anchor=href=>head+'<a href="'+href+'" rel="noopener"/></svg>';
  for (const value of ['https://example.org:wrong.port','https{://example.org']) {
    checkSvg(anchor(value),'state');
    assert.throws(()=>checkSvg(image(value),'state'));
  }
  for (const value of ['data:test','javascript:alert(1)','//example.org','https://user@host','https://host:99999','file:///a','https://user:pass@example.org']) {
    assert.throws(()=>checkSvg(anchor(value),'state'));
    assert.throws(()=>checkSvg(image(value),'state'));
  }
});

test('a green subset, corrupt row or stale mismatch count cannot certify the matrix',()=>{
  const groups=['documentation','trident','drawing','mermaid13','upstream','extension','mutations','options'];
  const inputs=Object.fromEntries(groups.map(key=>[key,[{id:'one',source:'info'}]]));
  const names=[...groups,'chromium','chromium-options'];
  for(const group of groups.slice(0,-1)){
    for(const host of ['native','factory','wasi']) names.push(host+'-'+group);
    if(group!=='mutations') names.push('parsed-'+group);
    if(group!=='documentation') names.push('chromium-'+group);
  }
  const suites=Object.fromEntries(names.map(name=>[name,{total:1,incompatible:0}]));
  const headers=[{supports:true,detectType:'state'},{supports:true,detectType:'state'}];
  const row={id:'one',sourceHash:hash('info'),differences:[],exact:true,...outcomes(reference,reference,headers)};
  const read=suite=>({suite,rows:[row]});
  assert.equal(verifyMatrix(inputs,suites,read),43);
  const suppressed={...row,exact:false,...outcomes(reference,{...reference,svg:'substituted'},headers)};
  assert.throws(()=>verifyMatrix(inputs,suites,suite=>({suite,rows:[suppressed]})),/inconsistent differences/);
  assert.throws(()=>traceFingerprint({suite:'drawing',rows:[suppressed]}),/inconsistent differences/);
  assert.throws(()=>verifyMatrix(inputs,suites,suite=>({suite,rows:[{...row,sourceHash:hash('pie')}]})),/input 0/);
  assert.throws(()=>verifyMatrix(inputs,suites,suite=>({suite,rows:[{...row,differences:['svg']}]})),/Stale/);
  assert.throws(()=>verifyMatrix(inputs,suites,()=>read('documentation')),/Wrong trace/);
  const altered={...inputs,options:[{...inputs.options[0],options:{padding:32}}]};
  assert.throws(()=>verifyMatrix(altered,suites,read),/options 0/);
  const surrogate={id:'one',source:'\ud83d'};
  const lost={...row,sourceHash:hash('\ufffd')};
  assert.equal(lost.sourceHash,hash(surrogate.source));
  assert.throws(()=>verifyMatrix({...inputs,documentation:[surrogate]},suites,suite=>({suite,rows:[lost]})),/code units/);
  delete suites['wasi-mermaid13'];
  assert.throws(()=>verifyMatrix(inputs,suites,read),/incomplete wasi-mermaid13/);
});

test('layout snapshots detect edits and cannot bless invalid SVGs or parser changes',()=>{
  const delta={id:'wider',sourceHash:hash('chart'),expected:hash('original'),actual:hash('fixed'),differences:['width','svg']};
  const base=layoutFingerprint([delta]);
  assert.equal(base.changed,1);
  for (const key of ['sourceHash','expected','actual','id']) {
    assert.notDeepEqual(layoutFingerprint([{...delta,[key]:hash('changed')}]),base);
  }
  assert.notDeepEqual(layoutFingerprint([{...delta,differences:[]}]),base);
  for(const field of ['acceptance','links','errorCode','trap','invalidSVG','type']){
    assert.throws(()=>layoutFingerprint([{...delta,differences:['svg',field]}]));
  }
});

test('matched and changed outcomes bind dimensions, detection, links, paint and diagnostics',()=>{
  const headers=[{supports:true,detectType:'state'},{supports:true,detectType:'state'}];
  const row=(id,a,b,differences=[])=>({id,sourceHash:hash(id),differences,exact:!!a.svg&&a.svg===b.svg,peleError:a.error,sirenError:b.error,...outcomes(a,b,headers)});
  const bad={error:'syntax',type:'state',line:2,column:3,message:'bad',snippet:'A='};
  const other={...reference,width:21,svg:correct.replace('Still','Moving')};
  const trace={suite:'drawing',rows:[
    row('exact',reference,reference),row('rejected',bad,bad),row('fixed',reference,other,['svg','width'])
  ]};
  const baseline=traceFingerprint(trace);
  for(const change of [
    rows=>rows.reverse(),rows=>rows.pop(),rows=>rows[0].outcomes.siren.links.push('extra'),
    rows=>rows[0].outcomes.pele.supports=false,rows=>rows[1].outcomes.pele.line++,
    rows=>rows[1].outcomes.siren.snippet='other',rows=>rows[1].outcomes.siren.message='new',
    rows=>rows[0].actual=rows[0].outcomes.siren.svg=hash('substitute')
  ]){
    const copy=structuredClone(trace);
    change(copy.rows);
    let changed;
    try{changed=traceFingerprint(copy)}catch(error){
      assert.match(error.message,/inconsistent differences|exactness/);
      continue;
    }
    assert.notDeepEqual(changed,baseline);
  }
  const stale=structuredClone(trace);
  stale.rows[2].dimensions.siren=[999999,999999];
  assert.notDeepEqual(layoutFingerprint(stale.rows),layoutFingerprint(trace.rows));
  assert.throws(()=>traceFingerprint(stale));
  assert.throws(()=>traceFingerprint({...trace,rows:[...trace.rows,trace.rows[0]]}),/Duplicate/);
});
