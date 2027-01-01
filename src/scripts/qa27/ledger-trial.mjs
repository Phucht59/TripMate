import assert from 'node:assert/strict'
import {generate} from '../qa96/fixture.mjs'
import {client} from '../qa96/client.mjs'
export default async function ledgerTrial(lab){
 const t=await generate(lab,'ledger-trial')
 const path='/v1/trips/'+t.id+'/expenses'
 const request=await client(lab,0)
 const reader=await client(lab,1)
 const viewer=await client(lab,2)
 const report={cases:[]}
 const record=async (name,method)=>{
  const start=performance.now(),read=lab.stats().readUnits
  const res=await method()
  report.cases.push({name,ms:Math.round(performance.now()-start),reads:lab.stats().readUnits-read,bytes:Buffer.byteLength(JSON.stringify(res))})
  await lab.save('ledger-trial',report)
  return res
 }
 const item=(op,amount,changes={})=>request(path,{operationId:lab.hash(op+'ledger').slice(0,20),baseRevision:1,originalAmount:amount,
  currency:'VND',category:'Ăn uống',note:'Nước',visibility:'private',splitWith:[],independentPrivate:true,...changes})
 await item('first',77000)
 const query=path+'?visibility=private'
 const old=await request(query)
 const row=old.items[0]
 assert.equal(row.originalAmount,77000)
 const oldPlan=await request(path+'/overview')
 await item('edit',78000,{expenseId:row.id,expectedVersion:row.version})
 const after=await request(query)
 report.interleaved={overview:oldPlan.privateActual.VND,items:after.items[0].originalAmount}
 const stale=oldPlan.finance.categories.private.version
 const fresh=(await request(path+'/overview')).finance.categories.private.version
 const snap=query+'&snapshot=1'
 const series={A:()=>Promise.all([request(query),request(path+'/overview')]),
  B:()=>request(snap), C:()=>request(snap+'&known='+fresh)}
 for(let i=0;i<5;i++){
  for(const name of (i%2?['C','B','A']:['A','B','C'])){
   const result=await record(name,series[name])
   if(name==='A')assert.equal(result[1].privateActual.VND,result[0].items[0].originalAmount)
   if(name==='B')assert.equal(result.ledger?.actual.VND,result.items[0].originalAmount)
   if(name==='C'){assert.equal(result.unchanged,true);assert.deepEqual(result.items,[])}
  }
 }
 const changed=await record('C-changed',()=>request(snap+'&known='+stale))
 assert.equal(changed.ledger.plan.version,fresh)
 assert.equal(changed.ledger.actual.VND,78000)
 assert.equal(changed.items[0].originalAmount,78000)
 const peer=await reader(snap+'&known='+fresh)
 assert.deepEqual(peer.items,[])
 assert.deepEqual(peer.ledger.actual,{})
 await viewer(snap,undefined,'GET',404)
 const shared=await request(path+'?visibility=shared&snapshot=1')
 assert.deepEqual(shared.ledger.actual,{})
 await item('dollars',12.50,{currency:'USD'})
 const both=await request(snap+'&known='+fresh)
 assert.deepEqual(both.ledger.actual,{VND:78000,USD:1250})
 assert.equal(both.items.length,2)
 report.distinctScopes=true
 await lab.save('ledger-trial',report)
}
