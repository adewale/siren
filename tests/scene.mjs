import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {DOMParser} from '@xmldom/xmldom';
import assert from 'node:assert/strict';
import {siren} from './runner.mjs';

const cases=JSON.parse(readFileSync(join(process.env.PELE,'tests/corpus/flowchart-docs.json')));
assert.equal(cases.length,114);
const attrs=new Set('xmlns width height viewBox text-anchor font-family fill x y stroke rx d font-size class cx cy r'.split(' '));
const tags=new Set('svg title desc rect text path circle g'.split(' '));
for(const source of cases){
  const geometry=JSON.parse(siren(source,'--scene'));
  assert.ok(geometry?.width>0 && geometry.height>0,source);
  const {edges,nodes,width,height}=geometry;
  for(const edge of edges){
    assert.ok(nodes[edge.source] && nodes[edge.target]);
    if(edge.visible)assert.ok(edge.path.length>0);
  }
  const svg=siren(source,'--static');
  const root=new DOMParser({onError:(level,error)=>assert.fail(error)}).parseFromString(svg,'image/svg+xml');
  assert.equal(root.documentElement.getAttribute('viewBox'),'0 0 '+width+' '+height);
  for(const node of Array.from(root.getElementsByTagName('*'))){
    assert.ok(tags.has(node.tagName),node.tagName);
    for(const attr of Array.from(node.attributes)){
      assert.ok(attrs.has(attr.name),attr.name);
      assert.doesNotMatch(attr.value,/url\(|var\(|javascript:/i);
    }
  }
  assert.match(siren(source,'--ascii','--columns','48','--rows','8'),/^(?:[ -~]{0,48}\n){1,8}$/);
  assert.equal(siren(source,'--checked'),siren(source));
}
const probe='%% hello\n  flowchart LR\nA-->B';
for(const key of ['input','edges','layout','routing','output']){
  const result=spawnSync('./siren',['--checked','--max-'+key,'0'],{input:probe,encoding:'utf8'});
  assert.equal(result.status,1);
  assert.equal(result.stdout,'');
  const {code,line,column,resource,limit}=JSON.parse(result.stderr);
  assert.deepEqual([code,resource,limit],['limit',key,0]);
  assert.deepEqual([line,column],key==='input'?[1,1]:[2,3]);
}
assert.equal(siren(probe,'--ascii'),'[A] --> [B]\n');
assert.equal(siren(probe,'--text'),'[A] ──▶ [B]\n');
assert.equal(siren('pie\n"a":1','--scene'),null);
assert.equal(siren(probe,'--text','--columns','513'),null);
console.log('Native flowchart scene, static SVG, ASCII and checked renders agree for',cases.length,'documents');
