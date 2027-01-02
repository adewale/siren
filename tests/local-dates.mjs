// Compare against independent Pele models, including repeated draws at
// different instants on one model. Node re-evaluates process.env.TZ live.
import assert from 'node:assert/strict'
import * as fc from 'fast-check'
import * as pele from 'pele'
import * as siren from '@ade_oshineye/siren'
import {documents} from './edits.mjs'

const initial=process.env.TZ
const zones=['UTC','America/Los_Angeles','Asia/Kolkata','Europe/London']
const instants=[Date.UTC(2026,0,1,2),Date.UTC(2026,2,8,8),Date.UTC(2026,10,1,7),Date.UTC(2026,11,31,22)]
function check(source,times){
  const a=siren.parse(source),b=pele.parse(source)
  for(const now of times){
    const expected=pele.render(b,{now})
    assert.deepEqual(siren.render(a,{now}),expected,process.env.TZ+' '+source)
    assert.deepEqual(siren.render(source,{now}),expected,process.env.TZ+' '+source)
  }
}
try {
  for(const zone of zones){
    process.env.TZ=zone
    check('gantt\nTask:1d',instants)
    check('gantt\naxisFormat %m-%d %H:%M %Z\nTask:1d',instants)
    check('gantt\ndateFormat YYYY-MM-DD\naxisFormat %H:%M:%S.%L\ntickInterval 1500millisecond\nTask:2026-01-01,6s',instants)
    check('gantt\nexcludes weekends\nTask:5d',instants)
    for(const day of ['2026-03-08','2026-11-01']){
      check('gantt\naxisFormat %H:%M %Z\ntickInterval 1hour\nShift:a,'+day+',1d',[instants[1]])
      check('gantt\ntickInterval 1day\nFirst:a,'+day+',1d\nSecond:after a,1d',[instants[2]])
    }
  }
  process.env.TZ='Asia/Kathmandu'
  check(documents().find(x=>x.id.startsWith('gantt-10-')).source,[1768478400000])
  check('gantt\ndateFormat YYYY\nA:1900,1930',[1768478400000])
  check('gantt\ndateFormat YYYY\naxisFormat %Y-%m-%d %Z\nA:1900,1930',[1768478400000])
  process.env.TZ='Australia/Lord_Howe'
  for(const day of ['2026-04-05','2026-10-04']){
    check('gantt\ndateFormat YYYY-MM-DD\naxisFormat %H:%M\ntickInterval 1hour\nTask:'+day+',5h',[instants[0]])
  }
  await fc.assert(fc.property(fc.constantFrom(...zones),fc.integer({min:0,max:365*24-1}),fc.integer({min:1,max:7}),(zone,hours,days)=>{
    process.env.TZ=zone
    check('gantt\nTask:'+days+'d',[Date.UTC(2026,0,1,hours)])
  }),{seed:734001,numRuns:45})
} finally {
  if(initial===undefined)delete process.env.TZ
  else process.env.TZ=initial
}
console.log('Local Gantt dates, daylight-saving folds and exclusions agree with Pele')
