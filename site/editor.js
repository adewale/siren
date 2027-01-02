import {basicSetup} from 'codemirror'
import {EditorView} from '@codemirror/view'
import {EditorState} from '@codemirror/state'
import {HighlightStyle,StreamLanguage,syntaxHighlighting} from '@codemirror/language'
import {tags} from '@lezer/highlight'

const highlighting=syntaxHighlighting(HighlightStyle.define([
 {tag:tags.keyword,color:'var(--red)'},{tag:tags.string,color:'var(--green)'},
 {tag:[tags.number,tags.typeName],color:'var(--blue)'},{tag:tags.comment,color:'var(--muted)'}
]))

const mermaid=StreamLanguage.define({
 token(stream){
   if(stream.eatSpace())return null
   if(stream.match('%%')){stream.skipToEnd();return 'comment'}
   if(stream.match(/^"(?:[^"\\]|\\.)*"?/))return 'string'
   if(stream.match(/^(?:flowchart|graph|stateDiagram-v2|state|as|direction|LR|TB|TD|RL|BT|sequenceDiagram|participant|classDiagram|class|gantt|timeline|sankey-beta|erDiagram|pie|dateFormat|title|subgraph|end|note|loop|alt|else)\b/))return 'keyword'
   if(stream.match(/^(?:-+>>?|==>|\d+|[A-Z]\w*)/))return 'typeName'
   if(!stream.match(/^\w+/))stream.next()
   return null
 }
})
function mermaidEditor(parent,doc,change){
 return new EditorView({parent,state:EditorState.create({doc,extensions:[
    basicSetup,mermaid,highlighting,EditorView.lineWrapping,
    EditorView.contentAttributes.of({'aria-label':'Mermaid source',spellcheck:'false'}),
    EditorView.updateListener.of(u=>{if(u.docChanged)change(u.state.doc.toString())})
 ]})})
}

const el=id=>document.getElementById('siren-'+id)
let timeout
function notify(text){
 const box=document.getElementById('toast')
 box.textContent=text;box.classList.add('show')
 clearTimeout(timeout);timeout=setTimeout(()=>box.classList.remove('show'),2500)
}
async function copy(value){
 try{await navigator.clipboard.writeText(value);notify('Copied to clipboard')}
 catch{window.prompt('Copy this text',value)}
}
// Each download owns its address, so a later edit cannot change the file.
function download(name,content,type='text/plain'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

function openEditor(){
 const samples=JSON.parse(el('samples').textContent)
 const picker=el('sample'),status=el('status'),save=el('export'),preview=el('image'),error=el('error')
 const limit=32768
 let fileRevision=0,fileOption,original,selected
 let view,worker,timer,deadline=null,id=0,svg='',zoom=1,url='',bounds,candidate
 function message(text,kind=''){
   status.textContent=text
   status.dataset.state=kind
 }
 function discardCandidate(){
   if(!candidate)return
   clearTimeout(candidate.timer)
   URL.revokeObjectURL(candidate.url)
   candidate=null
 }
 function stale(){
   discardCandidate()
   save.disabled=true
   svg=''
   preview.classList.toggle('stale',!!url)
   error.hidden=true
 }
 function finish(){
   clearTimeout(deadline)
   deadline=null
 }
 function stop(){
   finish()
   worker?.terminate()
   worker=null
 }
 function fail(msg){
   message(url?'Last valid preview':'Waiting for a valid diagram','error')
   error.hidden=false
   error.textContent=msg
 }
 function size(){
   if(!bounds)return
   const canvas=el('canvas')
   const ratio=Math.min((canvas.clientWidth-40)/bounds.width,(canvas.clientHeight-40)/bounds.height,1.65)*zoom
   if(ratio<=0)return
   preview.style.width=Math.max(1,Math.round(bounds.width*ratio))+'px'
   preview.style.height=Math.max(1,Math.round(bounds.height*ratio))+'px'
   el('fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%'
   el('in').disabled=zoom>=4
   el('out').disabled=zoom<=0.5
 }
 async function receive({data:r}){
   if(r.id!==id||deadline===null)return
   finish()
   if(r.error){
     const at=r.line>0?'Line '+r.line+(r.column?' · column '+r.column:'')+' — ':''
     fail(at+r.error)
     return
   }
   // Keep user labels in an isolated SVG image. Never inject source or result into page HTML.
   const doc=new DOMParser().parseFromString(r.svg,'image/svg+xml')
   const root=doc.documentElement
   if(root.localName!=='svg'||!(r.width>0&&r.height>0)||doc.querySelector('script, foreignObject, iframe, image, animate, set')){
     fail('Choose a diagram made of text and shapes. Embedded media and active content are disabled.')
     return
   }
   for(const node of doc.querySelectorAll('*')){
     for(const attr of [...node.attributes]){
       if(/^on/i.test(attr.localName)||(/^href$/i.test(attr.localName)&&!attr.value.startsWith('#')))node.removeAttributeNode(attr)
     }
   }
   root.style.setProperty('--pele-accent','#c52925')
   root.style.setProperty('--pele-surface','#f9f4ef')
   root.style.setProperty('--pele-surface-alt','#fbe5e0')
   root.style.setProperty('--pele-line','#423b36')
   const fresh=new XMLSerializer().serializeToString(root)
   // Decoding can outlive the edit that requested it. Keep the last good
   // image visible, but own the pending URL separately from the idle worker.
   const next=candidate={url:''}
   const failed=()=>{
     if(candidate!==next)return
     discardCandidate()
     fail('The SVG could not be displayed. Check the source and try again.')
   }
   try{
     next.url=URL.createObjectURL(new Blob([fresh],{type:'image/svg+xml'}))
     next.timer=setTimeout(failed,15000)
     const probe=new Image()
     probe.src=next.url
     await probe.decode()
   }catch{failed();return}
   if(candidate!==next)return
   clearTimeout(next.timer)
   candidate=null
   if(url)URL.revokeObjectURL(url)
   url=next.url
   svg=fresh
   preview.src=url
   preview.alt=(r.type||'Mermaid')+' diagram rendered from the adjacent source'
   preview.hidden=false
   preview.classList.remove('stale')
   el('pending').hidden=true
   el('info').textContent=r.type+' · '+Math.round(r.width)+' × '+Math.round(r.height)
   bounds={width:r.width,height:r.height}
   size()
   save.disabled=false
   message('Up to date','ok')
 }
 function queue(source,delay=260){
   ++fileRevision // A late file read must never displace a newer edit or selection.
   const n=++id
   clearTimeout(timer)
   // A busy worker cannot cancel synchronous layout. Retire it before
   // validating the next edit, even if that edit won't start a new job.
   // An idle worker can reuse its compiled module and font measurements.
   if(deadline!==null)stop()
   stale()
   if(!source.trim()){fail('Enter a Mermaid diagram. Start with flowchart LR or choose a sample.');return}
   if(source.length>limit){fail('Shorten this diagram to 32,768 characters or fewer.');return}
   message(worker?'Rendering…':'Loading Siren…')
   timer=setTimeout(()=>{
     try{
       if(!worker){
         const instance=new Worker(new URL(SIREN_WORKER_URL,import.meta.url),{type:'module'})
         worker=instance
         instance.onmessage=receive
         instance.onerror=instance.onmessageerror=event=>{
           event.preventDefault()
           if(instance!==worker)return
           const pending=deadline!==null
           stop()
           if(pending)fail('Siren could not finish rendering. Check that this browser supports WebAssembly and retry.')
         }
       }
       worker.postMessage({id:n,source})
       deadline=setTimeout(()=>{
         if(id!==n)return
         stop()
         fail('Rendering took too long. Simplify the diagram and try again.')
       },15000)
     }catch(e){stop();fail('This browser could not open the Siren worker.')}
   },delay)
 }
 function load(source){
   zoom=1
   view?.destroy()
   original=source
   selected=picker.value
   if(url)URL.revokeObjectURL(url)
   url='';bounds=null;preview.hidden=true;preview.removeAttribute('src');el('pending').hidden=false;el('info').textContent=''
   view=mermaidEditor(el('source'),source,text=>queue(text))
   queue(source,0)
 }
 const mayReplace=()=>!view||view.state.doc.toString()===original||confirm('Discard your changes and open another diagram?')
 const input=el('file')
 el('open').onclick=()=>input.click()
 input.onchange=async()=>{
   const file=input.files[0]
   if(!file)return
   input.value=''
   const ticket=++fileRevision
   const tooLong='Choose a Mermaid file of at most 32,768 characters.'
   // Every UTF-16 unit takes at most three UTF-8 bytes, plus an optional BOM.
   if(file.size>3*limit+3){notify(tooLong);return}
   let source
   try{
     source=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
   }catch{
     if(ticket===fileRevision)notify('Could not read this file. Choose a UTF-8 Mermaid file.')
     return
   }
   if(ticket!==fileRevision)return
   if(source.length>limit){notify(tooLong);return}
   if(!mayReplace())return
   // Only the active file needs an entry in the picker and a source for Reset.
   fileOption?.remove()
   fileOption=new Option(file.name,'diagram')
   picker.add(fileOption)
   picker.value=fileOption.value
   load(source.replace(/\r\n?/g,'\n'))
 }
 function chooseSample(){
   fileOption?.remove()
   fileOption=null
   load(samples[picker.value])
 }
 picker.onchange=()=>{
   if(mayReplace())chooseSample()
   else picker.value=selected
 }
 el('reset').onclick=()=>{
   if(view.state.doc.toString()===original||confirm('Replace your changes to this diagram with the original source?'))load(original)
 }
 el('copy').onclick=()=>copy(view.state.doc.toString())
 el('mmd').onclick=()=>download(picker.value+'.mmd',view.state.doc.toString())
 save.onclick=()=>{if(svg)download(picker.value+'.svg',svg,'image/svg+xml')}
 el('in').onclick=()=>{zoom=Math.min(4,zoom*1.25);size()}
 el('out').onclick=()=>{zoom=Math.max(.5,zoom/1.25);size()}
 el('fit').onclick=()=>{zoom=1;size()}
 el('retry').onclick=()=>queue(view.state.doc.toString(),0)
 new ResizeObserver(size).observe(el('canvas'))
 window.addEventListener('pagehide',e=>{
   if(e.persisted)return
   ++id
   ++fileRevision
   clearTimeout(timer)
   stop()
   stale()
   if(url)URL.revokeObjectURL(url)
 })
 picker.value='counter'
 chooseSample()
}
openEditor()
