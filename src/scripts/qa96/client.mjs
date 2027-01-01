import assert from 'node:assert/strict'
export async function client(lab,account){
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
 const headers={'content-type':'application/json'}
 if(account!=null){
  const response=await fetch('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
   method:'POST',headers,body:JSON.stringify({...await lab.credentials(account),returnSecureToken:true})})
  assert(response.ok,'emulator account')
  headers.authorization='Bearer '+(await response.json()).idToken
 }
 return async(path,body,method=body?'POST':'GET',expected=200,accept)=>{
  assert.match(path,/^\/v1\//)
  const r=await lab.app.request(path,{headers:accept?{...headers,accept}:headers,method,body:body&&JSON.stringify(body)})
  if(r.status===404)assert.equal(r.status,expected,method+' '+path.split('?')[0]+' 404')
  const data=await r.json()
  assert.equal(r.status,expected,method+' '+path.split('?')[0]+' '+r.status+' '+(data?.code??''))
  return data
 }
}
export async function syncIndex(lab,key){
 const {processJob}=await import('../../services/api/src/disc/worker.ts')
 const ref=lab.db.doc('discJobs/'+key)
 const job=await ref.get()
 assert.equal(job.get('status'),'pending')
 // Make a fake job eligible immediately rather than sleeping through debounce.
 if(job.get('due')>Date.now())await ref.update({due:Date.now()})
 const r=await processJob(lab.db,key)
 assert.equal(r.result,'ready',r.result)
 assert.equal((await processJob(lab.db,key)).result,'skipped')
 return r
}
