// State-transition prototypes only. The app and DB are separately exercised by finance.mjs.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'

function prototype(mode){
 let manual, suggestion, category, applied, blocked=false, taps=0, writes=[]
 function update(value){
  suggestion=value
  blocked=value==='invalid'
  applied=mode==='C'
 }
 return {
  update,
  select(value){category=value},
  edit(value){manual=value;update(undefined)},
  save(){
   if(blocked)return
   if(suggestion && !applied){applied=true;taps++}
   if(suggestion && manual && manual!==suggestion.amount)return
   const amount=manual||suggestion?.amount
   if(amount)writes.push([amount,category||suggestion?.category])
  },
  resolve(){
   if(manual&&suggestion){taps++;manual=undefined;applied=true}
  },
  results(){return {taps,writes}}
 }
}
function trial(mode){
 const row={mode,taps:[],writes:[]}
 const hotel={amount:1200000,category:'hotel'},coffee={amount:55000,category:'food'}
 for(const [run,expected] of [
  [p=>{p.update(hotel);p.update('invalid');p.save();p.update();p.save()},[]],
  [p=>{p.update(hotel);p.save()},[[1200000,'hotel']]],
  [p=>{p.update(hotel);p.select('taxi');p.update(coffee);p.save()},[[55000,'taxi']]],
  [p=>{p.edit(63000);p.select('taxi');p.update('invalid');p.update();p.save()},[[63000,'taxi']]],
  [p=>{p.edit(60000);p.update(coffee);p.resolve();p.save()},[[55000,'food']]],
  [p=>{p.update(coffee);p.edit(70000);p.select('food');p.save()},[[70000,'food']]],
 ]){
  const p=prototype(mode)
  run(p)
  const {writes,taps}=p.results()
  assert.deepEqual(writes,expected)
  row.taps.push(taps)
  row.writes.push(writes)
 }
 return row
}
if(process.argv[2]==='one')console.log(JSON.stringify(trial(process.argv[3])))
else{
 const samples=[]
 for(let i=0;i<6;i++)for(const m of i%2?['D','C']:['C','D']){
  const cold=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'one',m]))
  const warm=trial(m)
  assert.deepEqual(cold,warm)
  samples.push({cold,warm})
 }
 mkdirSync('../output/QA96',{recursive:true})
 writeFileSync('../output/QA96/B05-model.json',JSON.stringify(samples,null,2))
 console.log(samples.slice(0,2).map(x=>[x.cold.mode,x.cold.taps]))
}
