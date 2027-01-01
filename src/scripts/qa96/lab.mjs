import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash,X509Certificate} from 'node:crypto'
import {chromium,firefox,webkit} from 'playwright-core'
import {build,preview} from 'vite'
import {startMediaStore} from '../review-media-store.mjs'
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs'

const env=process.env,[suite,run]=process.argv.slice(2)
assert.match(run,/^[\w-]+$/)
assert.match(suite,/^[a-z][a-z0-9-]*$/)
assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral')
assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation')
assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829')
assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
assert(usesFirebaseEmulators())
assert(!env.GOOGLE_APPLICATION_CREDENTIALS&&!env.VERCEL&&!env.FIREBASE_SERVICE_ACCOUNT_JSON&&!env.FIREBASE_SERVICE_ACCOUNT_BASE64)
const {db,auth}=getFirebaseAdmin()
assert.equal((await db.listCollections()).length,0)
assert.equal((await auth.listUsers(1)).users.length,0)
const qa27=suite==='qa27'
const root='../output/'+(qa27?'QA27':'QA96')+'/'+run
if(qa27)await mkdir('../output/QA27',{recursive:true})
await mkdir(root,{recursive:!qa27})
const baseURL='https://127.0.0.1:4173'
const pfx=Buffer.from(env.TRIPMATE_REVIEW_PFX,'base64')
delete env.TRIPMATE_REVIEW_PFX
for(const name of Object.keys(env))if(/^(TRIPMATE_(?:AUDIT_|OTP_|AUTH_OTP|MEDIA_)|VITE_|RESEND_API_KEY)/.test(name))delete env[name]
const flags={
 ...(qa27 && env.QA27_OFFLINE==='1'?{TRIPMATE_OFFLINE:'on'}:{}),
 HOST:'127.0.0.1',PORT:'8787',TRIPMATE_UX_TEN:'1',TRIPMATE_STORIES_ENABLED:'true',TRIPMATE_PUBLIC_BROWSING:'true',
 TRIPMATE_AUTH_ORIGINS:'http://127.0.0.1:4173',VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:env.GCLOUD_PROJECT,
 VITE_FIREBASE_AUTH_EMULATOR_URL:'same-origin',VITE_FIRESTORE_REVIEW_PROXY:'same-origin',VITE_FIRESTORE_EMULATOR_PORT:'19830',
 VITE_FIREBASE_API_KEY:'local-emulator',VITE_FIREBASE_APP_ID:'demo-local',VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1',
 TRIPMATE_NEXT:'disc',TRIPMATE_STAGE:'preview',TRIPMATE_DISC_VISION:'off',TRIPMATE_DISC_PARALLEL:'off',VITE_TRIPMATE_DISC_OPENING:'grid',
}
for(const flag of ['TEAM_IDEAS','GROUP_ROUNDS','TWO_PARTY_FINANCE','GROUP_ALBUM','GUIDE_REMIX','MEMBER_PRECONDITIONS','MANUAL_AGENDA','RANKED_FEED','PLACE_OFFERS','QUESTION_PLACES','PROFILE_MAP','TODAY_INDEX','COMPANION','DISC','DISC_EDITION','DISC_RERANK','DISC_POLICY','DISC_CONSENT','DISC_FAIR'])flags['TRIPMATE_'+flag]='on'
for(const flag of ['COMPANION','LOCAL_OUTLOOK','DISC','DISC_UI','DISC_CONSENT'])flags['VITE_TRIPMATE_'+flag]='on'
Object.assign(env,flags)
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{encoding:'utf8',env:{...env,TRIPMATE_MEMBER_PRECONDITIONS:'off'}})
const f=JSON.parse(seed.slice(seed.indexOf('{')))
const ip=s=>['127.0.0.1','localhost','[::1]'].includes(new URL(s).hostname)
const localFetch=globalThis.fetch
let stats
function reset(){
 stats={api:0,bodyBytes:0,photoBytes:0,attemptedExternal:0,readUnits:0,writeUnits:0,events:[]}
 return stats
}
reset()
globalThis.fetch=(url,opts)=>{
 if(!ip(url?.url??url)){stats.attemptedExternal++;throw Error('Blocked external QA request')}
 return localFetch(url,opts)
}
await startMediaStore(pfx,baseURL,true)
await import('../../services/api/stage-vercel-workers.mjs')
const {createAuthority}=await import('../../services/api/index.ts')
const {serve}=createRequire(new URL('../../services/api/server.ts',import.meta.url))('@hono/node-server')
// Only the isolated QA27 authority has a controllable visit clock.
let simulatedNow
// A per-process fake outbox for a freshly registered local user. Only
// consume once, never persist the code or include it in traces.
const mailbox=new Map()
async function testOtp(){
 const {createAuthOtpHandler}=await import('../../services/api/lib/service.mjs')
 const {createOtpMailer}=await import('../../services/api/lib/mail.mjs')
 const sendMail=createOtpMailer({emulatorMode:true,onEmulatorMail:async({to,code,text})=>{
  assert(to.endsWith('@example.invalid')&&text.includes(code),'isolated mail recipient')
  mailbox.set(to,code)
 }})
 return createAuthOtpHandler({db,auth,sendMail,emulatorMode:true,allowedOrigins:[flags.TRIPMATE_AUTH_ORIGINS]})
}
function takeCode(to){
 const code=mailbox.get(to)
 mailbox.delete(to)
 assert(code,'missing test delivery')
 return code
}
const app=createAuthority(qa27?{visitClock:()=>simulatedNow??Date.now(),
 otp:env.QA27_MAIL==='1'?await testOtp():undefined}:undefined)
function visitTime(iso){
 assert(qa27)
 simulatedNow=iso==null?undefined:Date.parse(iso)
 assert(iso==null||Number.isFinite(simulatedNow))
}
const stream=db.requestStream
db.requestStream=async function(method,duplex,input,...args){
 const current=stats
 const s=await stream.call(this,method,duplex,input,...args)
 const emit=s.emit
 let count=Math.max(1,input?.documents?.length||0),found=0
 current.readUnits+=count
 s.emit=function(event,...values){
  const v=values[0]
  if(event==='data'&&(v?.document||v?.found||v?.missing)&&++found>count){current.readUnits++;count++}
  return emit.call(this,event,...values)
 }
 return s
}
const request=db.request
db.request=async function(method,input,...args){
 const current=stats
 const r=await request.call(this,method,input,...args)
 if(method==='commit')current.writeUnits+=input?.writes?.length||0
 return r
}
const apiServer=serve({hostname:'127.0.0.1',port:8787,fetch:async(req,...args)=>{
 const current=stats,t0=performance.now()
 current.api++
 const res=await app.fetch(req,...args)
 const size=(await res.clone().arrayBuffer()).byteLength
 current.bodyBytes+=size
 const path=new URL(req.url).pathname
 if(/\/(media|previews)(\/|$)/.test(path))current.photoBytes+=size
 current.events.push([req.method,path.split('/')[2],res.status,Math.round(performance.now()-t0)])
 return res
}})
const config={root:'apps/web',mode:'device-review',envDir:false,logLevel:'error',build:{outDir:'../../.local/qa96/dist',emptyOutDir:true}}
const compile=async()=>build(config)
const apiOnly=qa27 && env.QA27_CASES==='ledger'
if(!apiOnly)await compile()
const web=apiOnly?null:await preview({...config,preview:{host:'127.0.0.1',port:4173,strictPort:true,cors:false,https:{pfx,passphrase:'',ALPNProtocols:['http/1.1']},proxy:{
 '^/google[.]firestore[.]v1[.]Firestore/':'http://127.0.0.1:19830',
 '^/v1/':{target:'http://127.0.0.1:8787',headers:{origin:'http://127.0.0.1:4173'}},
 '^/(identitytoolkit|securetoken)[.]googleapis[.]com/v1/':'http://127.0.0.1:19829',
}}})
const browsers=new Map()
const reviewArgs=qa27&&flags.TRIPMATE_OFFLINE==='on'?[
 '--ignore-certificate-errors-spki-list='+createHash('sha256').update(new X509Certificate(Buffer.from(env.TRIPMATE_REVIEW_CERT,'base64')).publicKey.export({type:'spki',format:'der'})).digest('base64'),
 '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'
]:[]
const save=async(name,obj)=>writeFile(root+'/'+name+'.json',JSON.stringify(obj,null,2)+'\n')
const shot=async(p,name)=>p.screenshot({path:root+'/'+name+'.png',animations:'disabled'})
async function open({width=1536,height=699,mobile=false,engine='edge',scheme='dark',tz='Asia/Ho_Chi_Minh',motion='no-preference',clock,offline=false}={}){
 if(!browsers.has(engine))browsers.set(engine,engine==='webkit'?await webkit.launch():engine==='firefox'?await firefox.launch():await chromium.launch({channel:'msedge',args:reviewArgs,headless:suite!=='preview' || env.QA96_PREVIEW_SMOKE==='1'}))
 if(engine==='firefox')assert(!mobile,'Firefox supports desktop viewport emulation only')
 const browser=browsers.get(engine)
 const context=await browser.newContext({baseURL,locale:'vi-VN',timezoneId:tz,colorScheme:scheme,hasTouch:mobile,isMobile:mobile,viewport:{width,height},ignoreHTTPSErrors:true,reducedMotion:motion,serviceWorkers:qa27&&offline?'allow':'block'})
 await context.route('**/*',r=>{
  if(!/^https?:/.test(r.request().url())||ip(r.request().url()))return r.continue()
  stats.attemptedExternal++
  return r.abort()
 })
 const p=await context.newPage()
 if(clock)await p.clock.install({time:new Date(clock)})
 p.setDefaultTimeout(9000)
 p.on('pageerror',e=>stats.events.push(['browser',e.name]))
 return p
}
async function credentials(i){return {email:f.accounts[i],password:f.password}}
async function login(p,account){
 const {email,password}=typeof account==='number'?await credentials(account):account
 await p.goto('/trips',{waitUntil:'domcontentloaded'})
 await p.locator('[name=email]').fill(email)
 await p.locator('[name=password]').fill(password)
 await p.getByRole('button',{name:'Đăng nhập',exact:true}).click()
 await p.waitForURL('**/trips')
}
const probe=await open()
const hash=x=>createHash('sha256').update(x).digest('hex')
await save('environment',{suite,run,head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),node:process.version,edge:probe.context().browser().version(),project:env.GCLOUD_PROJECT,flags:{...flags,VITE_FIREBASE_API_KEY:undefined},seed:hash((await import('node:fs')).readFileSync('scripts/seed-beta2-demo.mjs'))})
await probe.context().close()
try{
 const job=await import(qa27?'../qa27/suite.mjs':'./'+suite+'.mjs')
 await job.default({app,db,auth,f,open,login,credentials,takeCode,shot,save,compile,baseURL,root,run,reset,stats:()=>stats,hash,visitTime})
 console.log('Completed',suite,run)
}catch(e){
 console.error(String(e.stack??e).replaceAll(f.password,'[removed]').slice(0,1400))
 process.exitCode=1
}finally{
 for(const b of browsers.values())await b.close()
 await web?.close()
 apiServer.close()
 await db.terminate()
 process.exit(process.exitCode??0)
}
