import assert from 'node:assert/strict'
import {client} from '../qa96/client.mjs'
import {bookmarkRepresentation} from '../../packages/api-contract/social.ts'
import {clock} from '../qa96/fixture.mjs'
import {settle} from '../qa96/layers.mjs'
const route='/v1/saved/markers'
const item=(id,kind='place')=>({kind,id})
export default async function markers(lab){
 const actor=await client(lab,0),peer=await client(lab,1),anon=await client(lab)
 const items=Array.from({length:30},(_,i)=>item('ex-'+i))
 const test={ui:[],probes:[]}
 const save=()=>lab.save('markers',test)
 for(const [width,height] of [[390,844],[1536,699]]){
  const p=await lab.open({width,height,mobile:width<900,clock})
  const r={width,windows:[]}
  test.ui.push(r)
  try{
   await lab.login(p,0)
   const events=[]
   p.on('request',req=>{
    const path=new URL(req.url()).pathname
    if(path===route)events.push({batch:req.postDataJSON().items.length})
    else if(path.startsWith('/v1/saved/')&&req.method()==='GET')events.push({single:1})
   })
   for(let i=0;i<3;i++){
    events.length=0
    lab.reset()
    await p.goto('/explore')
    const query=p.getByRole('searchbox')
    await query.fill('cà phê Đà Lạt')
    await query.press('Enter')
    const target=p.locator('a[href="/places/vn-ca-phe-tung"]').first()
    await target.waitFor()
    await target.scrollIntoViewIfNeeded()
    await p.waitForLoadState('networkidle')
    await settle(p)
    r.windows.push({events:events.slice(),units:lab.stats().readUnits,cards:await p.locator('[data-save-kind]').count()})
    await save()
   }
  }catch(e){await lab.shot(p,'markers-fail-'+width);throw e}
  finally{await p.context().close()}
 }
 const target=lab.db.collection('beta2Accounts').doc((await lab.auth.getUserByEmail(lab.f.accounts[0])).uid).collection('saved')
 for(const hits of [0,3,30]){
  if(hits){
   const w=lab.db.batch()
   for(const entry of items.slice(0,hits))w.set(target.doc(entry.id),{...entry,collectionId:'local-only',time:1})
   await w.commit()
  }
  const row={hits}
  test.probes.push(row)
  try{
   for(const variant of ['separate','batch']){
    const samples=row[variant]=[]
    for(let i=0;i<6;i++){
     lab.reset()
     const t=performance.now()
     let values
     if(variant==='batch'){
      try{values=(await actor(route,{items})).values}
      catch(e){if(!String(e.message).includes('404'))throw e;row.missing=true;break}
     }else{
      values=await Promise.all(items.map(v=>actor('/v1/saved/'+v.kind+'/'+v.id,null,'GET',200,bookmarkRepresentation)))
     }
     samples.push({ms:performance.now()-t,reads:lab.stats().readUnits})
     assert.deepEqual(values,items.map((_,j)=>j<hits))
    }
   }
   if(!row.missing){
    assert(!(await peer(route,{items})).values.some(Boolean))
    // One member authorization read in addition to the bounded query.
    assert(row.batch.every(s=>s.reads<=1+Math.max(hits,1)))
   }
  }finally{
   await save()
   if(hits){const w=lab.db.batch();for(const entry of items.slice(0,hits))w.delete(target.doc(entry.id));await w.commit()}
  }
 }
 assert(!test.probes.some(r=>r.missing))
 await anon(route,{items},'POST',401)
 await actor(route,{items:[...items,items[0]]},'POST',422)
 await actor(route,{items:[item('bad/id')]},'POST',422)
 await actor(route,{items:[],actor:'other'},'POST',422)
 const check=[item('da-lat'),item(lab.f.photoPostId,'post')]
 const expected=[]
 for(const {kind,id} of check)expected.push(Boolean(await actor('/v1/saved/'+kind+'/'+id)))
 const mixed=await actor(route,{items:check})
 assert.deepEqual(mixed,{values:expected})
 test.scopes=true
 await save()
}
