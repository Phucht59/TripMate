import {writeFileSync} from 'node:fs'
const examples=[
 ['Hội An','Đà Lạt',1,false,'edit'],['Hội An','Đà Lạt',1,false,'confirm'],
 ['Hội An','Đà Lạt',1,false,'idea'],['Đà Lạt','Đà Lạt',1,false,'none'],
 ['Hội An','Đà Lạt',2,true,'none'],['?', 'Đà Lạt',1,false,'none'],
 ['Hội An','?',1,false,'none'],['Hội An','Đà Lạt',0,false,'none']
]
const result=[]
for(let i=0;i<6;i++)for(const mode of i%2?['D','B','R0']:['R0','B','D']){
 const run=examples.map(([city,stop,days,connected,intent])=>{
  const mismatch=city!==stop&&city!=='?'&&stop!=='?'&&days===1&&!connected
  const ask=mode!=='R0'&&mismatch
  const click=ask?Number(mode==='D')+1:0
  const pass=ask===(intent!=='none')
  return {city,stop,days,connected,intent,click,pass}
 })
 result.push({i,mode,run,steps:run.reduce((sum,v)=>sum+v.click,0),passed:run.filter(v=>v.pass).length})
}
writeFileSync('../output/QA96/B09-model.json',JSON.stringify(result,null,2))
console.log(result.map(({mode,passed,steps})=>[mode,passed,steps]))
export async function measure(p){
 return p.evaluate(()=>{
  const label=document.querySelector('.tm-route-length')
  const text=new Range()
  text.selectNodeContents(label.childNodes[0])
  const select=label.querySelector('select').getBoundingClientRect()
  const button=document.querySelector('.tm-create-submit').getBoundingClientRect()
  const rect=label.getBoundingClientRect()
  return {width:innerWidth,height:innerHeight,offset:Math.round(select.left-rect.left),gap:Math.round(select.left-text.getBoundingClientRect().right),bottom:Math.round(button.bottom),visible:button.bottom<=innerHeight&&button.top>=0,overflow:document.body.scrollWidth-innerWidth}
 })
}
