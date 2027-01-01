// Map Pele source changes to reviewable files. Include the primary family
// even when it also uses shared helpers. New families need explicit review.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const modules = readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.blood')).sort();
const diagram = 'diagrams/';
const aliases=new Map([['gitGraph','git'],['quadrantChart','quadrant'],['treeView','treeview']]);
const shared = {
  class:['schema','flow'], er:['schema','flow'], usecase:['schema','flow'],
  mindmap:['common/hierarchy','common/outline_label','flow'],
  kanban:['common/hierarchy'], ishikawa:['common/hierarchy'], treemap:['common/hierarchy'],
  state:['flow'], agentflow:['flow'], block:['flow'], swimlane:['flow'],
  journey:['timeline_labels'], common:['timeline_labels'],
};
const files = prefix => modules.filter(f=>f.startsWith(prefix)).map(f=>'src/'+f);
const familyFiles = name => {
  const prefix=diagram+(name==='flowchart'?'flow':name);
  return modules.filter(f=>f===prefix+'.blood'||f.startsWith(prefix+'_')||f.startsWith(prefix+'/'))
    .map(f=>'src/'+f);
};
const core = modules.filter(f=>!f.includes('/')).map(f=>'src/'+f);
const scene=[...files('scene/'),'tests/scene.mjs'];
const sharedFiles = {
  layout:files('layout/'),
  text:[...files('text/'),'tools/metrics.mjs','src/diagrams/timeline_labels.blood'],
  svg:[...files('svg/'),'src/accessibility.blood'],
};
const browser=['tools/browser-host.mjs','tools/browser-zoom.patch','js/browser.mjs'];
const api=['js/registry.mjs','js/siren.mjs','tools/model-binding.mjs','js/index.d.ts','js/siren.d.mts'];

function targets(file) {
  const area=file.match(/^(?:src|tests)\/(layout|text|svg)\//)?.[1];
  if(area) return [...sharedFiles[area],...scene];
  if(file==='tests/render/palette.test.ts') return sharedFiles.svg;
  if(file==='src/core.ts'||file==='src/index.ts')return [...core,...api];
  const entry=file.match(/^(?:src\/entries|tests\/(?:corpus|render))\/(\w+)(?:-docs\.json|(?:-security)?\.test\.ts|\.ts)$/)?.[1] ??
    file.match(/^(?:src\/diagrams|tests(?:\/compat)?)\/(\w+)\//)?.[1];
  const family=aliases.get(entry)??entry;
  if(family && !['render','corpus','support','util','website'].includes(family)) {
    const own=familyFiles(family);
    if(!own.length) return [];
    return [...own,...(family==='flowchart'?scene:[]),...(Object.hasOwn(shared,family)?shared[family]:[]).flatMap(familyFiles)];
  }
  if(/^src\/(?:mount|window|zoom)\.ts$|^tests\/(?:mount|zoom)\.test\.ts$/.test(file)) return browser;
  if(file==='src/detect.ts')return ['tools/detect.mjs','src/detect.blood'];
  if(file==='src/util/url.ts')return ['src/svg/links.blood','js/siren.mjs'];
  if(file==='src/util/yaml.ts'||file==='src/preprocess.ts')return ['src/preprocess.blood','src/front_matter.blood'];
  if(file.startsWith('src/'))return ['src/core.blood','src/preprocess.blood',...api];
  if(file.startsWith('tests/'))return ['tests/corpus.mjs','tests/compatibility.mjs'];
  if(file.startsWith('scripts/'))return ['tools/model-binding.mjs','tools/detect.mjs','tools/metrics.mjs'];
  if(file==='package.json'||file==='package-lock.json')return ['package.json',...api];
  return [];
}

export function impact(diff) {
  const names=new Set();
  for(const line of diff.split('\n').filter(Boolean)){
    const [status,...paths]=line.split('\t');
    assert.ok(paths.length && status,'Expected git diff --name-status');
    for(const file of paths) names.add(file); // include both sides of renames
  }
  return [...names].map(file=>{
    const review=[...new Set(targets(file))];
    for(const name of review) assert.ok(statSync(name).isFile(),'Missing review target '+name);
    return review.length ? {file,review} : {file,review,unmapped:true};
  });
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const dir=process.argv[2]??'dist';
  const rows=impact(readFileSync(dir+'/upstream.diff','utf8'));
  writeFileSync(dir+'/impact.json',JSON.stringify(rows,null,2)+'\n');
  console.log('Files needing review:',rows.length,'unmapped:',rows.filter(r=>r.unmapped).length);
}
