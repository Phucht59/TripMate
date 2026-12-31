import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'
import {proofs,verifyMeasurements} from './evidence.mjs'
const dir=resolve('../docs/qa96')
const out=resolve('../output/QA96')
mkdirSync(out,{recursive:true})
mkdirSync(dir,{recursive:true})
const read=(name)=>readFileSync(name,'utf8').replace(/^\ufeff/,'')
const list=Array.from({length:96},(_,i)=>'Q'+String(i+1).padStart(2,'0'))
const idFile=dir+'/cases.json'
const tsv=entries=>'\ufeff'+[Object.keys(entries[0]),...entries.map(r=>Object.values(r))].map(fields=>fields.map(s=>String(s).replace(/[\r\n\t]/g,' ')).join('\t')).join('\r\n')+'\r\n'
const text=x=>x.replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replace(/\s+/g,' ').trim()
if(process.argv.includes('--import')){
 const root=resolve(process.env.QA96_INPUT??homedir()+'/Downloads')
 const src=['TripMate-Codex-Master-Prompt-QA96.md','TripMate-Kiem-thu-2026-12-31.html'].map(n=>resolve(root,n))
 const [m,h]=src.map(n=>read(n).replaceAll('\r\n','\n'))
 const proofs=src.map(p=>createHash('sha256').update(readFileSync(p)).digest('hex'))
 const groups=[...m.matchAll(/^### 7\.\d+\. (.+)$/gm)]
 const rows=[...m.matchAll(/^#### (Q\d\d) · (.*?) · (.+)\n\n- \*\*Tái hiện\*\* · (.+)\n- \*\*Đã quan sát\*\* · (.+)\n- \*\*Hướng cần kiểm chứng\*\* · (.+)\n- \*\*Kiểm thêm sau sửa · (B\d\d)\*\* · (.+)$/gm)]
 const htmlRows=[...h.matchAll(/<details class="entry [^"]+" id="(q\d\d)" data-pr="(\w+)" data-gr="([^"]+)">(.*?)<\/details>/gs)]
 const boards=[...m.matchAll(/^#### (B\d\d) · (.+)\n\n(.+)\n\n- \*\*A\*\* · (.+)\n- \*\*B\*\* · (.+)\n- \*\*C\*\* · (.+)\n\n\*\*Phép thử phân định\*\* · (.+)\n\n\*\*Bằng chứng bổ sung\*\* · (.+)/gm)]
 const htmlBoards=[...h.matchAll(/<details class="method" id="m(\d+)">(.*?)<\/details>/gs)]
 assert.deepEqual(rows.map(r=>r[1]),list)
 assert.deepEqual(htmlRows.map(r=>r[1].toUpperCase()),list)
 assert.equal(boards.length,12)
 assert.equal(htmlBoards.length,12)
 const differences=[]
 const compare=(id,x,y)=>{if(text(x)!==text(y))differences.push({id,x,y})}
 const baseline=rows.map(([_,id,level,title,repro,history,request,board,accept],i)=>{
  const module=groups.filter(g=>g.index<rows[i].index).at(-1)[1]
  const [,,priority,area,content]=htmlRows[i]
  compare(id,module,area)
  compare(id,level,priority==='GIU'?'GIỮ':priority)
  compare(id,title,content.match(/class="label">(.*?)<em>/s)[1])
  const values=[...content.matchAll(/<div><b>[^<]+<\/b>(.*?)<\/div>/gs)].map(x=>x[1])
  assert.equal(values.length,3)
  ;[repro,history,request].forEach((v,j)=>compare(id,v,values[j]))
  return {id,level,module,title,repro,history,request,board,accept}
 })
 const tables=boards.map(([_,id,title,scope,A,B,C,test,extra],i)=>{
  const body=htmlBoards[i][2]
  const choices=[...body.matchAll(/class="candidate[^"]*"><b>[^<]+<\/b>(.*?)<\/div>/gs)]
  assert.equal(choices.length,3)
  ;[A,B,C].forEach((v,j)=>compare(id,v,choices[j][1]))
  compare(id,test,body.match(/class="prove"><b>[^<]+<\/b>(.*?)<div class="tags">/s)[1])
  return {id,title,scope,A,B,C,test,extra}
 })
 console.log('Compared 96 cases and 12 tables. Differences',differences.length)
 if(differences.length)console.log(differences.slice(0,3))
 const journeys=[...m.matchAll(/^\| (E[1-7]) \| (.*?) \| (.*?) \|$/gm)].map(([_,id,steps,accept])=>({id,steps,accept}))
 assert.equal(journeys.length,7)
 const p1=[...m.matchAll(/^\| (0[1-9]) \| (.+?) \| (Q[\d, Q]+) \| (B\d\d) \| (.+?) \|$/gm)].map(([_,group,title,ids,board,caseGoal])=>({group,title,ids:ids.split(', '),board,caseGoal}))
 assert.equal(p1.length,9)
 const obj={proofs,baseline,tables,p1,journeys,differences}
 if(existsSync(idFile))assert.deepEqual(JSON.parse(read(idFile)),obj)
 else writeFileSync(idFile,JSON.stringify(obj,null,2)+'\n')
}
const {baseline,tables,p1,journeys}=JSON.parse(read(idFile))
assert.deepEqual(baseline.map(c=>c.id),list)
const states=['PASS-FIXED','PASS-KEPT','PARTIAL','FAIL','BLOCKED','NOT RUN']
const results=JSON.parse(read(dir+'/results.json'))
assert(Object.keys(results).every(k=>list.includes(k)))
if(process.argv.includes('--check'))assert.deepEqual(Object.keys(results).sort(),list)
const check=process.argv.includes('--check')
const entries=baseline.map(r=>{
 const v=results[r.id]??{}
 const rec={id:r.id,priority:r.level,module:r.module,title:r.title,history:r.history,accept:r.accept,current:'',build:'',fixture:'',hypotheses:'',cause:'',board:r.board,decision:'',change:'',command:'',before:'',after:'',status:'NOT RUN',evidence:'',risks:'',...v}
 assert.equal(rec.id,r.id)
 assert(states.includes(rec.status))
 if(rec.status.startsWith('PASS-'))for(const f of ['current','build','fixture','cause','decision','command','before','after','evidence'])assert(rec[f],rec.id+' lacks '+f)
 if(check){
  assert.equal(r.level,rec.priority)
  assert.equal(r.board,rec.board)
  for(const m of rec.command.matchAll(/-Case ([a-z0-9-]+)/g))assert(existsSync('scripts/qa96/'+m[1]+'.mjs'),m[1])
  const {artifacts,missing}=proofs(out,rec.evidence)
  assert.deepEqual(missing,[],rec.id+' missing '+missing)
  assert(artifacts.length,rec.id)
 }
 return rec
})
const count=(key,values)=>Object.fromEntries(values.map(k=>[k,entries.filter(r=>r[key]===k).length]))
assert.deepEqual(count('priority',['P1','P2','P3','GIỮ']),{P1:11,P2:31,P3:10,'GIỮ':44})
assert.deepEqual(p1.flatMap(a=>a.ids).sort(),entries.filter(r=>r.priority==='P1').map(r=>r.id))
const status=count('status',states)
assert.equal(Object.values(status).reduce((x,y)=>x+y),96)
assert.equal(new Set(entries.map(r=>r.board)).size,12)
const audit={status,byPriority:{},p1:{},boards:{},journeys:{}}
const summary=ids=>{
 const verified=ids.filter(k=>results[k]?.status?.startsWith('PASS-')).length
 return {count:ids.length,verified,complete:verified===ids.length&&verified>0}
}
for(const l of ['P1','P2','P3','GIỮ'])audit.byPriority[l]=summary(entries.filter(r=>r.priority===l).map(r=>r.id))
for(const g of p1)audit.p1[g.group]=summary(g.ids)
for(const t of tables)audit.boards[t.id]=summary(entries.filter(r=>r.board===t.id).map(r=>r.id))
const checks=JSON.parse(read(dir+'/journeys.json'))
assert.deepEqual(checks.map(r=>r.id),journeys.map(j=>j.id))
assert.equal(new Set(checks.map(r=>r.id)).size,7)
assert.equal(new Set(tables.map(r=>r.id)).size,12)
assert.equal(new Set(p1.map(r=>r.group)).size,9)
assert.equal(Object.values(audit.boards).reduce((n,r)=>n+r.count,0),96)
const sessions=journeys.map((j,i)=>{
 const r=checks[i]
 const ids=r.cases.split(' ')
 assert(ids.every(id=>list.includes(id)))
 assert(r.result&&r.exception&&r.evidence&&r.command)
 if(check)assert.deepEqual(proofs(out,r.evidence).missing,[])
 assert(['PASS','PARTIAL','FAIL','BLOCKED','NOT RUN'].includes(r.status))
 const valid=summary(ids).verified===ids.length
 audit.journeys[j.id]=r.status==='PASS'&&!valid?'PARTIAL':r.status
 return {...j,...r,status:audit.journeys[j.id]}
})
writeFileSync(out+'/E1-E7.tsv',tsv(sessions))
const record=dir+'/integration.json'
if(existsSync(record)){
 const measured=JSON.parse(read(record))
 const all=measured.map(r=>r.name)
 assert.equal(new Set(all).size,all.length)
 const expected=[...read('scripts/qa96/retest.ps1').matchAll(/^  \w+='([a-z,-]+)'/gm)].flatMap(m=>m[1].split(','))
 assert.deepEqual(all.sort(),expected.sort())
 if(check){
  verifyMeasurements(out,measured)
  const byCase=entries.flatMap(r=>Array.from(r.command.matchAll(/-Case ([a-z0-9-]+)/g),m=>m[1]))
  for(const suite of all)assert(byCase.includes(suite),'No Q mapped to '+suite)
  for(const r of checks)for(const suite of r.suites.split(','))assert(all.includes(suite),'Missing journey suite '+suite)
  assert(entries.every(r=>r.status.startsWith('PASS-')&&r.hypotheses&&r.change&&r.risks))
  assert(Object.values(audit.journeys).every(s=>s==='PASS'))
  for(const family of [audit.p1,audit.boards,audit.byPriority])assert(Object.values(family).every(r=>r.complete))
 }
 audit.suites=all.length
}else if(check)assert.fail('No integrated run index yet')
writeFileSync(out+'/Q01-Q96.tsv',tsv(entries))
writeFileSync(out+'/trang-thai.json',JSON.stringify(audit,null,2))
console.log({status,byPriority:audit.byPriority,tables:tables.length,groups:p1.length,journeys:audit.journeys,suites:audit.suites})
