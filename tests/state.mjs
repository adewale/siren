import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

for (const [model, violation] of Object.entries({
  EditorPreview: 'FreshPreview', CliOutput: 'NoClobber', RenderWork: 'BudgetConserved'
})) {
  for (const broken of [false, true]) {
    const spec = 'verification/' + model
    const config = spec + (broken ? 'Broken' : '') + '.cfg'
    const run = spawnSync('node_modules/.bin/everystate', ['-json', '-config', config, spec + '.tla'], {encoding:'utf8'})
    assert.equal(run.status, broken ? 12 : 0, run.stderr || run.stdout)
    const result = JSON.parse(run.stdout.trim().split('\n').at(-1))
    assert.equal(result.status, broken ? 'invariant' : 'ok')
    if (broken) assert.equal(result.name, violation)
    console.log(config, result.status, result.name ?? '', result.distinct, 'states', 'depth', result.depth)
  }
}
