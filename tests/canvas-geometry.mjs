// Focused replay of the nine browser-specific outputs. Use the same public
// ESM pages, deadline, rendering options and controls as the full replay.
import assert from 'node:assert/strict';
import {browserDocs} from './chromium.mjs';
import {readFixtures} from './differential.mjs';
import {canvasChecks} from './canvas-checks.mjs';

const inputs=['mermaid13','upstream'].flatMap(readFixtures).filter(row=>canvasChecks.has(row.id));
assert.equal(inputs.length,9);
assert.equal(canvasChecks.size,9);
const result=await browserDocs(inputs,'dist','canvas-geometry',[...canvasChecks.keys()]);
assert.equal(result.pele,9);
assert.equal(result.siren,9);
assert.equal(result.incompatible,9);
console.log('Passed Canvas controls for 18 bolt terminals, retry-caption clearance and three architecture diagrams.');
