// Draw with the installed package. The frame supplies ordinary CSS theme
// variables and a background so the SVG remains legible on dark pages.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {render} from '@ade_oshineye/siren';
import {checkSvg,now} from '../tests/runner.mjs';

const palette={
  bg:'#f8fafc',fg:'#162c46',line:'#405873',border:'#728da9',surface:'#e3efff',
  'surface-alt':'#e4f6f0',accent:'#285eaf',muted:'#46617d',radius:'8px',
  'series-1':'#3978ce','series-2':'#178773','series-3':'#e49a2e',
  'series-4':'#9366d0','series-5':'#cb6276','series-6':'#4588a8',
  'series-7':'#a96e44','series-8':'#307974'
};
const theme=Object.entries(palette).map(([name,value])=>'--pele-'+name+':'+value).join(';');
for(const name of ['review','cache','power']){
  const file='docs/examples/'+name;
  const src=readFileSync(file+'.mmd','utf8');
  const {width,height,svg,type}=render(src,{now,responsive:false});
  checkSvg(svg,type);
  const w=width+56,h=height+48;
  const frame='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" style="'+theme+'">\n'+
    '<rect width="100%" height="100%" rx="16" fill="'+palette.bg+'"/>\n'+
    '<g transform="translate(28 24)">'+svg+'</g>\n</svg>\n';
  if(process.argv.includes('--write'))writeFileSync(file+'.svg',frame);
  assert.equal(readFileSync(file+'.svg','utf8'),frame,'Rebuild with node evaluation/readme.mjs --write');
  console.log(file,width,height);
}
