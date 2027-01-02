import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import * as fc from 'fast-check';
import {checkout, pin, root, verify} from './checkout.mjs';
import {cases} from '../tests/options.mjs';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const seed = 424242;
export const now = Date.UTC(2026,0,15,12);
const json = file => JSON.parse(readFileSync(file));

function fixture(name,lock) {
  const raw = readFileSync(join(root,'tests/corpora',name+'.jsonl'));
  assert.equal(hash(raw),lock.sha256,name);
  const rows = raw.toString().trimEnd().split('\n').map(l=>JSON.parse(l));
  assert.equal(rows.length,lock.total);
  assert.equal(new Set(rows.map(r=>r.id)).size,lock.total);
  assert.equal(new Set(rows.map(r=>r.source)).size,lock.unique);
  return rows;
}

// Identical generator and ordered hashes to the archived 43-suite replay.
// The generator does no rendering, so a rejected case cannot remove a row.
async function damaged(docs) {
  const edit = fc.record({
    index:fc.nat(docs.length-1),offset:fc.nat(),remove:fc.nat(8),
    insert:fc.constantFrom('🦕',' ','-->','"', '{','[','\n','\r','\x00','\n---\n','地','|','-',':','@','0','/','*','+++','<b>')
  });
  const all = (await fc.sample(edit,{seed,numRuns:12000})).map(({index,offset,remove,insert},i)=>{
    const {id,source}=docs[index], at=offset%(source.length+1);
    return {id:id+'-'+i,source:source.slice(0,at)+insert+source.slice(at+remove)};
  });
  const mutations = all.slice(0,6000), extension = all.slice(6000);
  const digest = rows => hash(JSON.stringify(rows.map(r=>[r.id,r.source])));
  assert.equal(digest(mutations),'078482dc6625088f551a9610676983e064c0a28c6540d1c4bc1014c73743db2e');
  assert.equal(digest(extension),'6b43e82a82bd0f1f8169991bce13624c06756954328a5c2069290c034f313b37');
  return {mutations,extension};
}

export async function inputs() {
  verify();
  const path = join(checkout,'tests/corpus');
  const documentation = readdirSync(path).filter(f=>f.endsWith('-docs.json')).sort()
    .flatMap(f=>json(join(path,f)).map((source,i)=>({
      id:f.slice(0,-10)+'-'+i+'-'+hash(source).slice(0,12),source
    })));
  assert.deepEqual(documentation.map(r=>r.id), Object.keys(json(join(root,'tests/coverage.json'))));
  const locks = json(join(root,'tests/corpora/lock.json'));
  assert.equal(locks.upstream.commit,pin.commit);
  const groups = {documentation};
  for (const name of ['trident','drawing','mermaid13','upstream']) groups[name]=fixture(name,locks[name]);
  Object.assign(groups,await damaged(documentation));
  assert.equal(Object.values(groups).flat().length,19915);
  groups.controls = ['Actor','pAr'].map(name=>({id:'reserved-'+name,source:'sequenceDiagram\na->>'+name+': Ping'}));
  return groups;
}

// Compare options that both public interfaces expose. CLI testing here uses
// the fixed clock, while port-specific flags are exercised by tests/cli.py.
export const options = cases.filter(c=>Object.keys(c.options??{}).every(
  k=>['limit','outputLimit','maxEdges','maxWidth','autoDirection','responsive','padding','now','links','images'].includes(k)));
