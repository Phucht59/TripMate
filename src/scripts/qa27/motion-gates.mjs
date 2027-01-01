import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Re-evaluate the original browser evidence, without replaying artificial
// clicks or requiring a running server. Run from src, e.g.
// node scripts/qa27/motion-gates.mjs R17-interactions menu
const tests={
 menu:['menu-open','menu-close','menu-interrupt'],
 map:['resize390','compact-map','toggle-interrupt','resize320'],
}

export function violations(name,{frames,events}){
 const bad=[]
 const menu=tests.menu.includes(name)
 if(!menu&&!tests.map.includes(name))return bad
 // The scrolled screenshot intentionally includes a partially hidden map.
 // Gate the new viewport after resize, never the pre-resize scroll position.
 const after=name.startsWith('resize')?events.find(e=>e.type==='resize')?.t:0
 if(after==null)return [{problem:'Missing resize event'}]
 for(const [index,f] of frames.entries()){
  if(f.t<after)continue
  for(const [name,n] of Object.entries(f.nodes)){
   // The sampler tests disabled, inert and pointer-events before opacity.
   // Do not flag a native transparent select inside a visible custom label.
   if(menu){
    if(!['first','second','third','last'].includes(name)||n.state!=='invisible'||n.opacity!==0||n.center!=='hit')continue
   }else{
    if(!['selected','cluster12','add','prev','next','zoom','minus','center'].includes(name)||
      n.state!=='enabled'||!n.center.startsWith('other:')||n.clipped)continue
   }
   bad.push({index,t:f.t,until:frames[index+1]?.t,name,label:n.label,center:n.center,opacity:n.opacity,rect:n.rect,scrollY:f.scrollY})
  }
 }
 return bad
}

export async function audit(root,rows,kind){
 assert(Object.hasOwn(tests,kind))
 const report=[]
 for(const row of rows.filter(r=>kind==='menu'?r.width!==320:r.width===320)){
  for(const name of tests[kind]){
   const file=row.traces[name]?.file
   assert(file&&/^motion-[a-z0-9-]+$/.test(file),'missing '+row.id+' '+name)
   const trace=JSON.parse(await readFile(resolve(root,file+'.json'),'utf8'))
   assert(trace.frames.length>=3&&trace.frames.at(-1).phase==='end',file+' incomplete')
   const required=kind==='menu'?['first','last']:['selected','zoom','add']
   for(const key of required)assert(trace.frames.some(f=>f.nodes[key]),file+' no '+key)
   const bad=violations(name,trace)
   report.push({file,frames:trace.frames.length,bad})
  }
 }
 assert(report.length>0,'No traces for '+kind)
 return report
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [run,kind]=process.argv.slice(2)
 assert.match(run,/^[\w-]+$/)
 const root=resolve('../output/QA27',run)
 const rows=JSON.parse(await readFile(resolve(root,'motion.json'),'utf8'))
 const report=await audit(root,rows,kind)
 const failed=report.filter(r=>r.bad.length)
 for(const r of failed)console.log(r.file,r.bad.length,'samples',JSON.stringify(r.bad[0]))
 console.log(report.length+' traces, '+failed.length+' failed')
 assert.equal(failed.length,0,kind+' hit-test violations')
}
