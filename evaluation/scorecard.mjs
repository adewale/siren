// Use the same synchronous entry point that ships in the npm archive.
// Siren owns the axes, ticks, bars, labels, limits and geometry of each panel.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {render} from '@ade_oshineye/siren';
import {checkSvg,now} from '../tests/runner.mjs';

const read=name=>JSON.parse(readFileSync('docs/data/performance/'+name+'.json'));
const {engines,cases}=read('four/current');
const {projects}=read('four/trident-ports');
const names=['Siren','Pele','Ondine','Bezel'];
const ids=['adewale/siren','obsidianmd/pele','wevm/ondine','crabtalk/bezel'];
assert.equal(cases,247);
const panels=[
  ['Warm Node renders','ms per 247 diagrams', k=>engines[k].medianMs],
  ['Node peak memory','MiB per process', k=>engines[k].peakKiB/1024],
  ['Node payload','KiB with gzip', k=>engines[k].gzip9/1024],
  ['Browser SVG export','ms per 1,342 attempts', (_,i)=>projects[ids[i]].svg.medianMs],
];
const output=['<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="618" viewBox="0 0 1040 618" role="img" aria-labelledby="chart-title" font-family="system-ui, sans-serif">',
  '<title id="chart-title">Repeated Node renders, peak process memory, compressed payload and browser SVG export. Lower values are better in each panel.</title>',
  '<style>.pele-bars rect{fill:#617fa5}.pele-bars rect:first-child{fill:#a62e4b}.pele-axis-labels text:nth-last-child(4){fill:#922641;font-weight:700}.pele-data-labels{font-weight:650;font-size:15px}.pele-axis-labels{font-size:15px}</style>',
  '<rect width="1040" height="618" rx="18" fill="#e9eff5"/>'];
for (const [i,[title,unit,value]] of panels.entries()) {
  const values=names.map((k,j)=>Number(value(k,j).toFixed(i===2?0:1)));
  assert.ok(values.every(v=>Number.isFinite(v)&&v>0));
  const source=[
    '---','config:','  xyChart:','    width: 465','    height: 226','    showDataLabel: true','---',
    'xychart','  x-axis ['+names.join(', ')+']',
    '  y-axis 0 --> '+Math.ceil(Math.max(...values)*1.09),
    '  bar ['+values.join(', ')+']',''
  ].join('\n');
  const {type,svg}=render(source,{responsive:false,now});
  checkSvg(svg,type);
  assert.equal(type,'xychart');
  const labels=svg.slice(svg.indexOf('class="pele-data-labels"'));
  assert.deepEqual([...labels.matchAll(/<text [^>]*>([\d.]+)<\/text>/g)].map(m=>Number(m[1])),values);
  output.push('<g transform="translate('+(16+512*(i%2))+' '+(16+301*Math.floor(i/2))+')" style="--pele-muted:#344a61;--pele-fg:#10293f;--pele-border:#99acbc;--pele-surface-alt:#e7edf4">',
    '<rect width="496" height="285" rx="10" fill="#fff"/>',
    '<text x="21" y="35" font-size="20" font-weight="650" fill="#10293f">'+title+'</text>',
    '<text x="474" y="35" text-anchor="end" font-size="15" fill="#486076">'+unit+'</text>',
    '<g transform="translate(14 40)">'+svg+'</g></g>');
}
const file='docs/examples/performance.svg';
const drawing=output.concat('</svg>','').join('\n');
if(process.argv.includes('--write'))writeFileSync(file,drawing);
assert.ok(readFileSync(file,'utf8')===drawing,'Regenerate the plots with node evaluation/scorecard.mjs --write');
console.log('Verified four rendered benchmark panels and all 16 values.');
