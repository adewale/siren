// Small negative controls for the saved stage report. No browser or network.
import assert from 'node:assert/strict';
import {load,summarize,published} from './png-report.mjs';

const data=load(process.argv[2]??'docs/data/png-profile.json.gz');
const read=name=>load('docs/data/performance/four/'+name+'.json');
const verify=data.candidate?sample=>published(sample,read('trident-ports').projects['adewale/siren'],read('access').tarball):summarize;
const check=verify(data);
assert.deepEqual([check.attempts,check.completed,check.failed],[1342,1306,36]);
assert.deepEqual([check.pngBytes,check.pixels],[30837653,207435485]);
assert.deepEqual(Object.values(check.encounters).map(g=>g.count),[627,650,29]);
assert.equal(check.digest,'511d16d8e781c26e8551880c21206b796a1ae59bbcf9735e18902f6821ae1ff1');
assert.equal(data.rounds.length,data.candidate?4:10);
for(const [reason,change] of [
  ['missing call',r=>r.rounds[1].times.pop()],
  ['wrong arm',r=>r.rounds[2].mode='profile'],
  ['truncated cycle',r=>r.rounds.pop()],
  ['bad digest',r=>r.rounds[3].digest=r.module],
  ['changed PNG',r=>r.proofs[0][1]=r.module],
  ['reordered inputs',r=>r.proofs.reverse()],
  ['dropped failure',r=>delete r.failures[Object.keys(r.failures)[0]]],
  ['lost timer',r=>r.rounds[1].times[0].pop()],
  ['negative time',r=>r.rounds[1].times[0][0]=-1],
  ['unbalanced elapsed',r=>r.rounds[1].elapsed++],
  ['wrong renderer',r=>r.module=r.bundle],
  ['changed browser',r=>r.environment.chromium='untracked'],
]){
  const changed=structuredClone(data);
  change(changed);
  assert.throws(()=>verify(changed),assert.AssertionError,reason);
}
console.log(data.rounds.length,'full PNG deck passes and 12 report controls verified.');
