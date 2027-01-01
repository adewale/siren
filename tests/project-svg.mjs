// Force the full tokenizer on the same bytes as the optimized path.
// This also covers malformed input that the Blood emitter never produces.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fc from 'fast-check';

const source=readFileSync('js/siren.mjs','utf8')+'\nexport {projectSvg};';
const {projectSvg}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function observe(svg,policy,prefix,failAt,full){
  const reads=[],links=[];
  const options=new Proxy(policy,{get(target,key){
    reads.push(key);
    if(reads.length===failAt)throw Error('Getter stopped at '+key);
    return target[key];
  }});
  try {
    const result=projectSvg(svg,options,prefix,links,full || svg.includes('<a '));
    return {result,links,reads};
  } catch(error) {
    return {error:[error.name,error.message],links,reads};
  }
}
const closed={links:false,images:false};
const ticket='<text class="pele-ticket" fill="var(--_c)">#15</text>';
const image='<image href="https://example.org/photo"/>';
const link='<a href="https://example.org/x?a=1&amp;b=2" rel="noopener">';
const group='<g data-id="A &amp; B">';
const title='<svg aria-labelledby="pele-title"><title id="pele-title">Title</title>';
const wrapper=group+'<g>'+link+'ok</a></g></g>';
assert.equal(observe(ticket,closed).result,ticket.replace('--_c','--_m'));
assert.equal(observe(wrapper,closed).result,group+'<g>ok</g></g>');
assert.deepEqual(observe(wrapper,{}).links,[{id:'A & B',href:'https://example.org/x?a=1&b=2',internal:false}]);
assert.equal(observe(image,closed).result,'');
assert.equal(observe(image,{imageSchemes:['http']}).result,'');
assert.equal(observe(image,{imageSchemes:['https']}).result,image);
assert.equal(observe('</a><path/>',closed).result,'<path/>');
assert.equal(observe(title,closed,'x&y').result,title.replaceAll('pele-title','x&amp;y-title'));
assert.deepEqual(observe('<path/><g',closed).error,['Error','Unterminated SVG element']);
assert.deepEqual(observe('<g><path/></g>',closed,undefined,3).reads,['linkRel','links','links']);

const tag=fc.constantFrom('<svg>',title,'<path/>',group,'<g>','</g>',ticket,link,'</a>',image,
  '<a href="javascript:alert(1)">','<image href="data:text/plain,unsafe"/>','<image/>',
  '<text>&lt;a href=&quot;not a link&quot;&gt;</text>','</svg>','<i','<','>','','🧭');
fc.assert(fc.property(fc.array(tag,{maxLength:35}),fc.boolean(),fc.boolean(),
  fc.constantFrom(undefined,undefined,'prefix"><&'),fc.nat(18),
  (parts,links,images,prefix,failAt)=>{
    const svg=parts.join('');
    const policy={links,images,linkSchemes:['https'],imageSchemes:['https'],linkRel:'x&y'};
    for(const stop of [0,failAt])
      assert.deepEqual(observe(svg,policy,prefix,stop,false),observe(svg,policy,prefix,stop,true));
  }),{seed:153207,numRuns:1500});
console.log('SVG policy, malformed tag and option getter controls passed');
