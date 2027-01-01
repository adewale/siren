import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hash,checkRegression,exactDocument,compare,enforce} from './contract.mjs';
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
