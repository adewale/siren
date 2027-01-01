import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hash,checkRegression,exactDocument,compare,enforce,verifyMatrix,layoutFingerprint} from './contract.mjs';
import {checkSvg} from './runner.mjs';
const head='<svg xmlns="http://www.w3.org/2000/svg" aria-roledescription="state" width="20" height="20">';
const correct=head+'<text>Still</text></svg>';
const reference={svg:correct,type:'state',mermaidType:'stateDiagram',width:20,height:20,links:[]};
const doc={id:'gate-control',actual:hash(correct),target:hash(correct),exact:true,dimensions:true,detected:true};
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
  const row={id:'one',sourceHash:hash('info'),differences:[]};
  const read=suite=>({suite,rows:[row]});
  assert.equal(verifyMatrix(inputs,suites,read),43);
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
