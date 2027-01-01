// Cross-check the local evidence and the values shown in the handoff. Does
// not launch services or overwrite historical evidence. Run after ledger.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {productOnDisk} from './stability-log.mjs'

const dir=fileURLToPath(new URL('../../../docs/qa27/',import.meta.url))
const read=file=>readFileSync(resolve(dir,file),'utf8')
const json=file=>JSON.parse(read(file+'.json'))
const draft=process.argv.includes('--draft')
const {boards,rows}=json('sources'),scores=json('scores'),progress=json('progress')
const audit=json('audit'),manifest=json('runs')
const root=productOnDisk()
const report=read('QA-RESULTS.md'),ux=read('UX-BEFORE-AFTER.md'),decisions=read('DECISIONS.md')
const numbered=(text,pattern)=>Array.from(text.matchAll(pattern),m=>m[1]).sort()
const verified=manifest.index.filter(r=>r.current&&r.product===root&&!r.failed.length)
assert.equal(root,manifest.product)
assert(report.includes(root))
assert.deepEqual(numbered(decisions,/^### (B\d{2}) · /gm),Object.keys(boards).sort())
assert.deepEqual(numbered(ux,/^\| ([CD]\d{2}) /gm),Object.keys(scores).sort())
assert.equal(Object.keys(scores).length,60)
assert.equal(Object.keys(boards).length,14)
// A question mark contributes the entire 0..5 interval, never an imputed mark.
let board,comparisons=0
const reviewed=new Set()
for(const line of decisions.split('\n')){
 if(line.startsWith('### B'))board=line.slice(4,7)
 if(line.startsWith('### X018'))board='B09'
 const rating=/\b([0-5?]{6}) · ([0-9–]+)/.exec(line)
 if(!rating)continue
 const weights=boards[board].column==='data'?[30,15,20,10,10,15]:[20,30,10,20,10,10]
 const limits=[0,5].map(bound=>weights.reduce((n,w,i)=>n+w*(rating[1][i]==='?'?bound:Number(rating[1][i]))/5,0))
 assert.equal([...new Set(limits)].join('–'),rating[2],board+' '+rating[1])
 reviewed.add(board)
 comparisons++
}
assert.deepEqual([...reviewed].sort(),Object.keys(boards).sort())
assert.equal(Object.keys(rows).length,259)
const ids=Object.keys(progress).sort()
assert.deepEqual(numbered(read('TRACEABILITY.csv'),/^"([ENQCDX]\d+)"/gm),ids)
assert.deepEqual(ids.filter(id=>id.startsWith('X')),Array.from({length:audit.additional},(_,i)=>'X'+String(i+1).padStart(3,'0')))
assert.deepEqual(ids.filter(id=>!id.startsWith('X')),Object.keys(rows).sort())
for(const field of ['broken','missingTests','sourceDifferences'])assert.deepEqual(audit[field],[])
assert.deepEqual(audit.unverified.slice().sort(),ids.filter(id=>!progress[id].verified))
if(!draft){
 assert.deepEqual(audit.unverified,[])
 assert.deepEqual(manifest.missing,[])
 assert.deepEqual(manifest.pendingExtra,[])
 assert(manifest.cleanP1.length>=3)
 for(const mode of ['fast','observed']){
  const run=manifest.stability[mode]
  assert(verified.some(r=>r.run===run&&r.passed.includes('stability')))
  assert(read('STABILITY.md').includes(run))
 }
}
const statuses={}
for(const [id,entry] of Object.entries(progress)){
 if(!entry.verified)continue
 for(const key of ['files','env','actual','test','risk','next','choice','cause','expect','steps','group','before','after','status']){
  assert(entry[key]?.trim(),id+' '+key)
 }
 statuses[entry.status]=(statuses[entry.status]||0)+1
 if(id==='X014'){
  const tests=read(entry.after)
  assert(tests.includes('582 passed')&&tests.includes('533 passed'))
 }else if(id==='X017'){
  assert(read(entry.after).includes('2 passed'))
 }else{
  assert(verified.some(r=>entry.after.includes('/QA27/'+r.run+'/')),id+' has no link to the current product')
 }
}
let links=0
const check=path=>{
 const full=resolve(dir,path),info=statSync(full)
 assert(info.isDirectory()?readdirSync(full).length>0:info.size>0,path)
 links++
}
for(const file of readdirSync(dir).filter(name=>name.endsWith('.md'))){
 for(const [,url] of read(file).matchAll(/\]\(([^)]+)\)/g)){
  const path=url.split('#')[0]
  if(path&&!/^https?:/.test(path))check(path)
 }
}
const sums={C:[0,0,0],UI:[0,0,0],UX:[0,0,0]}
const references=Array.from({length:4},()=>[0,0])
// A score includes evidence captured during design review. Check the
// corresponding capture on this revision as well, using only the files
// attached to this particular criterion. A different frame is not equivalent.
const frame=path=>{
 const bytes=readFileSync(resolve(dir,path))
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',path)
 assert.equal(bytes.subarray(12,16).toString('ascii'),'IHDR',path)
 const size=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
 assert(size.every(n=>n>0),path)
 return size
}
const rechecked={criteria:0,captures:0,matchedFrames:0}
for(const [id,item] of Object.entries(scores)){
 const group=id[0]==='C'?'C':rows[id].topic
 const first=parseInt(rows[id].old,10),last=item.score
 for(const n of [first,last])assert(Number.isInteger(n)&&n<6&&n>=(group==='C'?0:1))
 const line=ux.split('\n').find(text=>text.startsWith('| '+id+' '))
 assert(line?.includes('| '+first+' | **'+last+'** |'),id)
 assert(item.reason.length>0)
 const entry=progress[id]
 if(entry.verified)rechecked.criteria++
 for(const target of item.evidence.split('|')){
  const original='../../output/QA27/'+target
  check(original)
  if(!entry.verified)continue
  const file=target.split('/').at(-1)
  const copies=entry.after.split('|').filter(path=>verified.some(
   r=>path==='../../output/QA27/'+r.run+'/'+file))
  assert(copies.length>0,id+' needs a new capture of '+file)
  for(const copy of copies){
   check(copy)
   if(file.endsWith('.png')){
    assert.deepEqual(frame(copy),frame(original),id+' different frame for '+file)
    rechecked.matchedFrames++
   }
  }
  rechecked.captures++
 }
 sums[group][0]++
 sums[group][1]+=first
 sums[group][2]+=last
 if(group!=='C'){
  const pair=references[Math.floor((Number(id.slice(1))-1)/10)]
  pair[0]+=2*first
  pair[1]+=2*last
 }
}
for(const [n,a,b] of Object.values(sums)){
 assert.equal(n,20)
 assert(ux.includes('| 20/20 | '+a+'/100 | **'+b+'/100** |'))
}
for(const [i,[a,b]] of references.entries()){
 const range='D'+String(i*10+1).padStart(2,'0')+'–D'+(i+1)*10
 assert(ux.split('\n').some(s=>s.includes('| '+range+' |')&&s.endsWith('| '+a+' → '+b+' |')),range)
}
if(!draft)assert.equal(rechecked.criteria,60)
console.log({draft,links,comparisons,sums,references,rechecked,statuses,remaining:audit.unverified.length})
