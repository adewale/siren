// Rebuild with node evaluation/issue-examples.mjs after npm run web.
// Both renderers receive the same source, settings and clock. Keep the SVGs
// at native size so the available-width comparison uses a common scale.
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {render as pele} from 'pele';
import {render as siren} from '@ade_oshineye/siren';
import {lock} from '../tools/checkout.mjs';
import {now,checkSvg} from '../tests/runner.mjs';

const architecture=[
  'architecture-beta',
  '  group app(cloud)[Playground]',
  '  service page(server)[Web page] in app',
  '  service Item1(server)[New item] in app',
  '  service store(disk)[localStorage]',
  '  service api(internet)[Claude API]',
  '  page:R -- L:api',
  '  page:B -- T:store'
].join('\n');
const flow=[
  'flowchart TD',
  '  A[Agent writes the page] --> B[Browser draws the widgets and the page]',
  '  A --> C[Agent fixes the markup and tries again]'
].join('\n');

const out=[
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1128 788" width="1128" height="788" font-family="Arial,sans-serif" fill="#182838" role="img" aria-labelledby="heading details">',
  '<title id="heading">Two open Pele issues rendered by Pele and Siren</title>',
  '<desc id="details">Siren routes the API connection below New item and rewraps a 494 pixel flowchart to fit a 342 pixel column.</desc>',
  '<rect width="1128" height="788" fill="#f0f4f6"/>',
  '<path d="M24 58H1104" stroke="#c2ced5"/>',
  '<g font-weight="bold" font-size="22" text-anchor="middle">',
  '<text x="290" y="38">Pele '+lock.tag+'</text><text x="838" y="38">Siren</text></g>',
  '<g font-weight="bold" font-size="18"><text x="28" y="91">#138 · Connect Web page to Claude API</text>',
  '<text x="28" y="458">#142 · Fit the flowchart in 342 px</text></g>'
];

for(const [column,render] of [pele,siren].entries()){
  const left=24+548*column,center=left+266;
  const panel=(chart,y,height,caption)=>{
    checkSvg(chart.svg,chart.type);
    assert.ok(chart.width<=524 && chart.height<=height-50);
    const x=center-chart.width/2,top=y+Math.floor((height-44-chart.height)/2);
    const color=column===0?'#943912':'#00634e';
    out.push('<rect x="'+left+'" y="'+y+'" width="532" height="'+height+'" rx="10" fill="#fff"/>',
      '<g transform="translate('+x+' '+top+')">'+chart.svg+'</g>',
      '<text text-anchor="middle" font-weight="bold" font-size="16" fill="'+color+'" x="'+center+'" y="'+(y+height-19)+'">'+caption+'</text>');
  };
  const opts={responsive:false,now};
  const services=render(architecture,opts);
  assert.equal(services.svg.includes('M89,60L295,60'),column===0);
  panel(services,106,318,column?'The edge clears the unrelated service':'The edge runs through New item');
  const chart=render(flow,{...opts,maxWidth:342});
  assert.equal(chart.width,[494,314][column]);
  panel(chart,474,290,chart.width+' px wide  ·  '+Math.abs(342-chart.width)+(column?' px to spare':' px over'));
}
out.push('</svg>');
writeFileSync('docs/issue-examples.svg',out.join('\n')+'\n');
