// Turn a git diff into a review checklist. Many TS helpers share one
// Blood module, so the mapping is deliberately conservative.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const dir = 'src/diagrams/';
const modules = readdirSync(dir).filter(f=>f.endsWith('.blood'));
const groups = {
  flowchart:['flow'],class:['class','schema','flow'],er:['er','schema','flow'],
  mindmap:['common/hierarchy','flow'], kanban:['kanban','common/hierarchy'],
  ishikawa:['ishikawa','common/hierarchy'],treemap:['treemap','common/hierarchy'],
  state:['state','flow'],agentflow:['agentflow','flow'],block:['block','flow'],
  sequence:['sequence'],journey:['journey','timeline_labels'],
  common:['common','timeline_labels']
};
function affected(file) {
  const family=file.match(/^(?:src\/diagrams|tests\/compat)\/([^/]+)\//)?.[1] ??
    file.match(/^tests\/(?:corpus|render)\/(\w+)(?:-docs\.json|\.test\.ts)$/)?.[1];
  if(family) {
    const names = groups[family] || [family];
    const matches = names.flatMap(n=>n.includes('/')||n==='common'?[dir+n]:modules.filter(f=>f===n+'.blood'||f.startsWith(n+'_')).map(f=>dir+f));
    return matches.length ? matches : ['review new or shared diagram code'];
  }
  if(file.startsWith('src/layout/'))return [dir+'flow.blood',dir+'flow_render.blood','all graph families'];
  if(file.startsWith('src/svg/'))return ['src/svg','all renderers'];
  if(file.startsWith('src/text/'))return ['src/text',dir+'timeline_labels.blood'];
  if(file==='src/detect.ts')return ['tools/detect.mjs','src/detect.blood'];
  if(file.startsWith('src/'))return ['src/core.blood','src/preprocess.blood','js/siren.mjs'];
  return ['test or generator review'];
}
const changes=readFileSync('dist/upstream.diff','utf8').trim().split('\n').filter(Boolean);
const rows=changes.map(line=>{const file=line.split('\t').at(-1);return {file,review:affected(file)}});
writeFileSync('dist/impact.json',JSON.stringify(rows,null,2)+'\n');
console.log('Files needing review:',rows.length);
