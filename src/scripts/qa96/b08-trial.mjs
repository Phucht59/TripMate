import {writeFileSync} from 'node:fs'
const rows=[]
for(let round=0;round<6;round++)for(const mode of round%2?['R0','C','D']:['D','C','R0']){
 for(const which of ['guides','posts'])for(const where of [0,1,2,3,5,-1]){
  const cap={R0:1,C:2,D:3}[mode]
  const last=where===0?2:where===-1?2:where
  let buttons=0
  for(let index=1;index<last;index++)if(index%cap===0)buttons++
  rows.push({round,which,mode,where,buttons,initial:Math.min(cap,last),total:last})
 }
}
writeFileSync('../output/QA96/B08-model.json',JSON.stringify(rows,null,2))
for(const mode of ['R0','C','D']){
 const r=rows.filter(t=>t.mode===mode&&t.round===0&&t.which==='posts')
 console.log(mode,r.map(x=>x.buttons),r.map(x=>x.initial))
}
