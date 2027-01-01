// Shared checks for every archived four-renderer Trident campaign.
import assert from 'node:assert/strict';
export const ids={Siren:'adewale/siren',Pele:'obsidianmd/pele',Ondine:'wevm/ondine',Bezel:'crabtalk/bezel'};
export function verifyTimes(trident,pairedTime,baseline){
  assert.equal(trident.attempted,1342);
  assert.equal(trident.davebench,baseline.davebench);
  const t=trident.projects[ids.Siren];
  assert.deepEqual(pairedTime.inputs,[trident.projects[ids.Pele].timeSha256,t.timeSha256]);
  for(const format of ['svg','png']){
    for(const key of ['Pele','Siren'])
      assert.deepEqual(pairedTime[format][key.toLowerCase()].times,trident.projects[ids[key]][format].times);
    // Same completion count and API boundary. Trident chains ties between adjacent ranges.
    const runs=Object.values(ids).map(id=>trident.projects[id][format]).sort((a,b)=>a.medianMs-b.medianMs);
    for(const [i,r] of runs.entries()){
      assert.deepEqual(r.rangeMs,[Math.min(...r.times),Math.max(...r.times)]);
      assert.equal(r.rank,i && runs[i-1].rangeMs[1]>=r.rangeMs[0]?runs[i-1].rank:i+1);
    }
    assert.deepEqual(trident.failureDifferences[format],[]);
    assert.deepEqual(trident.failed[format],baseline.failed[format]);
  }
}
