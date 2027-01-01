// Compare independent documentation examples supplied as [{id,source}].
import {readFileSync} from 'node:fs';
import {probe,readFixtures,record} from './differential.mjs';
const file=process.argv[2];
if (!file) throw Error('Use npm run examples -- path/to/examples.json or trident, drawing, mermaid13 or upstream');
const pinned=['trident','drawing','mermaid13','upstream'].includes(file);
const examples=pinned ? readFixtures(file) : JSON.parse(readFileSync(file));
const rows=examples.map(item=>{
  try {return probe(item)}
  catch(e){throw Error('Failed at '+item.id,{cause:e})}
});
record(pinned?file:'examples',rows,process.argv[3]==='--report');
