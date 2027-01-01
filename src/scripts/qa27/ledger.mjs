// Import the evidence as text only. Do not evaluate the two HTML documents.
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve,relative} from 'node:path'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'

const dest=resolve('../docs/qa27')
mkdirSync(dest,{recursive:true})
const get=p=>readFileSync(p,'utf8').replaceAll('\r','')
const put=(name,s)=>writeFileSync(join(dest,name),s)
const pad=n=>String(n).padStart(2,'0')
const range=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+pad(i+1))
const sourceIDs=['E91','Q96','N12','C20','D40'].flatMap(n=>range(n[0],+n.slice(1)))
const rIDs=range('R',90)
function parse(dir){
 const provenance={}
 const [master,ux,pre]=['Codex-Master-Prompt','UI-UX-So-sanh','Kiem-thu-truoc-public'].map((name,i)=>{
  const file='TripMate-'+name+'-2027-01-01.'+(i?'html':'md')
  const bytes=readFileSync(join(dir,file))
  provenance[file]=createHash('sha256').update(bytes).digest('hex')
  return bytes.toString('utf8').replaceAll('\r','')
 })
 const htmlText=h=>h.replace(/<[^>]*>/g,' ').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&#39;',"'").replaceAll('&quot;','"').replace(/\s+/g,' ').trim()
 const rows={},rounds={},boards={}
 const lines=master.split('\n')
 let qStatus=''
 for(const [i,s] of lines.entries()){
  const [,id,title]=/^### (B\d\d) · (.+)$/.exec(s)??[]
  if(id)boards[id]={title,column:lines[i+2].includes('Dữ liệu')?'data':'ui',codes:lines[i+2].match(/[EDQCN]\d\d/g),candidates:[4,5,6].map(d=>lines[i+d]),criteria:lines[i+8]}
  const q=/^### C([1-4])\./.exec(s)
  if(q)qStatus=['','Còn vấn đề','Chưa thử lại','Một phần','Đạt trong mẫu'][+q[1]]
  const at=i+1
  if(/^#### E\d\d ·/.test(s)){
   const [code,old,name]=s.slice(5).split(' · ')
   const [board,topic]=lines[i+2].split(' · ')
   const observation=lines[i+4].replace(/^- Quan sát · /,'')
   const expected=lines[i+5].replace(/^- Kiểm tiếp · /,'')
   assert(!rows[code]);rows[code]={at,board,old,name,topic,observation,expected}
  }else if(/^### N\d\d ·/.test(s)){
   const [code,name]=s.slice(4).split(' · ')
   const [board,...text]=lines[i+2].split(' · ')
   assert(!rows[code]);rows[code]={at,board,name,old:'Quan sát',observation:text.join(' · ')}
  }else if(/^\| [CQDR]\d\d /.test(s)){
   const [code,board,a,b,c,d,e,f]=s.slice(1,-1).split('|').map(x=>x.trim())
   assert(!rows[code]&&!rounds[code])
   if(code[0]==='R')rounds[code]={at,time:board,screen:a,task:b,result:c,targets:d,covered:e,memo:f}
   else if(code[0]==='C')rows[code]={at,board,name:a,old:b,observation:c,refs:d}
   else if(code[0]==='D')rows[code]={at,board,name:c,old:b,topic:a,observation:d,proposal:e,refs:f}
   else rows[code]={at,board,name:b,old:qStatus,prior:a,steps:c,observation:d,refs:e}
  }
 }
 assert.deepEqual(Object.keys(rows).sort(),sourceIDs.slice().sort())
 assert.deepEqual(Object.keys(rounds),rIDs)
 assert.deepEqual(Object.keys(boards),range('B',14))
 const evidence=(source,pattern)=>Object.fromEntries([...source.matchAll(pattern)].map(m=>[m[1],htmlText(m[0])]))
 const primary=evidence(pre,/<details class="[eq]" id="([EQ]\d\d)"[\s\S]+?<\/details>/g)
 const notes=evidence(ux,/<details class="obs" id="([EN]\d\d)"[\s\S]+?<\/details>/g)
 const criteria=evidence(ux,/<details class="grade" data-score="\d"><summary><span class="num">(\d\d)<\/span>[\s\S]+?<\/details>/g)
 assert.equal(Object.keys(primary).length,187)
 assert.equal(Object.keys(notes).length,49)
 assert.equal(Object.keys(criteria).length,40)
 const differences=[]
 for(const [id,v] of Object.entries(rows)){
  assert(v.board.split(', ').every(k=>boards[k]),id)
  const parts=[primary[id],notes[id],id[0]==='D'?criteria[id.slice(1)]:id[0]==='C'?htmlText(pre):null].filter(Boolean)
  assert(parts.length,id)
  const fields=['name','observation',...('CD'.includes(id[0])?['old']:[]),...('Q'===id[0]?['steps']:[])]
  for(const key of fields)if(!parts.every(text=>text.includes(v[key])))differences.push(id+' '+key)
 }
 const rtable=htmlText(pre)
 for(const [id,r] of Object.entries(rounds))if(!rtable.includes([+id.slice(1),r.time,r.screen,r.task,r.result,r.targets,r.covered,r.memo].join(' ')))differences.push(id+' round')
 return {provenance,boards,rows,rounds,differences}
}
const input=join(dest,'sources.json')
if(process.argv.includes('--import')){
 const data=parse(process.env.QA27_INPUT||join(homedir(),'Downloads'))
 console.log('Source differences',data.differences)
 put('sources.json',JSON.stringify(data,null,2)+'\n')
}
const data=JSON.parse(get(input))
const results=existsSync(join(dest,'progress.json'))?JSON.parse(get(join(dest,'progress.json'))):{}
const headers='id|trạng_thái_gốc|bảng|nhóm_lỗi|môi_trường|cách_tái_hiện|kỳ_vọng|thực_tế|nguyên_nhân_đã_xác_minh|phương_án|tệp_đổi|test_id|bằng_chứng_trước|bằng_chứng_sau|trạng_thái_mới|rủi_ro_còn_lại|bước_tiếp'.split('|')
const quote=value=>'"'+String(value??'').replaceAll('"','""').replaceAll('\n',' ')+'"'
const csv=rows=>'\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\n')+'\n'
const ids=sourceIDs.concat(Object.keys(results).filter(id=>/^X\d{3,}$/.test(id)).sort())
const missing=[],broken=[],unfinished=[]
for(const id of Object.keys(results))assert(ids.includes(id),id)
const lines=ids.map(id=>{
 const r=results[id]??{},v=data.rows[id]??r
 const related=Object.keys(data.boards).filter(b=>v.board.split(', ').includes(b)||data.boards[b].codes.includes(id))
 if(!r.test)missing.push(id)
 if(!r.verified)unfinished.push(id)
 for(const key of ['before','after','test','files'])if(r[key])for(const file of r[key].split('|')){
  if(!existsSync(resolve(dest,file.split('#')[0])))broken.push(id+' '+file)
 }
 if(r.verified)assert(r.test&&r.before&&r.after&&r.actual&&r.status&&r.env,id)
 return [id,v.old,related.join(' '),r.group??v.topic??v.name,r.env,r.steps??v.steps??v.name,r.expect??v.expected??data.boards[related[0]]?.criteria,r.actual,r.cause,r.choice,r.files,r.test,r.before,r.after,r.status??'Chưa kiểm',r.risk,r.next??'Dựng đối chứng theo dòng '+v.at]
})
assert.equal(new Set(lines.map(v=>v[0])).size,ids.length)
put('TRACEABILITY.csv',csv([headers,...lines]))
console.log('Sources',sourceIDs.length,'additional',ids.length-259,'R',rIDs.length,'without test',missing.length,'unverified',unfinished.length,'broken',broken)
put('audit.json',JSON.stringify({source:sourceIDs.length,additional:ids.length-259,missingTests:missing,unverified:unfinished,broken,sourceDifferences:data.differences},null,2)+'\n')
if(broken.length||data.differences.length||process.argv.includes('--final')&&(unfinished.length||missing.length))process.exitCode=1
