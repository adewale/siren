import {readFileSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const tasks=new Map();
for (const line of readFileSync('PLAN.md','utf8').split('\n').filter(s=>/^\| \d+ /.test(s))) {
  const [number,requires,state,goal,evidence]=line.slice(2,-2).split(' | ');
  const id=Number(number);
  assert.equal(id,tasks.size+1,line);
  assert.ok(goal && evidence && (id===150?state==='excluded':['pending','active','done'].includes(state)),line);
  const deps=requires==='-'?[]:requires==='*'?[...tasks.keys()].filter(d=>d!==150):requires.split(',').map(Number);
  assert.equal(requires==='*',id===180);
  for(const dep of deps) {
    assert.ok(tasks.has(dep) && dep!==150,'Invalid prerequisite '+dep+' for '+id);
    if(state==='done')assert.equal(tasks.get(dep).state,'done',id+' requires '+dep);
  }
  if(state==='done')assert.ok(statSync(evidence).isFile(),id+' needs evidence');
  tasks.set(id,{deps,state});
}
assert.equal(tasks.size,180);
for(const state of ['done','active','pending','excluded']){
  const ids=[...tasks.keys()].filter(id=>tasks.get(id).state===state);
  console.log(state,ids.length,...(process.argv.includes('--list')?ids:[]));
}
// Follow-up deliverables have their own dependencies. A completed trial
// means the evidence exists, even if the measured target was missed.
const follow=new Map();
for(const line of readFileSync('PLAN.md','utf8').split('\n').filter(s=>/^\| F\d+ /.test(s))){
  const [id,deps,state,evidence]=line.slice(2,-2).split(' | ');
  assert.equal(id,'F'+(follow.size+1));
  assert.ok(['Complete','In progress'].includes(state),line);
  for(const dep of deps.split(', ')){
    const previous=dep==='180'?tasks.get(180).state==='done':follow.get(dep);
    assert.notEqual(previous,undefined,id+' has unknown prerequisite '+dep);
    if(state==='Complete')assert.ok(previous,id+' requires '+dep);
  }
  const links=[...evidence.matchAll(/\]\(([^)]+)\)/g)];
  if(state==='Complete')assert.ok(links.length,id+' needs linked evidence');
  for(const [,path] of links)assert.ok(statSync(path.split('#')[0]).isFile(),path);
  follow.set(id,state==='Complete');
}
assert.equal(follow.size,30);
const remaining=[...follow.keys()].filter(k=>!follow.get(k));
console.log('Follow-up tasks complete',follow.size-remaining.length,'of',follow.size,...remaining);
if(process.argv.includes('--complete')){
  assert.deepEqual(remaining,[],'Unfinished follow-up tasks');
  assert.equal(tasks.get(180).state,'done','Unfinished work');
  execFileSync('npm',['test'],{stdio:'inherit'});
  execFileSync('npm',['run','test:access'],{stdio:'inherit'});
  for(const dir of ['tools','tests'])
    execFileSync(process.execPath,[dir+'/offline.mjs'],{stdio:'inherit'});
  execFileSync(process.execPath,['evaluation/access.mjs','--check'],{stdio:'inherit'});
  execFileSync(process.execPath,['evaluation/png-test.mjs'],{stdio:'inherit'});
  execFileSync(process.execPath,['evaluation/png-test.mjs','docs/data/performance/four/png-profile.json.gz'],{stdio:'inherit'});
  execFileSync(process.execPath,['evaluation/network-report.mjs','--current'],{stdio:'inherit'});
  for(const name of ['network-report','status'])
    for(const campaign of ['--historical','--seven'])
      execFileSync(process.execPath,['evaluation/'+name+'.mjs',campaign],{stdio:'inherit'});
  for(const file of ['compare-replays','check-readme','network-report','scorecard','status','shared-model'])
    execFileSync(process.execPath,['evaluation/'+file+'.mjs'],{stdio:'inherit'});
  for(const flag of ['--compact','--path'])
    execFileSync(process.execPath,['evaluation/shared-model.mjs',flag],{stdio:'inherit'});
}
