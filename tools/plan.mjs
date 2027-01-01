import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const tasks=new Map();
for (const row of readFileSync('PLAN.md','utf8').split('\n').filter(r=>/^\| [A-Z][A-Z-]* \|/.test(r) && !r.startsWith('| ID |'))) {
  const [id,depends,state,goal,evidence]=row.split('|').slice(1,-1).map(s=>s.trim());
  assert.ok(!tasks.has(id) && goal && ['pending','active','done'].includes(state), row);
  const deps=depends==='-'?[]:depends.split(',');
  tasks.set(id,{deps,state,evidence});
}
assert.ok(tasks.has('REPORT'),'Missing final report task');
const visited=new Set(), stack=new Set();
function visit(id) {
  if (visited.has(id)) return;
  assert.ok(tasks.has(id),'Unknown prerequisite '+id);
  assert.ok(!stack.has(id),'Dependency cycle at '+id);
  stack.add(id);
  const {deps,state,evidence}=tasks.get(id);
  for (const dep of deps) {
    visit(dep);
    if(state!=='pending') assert.equal(tasks.get(dep).state,'done',id+' requires '+dep);
  }
  if(state==='done') assert.ok(existsSync(evidence),id+' needs evidence at '+evidence);
  if(process.argv.includes('--complete')) assert.equal(state,'done',id+' is unfinished');
  stack.delete(id);
  visited.add(id);
}
visit('PARITY');
assert.equal(visited.size,tasks.size,'Every task must feed compatibility');
for(const [id,{state,deps}] of tasks) {
  const waiting=deps.filter(d=>tasks.get(d).state!=='done');
  console.log(id,state,waiting.length?'waiting for '+waiting.join(', '):'');
}

// A checked box or a stale report alone cannot certify the port.
if(process.argv.includes('--complete') || tasks.get('PARITY').state==='done') {
  execFileSync('npm',['run','verify'],{stdio:'inherit'});
}
