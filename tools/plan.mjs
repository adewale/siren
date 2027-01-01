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
if(process.argv.includes('--complete')){
  assert.equal(tasks.get(180).state,'done','Unfinished work');
  execFileSync('npm',['test'],{stdio:'inherit'});
  for(const file of ['compare-replays','check-readme','network-report'])
    execFileSync(process.execPath,['evaluation/'+file+'.mjs'],{stdio:'inherit'});
}
