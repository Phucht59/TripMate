import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const data=[
 ['Tùng','Tùng','Thủy Tạ',false,'place','Thủy Tạ'],
 ['Gặp bạn','Tùng','Thủy Tạ',false,'place','Gặp bạn'],
 ['Tùng','Tùng','Nhà hàng Thủy Tạ',false,'search','Nhà hàng Thủy Tạ'],
 ['Tùng','Tùng','',false,'adjust','Tùng'],
 ['','','Thủy Tạ',false,'place','Thủy Tạ'],
 ['Đọc sách','Tùng','Nhà hàng Thủy Tạ',true,'search','Đọc sách']
]
function trial(mode){
 const rows=[]
 for(const [title,prior,next,manual,action,want] of data){
  const initial={title,time:'09:15',minutes:60}
  let taps=0,draft={...initial}
  if(mode==='R0')draft.title=title||next
  if(mode==='B'&&action!=='adjust'&&(!title||!manual&&title===prior))draft.title=next
  if(mode==='D'&&action!=='adjust'){
   if(!title)draft.title=next
   else{taps++;draft.title=want===next?next:title} // explicit choice by the simulated user
  }
  rows.push({action,taps,valid:draft.title===want&&draft.minutes===60&&draft.time==='09:15'&&initial.title===title})
 }
 return rows
}
if(process.argv[2])console.log(JSON.stringify(trial(process.argv[2])))
else{
 const results=[]
 for(let i=0;i<6;i++)for(const mode of i%2?['D','B','R0']:['R0','B','D']){
  const cold=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),mode]))
  const warm=trial(mode)
  assert.deepEqual(cold,warm)
  if(mode!=='R0')assert(warm.every(r=>r.valid))
  results.push({mode,cold,warm})
 }
 mkdirSync('../output/QA96',{recursive:true})
 writeFileSync('../output/QA96/B04-model.json',JSON.stringify(results,null,2))
 for(const {mode,cold} of results.slice(0,3))console.log(mode,cold.map(r=>r.valid?r.taps:'x'))
}
