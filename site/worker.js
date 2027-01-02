// Keep synchronous Blood rendering off the editor thread.
import {render} from '@ade_oshineye/siren'
self.onmessage=({data:{id,source}})=>{
  try{
    const {svg,width,height,type}=render(source,{
      links:false,images:false,limit:32768,maxEdges:500,outputLimit:4*1024*1024,
      responsive:false,padding:18
    })
    self.postMessage({id,svg,width,height,type})
  }catch(e){
    self.postMessage({id,error:String(e.message||'Unable to render this diagram.').slice(0,350),
      line:Number(e.line)||0,column:Number(e.column)||0})
  }
}
