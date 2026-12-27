// Owner-operated TripMate editorial accounts. No identity is taken from a real
// person. No simulated visits, ratings, engagement, messages or backdating.
// This operator uses the supported application endpoints for all TripMate data.
// It never edits an existing consumer identity or persists a password/token.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {onboarding,profileDisplayWrite,postBody} from '@tripmate/api-contract/social';
import {guidePublish,mutation} from '@tripmate/api-contract/journey';

const [action='check',amount='20']=process.argv.slice(2),limit=Number(amount);
assert(['check','publish','audit','preflight'].includes(action));
assert(Number.isInteger(limit)&&limit>0&&limit<=20);
const project='tripmate-518b6',api='https://api.heytripmate.me',origin='https://heytripmate.me';
const dir='.local/stories-v1/',hash=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(await readFile(dir+'publish.json','utf8'));
assert(manifest.length===20 && new Set(manifest.map(a=>a.handle)).size===20);
const images=new Set(),texts=new Set();
const payload=(a,p,operationId,mediaId)=>({operationId,kind:'photo',visibility:'public',placeIds:p.placeIds,body:p.body,
  location:p.location,mediaIds:[mediaId],photoDescriptions:[p.description],guideId:null,distribute:false});
const profile=({handle,displayName,bio,tastes})=>({handle,displayName,bio,tastes});
const step=(s)=>({title:s.title,date:null,dayIndex:1,time:s.time,placeId:s.placeId,sharedNote:'',visit:{minutes:s.duration}});
const bytes=async path=>{assert(/^\.local\/stories-v1\/(img|avatars)\/[\w-]+\.webp$/.test(path));return readFile(path)};
const portrait=async a=>(await bytes(a.avatar)).toString('base64');
const dummy='a'.repeat(20);
for(const a of manifest){
  assert(a.handle.startsWith('tm_') && a.displayName.endsWith(' · TripMate') && /nhân vật/i.test(a.bio));
  onboarding.parse(profile(a));
  profileDisplayWrite.parse({version:0,defaultView:'photos',avatar:await portrait(a),grid:[]});
  assert(a.posts.length>=5 && a.trip.stops.length>=3);
  for(const p of a.posts){
    assert(p.body.includes('https://commons.wikimedia.org/wiki/File:') && p.body.includes('creativecommons.org/') && p.description.length>8 && p.body.length>20);
    postBody.parse(payload(a,p,dummy,'a'.repeat(32)));
    const blob=await bytes(p.file),meta=await sharp(blob).metadata();
    assert(meta.format==='webp' && meta.width<=1600 && meta.height<=1600 && blob.length<=1048576);
    assert(!images.has(hash(blob))&&!texts.has(p.body));images.add(hash(blob));texts.add(p.body);
  }
  for(const s of a.trip.stops)mutation.parse({action:'save-stop',operationId:dummy,baseRevision:1,stopId:dummy,privateNote:'',fields:step(s)});
  guidePublish.parse({operationId:dummy,baseRevision:1,includeSchedule:true,visibility:'public',summary:a.trip.intro,tips:a.trip.tip});
}
console.log('Validated profiles, unique images, captions:',manifest.length,images.size,texts.size);
if(action==='check')process.exit(0);
assert(!process.env.FIRESTORE_EMULATOR_HOST&&!process.env.FIREBASE_AUTH_EMULATOR_HOST);
const load=async path=>JSON.parse(await readFile(path,'utf8'));
const sdk=(await load('.local/launch/prod-sdk.json')).result.sdkConfig;
assert(sdk.projectId===project);
const require=createRequire(new URL('../firebase/package.json',import.meta.url));
const prefix='firebase-tools/lib/',cli=require(prefix+'auth.js');
await require(prefix+'requireAuth.js').requireAuth({...cli.getGlobalDefaultAccount(),project});
const {Client}=require(prefix+'apiv2.js');
const admin=new Client({urlPrefix:'https://identitytoolkit.googleapis.com'});
async function auth(path,body){
  try{return (await admin.request({method:'POST',path:'/v1/projects/'+project+'/accounts'+path,body,skipLog:{resBody:true,body:true,queryParams:true}})).body}
  catch(e){throw Error('Auth '+e.status+' '+String(e.context?.body?.error?.message||'error').split(' ')[0].slice(0,60))}
}
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function send(actor,path,body,method=body?'POST':'GET'){
  assert(path.startsWith('/v1/'));
  for(let i=0;i<4;i++){
    let r;
    try{r=await fetch(api+path,{method,headers:{origin,'Content-Type':'application/json',...(actor&&{authorization:'Bearer '+actor})},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(40000)})}
    catch{if(i===3)throw Error('Network '+path);await wait(1400*(i+1));continue}
    const json=await r.json().catch(()=>({}));
    if(r.ok)return json;
    if(i<3 && r.status>=500){await wait(1300*(i+1));continue}
    throw Error(method+' '+path+' '+r.status+' '+(json.code||json.error?.code||''));
  }
}
const selected=manifest.slice(0,limit);
const stateFile=a=>dir+'release-'+a.handle+'.json';
const journal=async (a,info)=>{const path=stateFile(a);await writeFile(path+'.tmp',JSON.stringify(info,null,2));await rename(path+'.tmp',path)};
async function prior(a){try{return await load(stateFile(a))}catch(e){if(e.code==='ENOENT')return null;throw e}}
const root='tm-ed-v1-';
const code=(a,name)=>hash(root+a.handle+':'+name).slice(0,20);
async function setup(a){
  const initials=await prior(a);
  if(initials)assert.equal(initials.fingerprint,hash(JSON.stringify(a)),'Manifest changed for '+a.handle);
  const localId=root+code(a,'account');
  const existing=(await auth(':lookup',{localId:[localId]})).users?.[0];
  if(existing)assert(initials && !existing.disabled && existing.email===initials.email && existing.localId===initials.uid);
  if(!initials || !initials.profile){
    const r=await fetch(api+'/v1/profiles/'+a.handle,{headers:{origin},redirect:'error'});
    if(r.status===200){assert(existing);assert.equal((await r.json()).bio,a.bio)}
    else assert.equal(r.status,404,a.handle+' check '+r.status);
  }
  if(action==='preflight')return;
  const info=initials??{fingerprint:hash(JSON.stringify(a)),uid:localId,email:a.handle+'-'+randomBytes(9).toString('hex')+'@editorial.tripmate.invalid',posts:[],tickets:{}};
  await journal(a,info);
  const password=randomBytes(32).toString('base64url')+'!Aa6';
  if(!existing){
    assert(!info.profile);
    const created=await auth('',{email:info.email,password,displayName:a.displayName,emailVerified:true,localId});
    assert.equal(created.localId,localId);
  }else{
    // Only resume previously created publisher accounts bound to the local
    // journal, never a customer or a claim based just on a matching handle.
    assert.equal(existing.displayName,a.displayName);
    if(info.done)return {a,info};
    await auth(':update',{localId,password});
  }
  const login=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+sdk.apiKey,{
    method:'POST',headers:{'content-type':'application/json',referer:origin+'/'},redirect:'error',
    body:JSON.stringify({email:info.email,password,returnSecureToken:true})});
  const data=await login.json();
  if(!login.ok)throw Error('Sign-in '+login.status+' '+String(data.error?.message).slice(0,40));
  assert(data.localId===localId && data.idToken);
  const call=(...args)=>send(data.idToken,...args);
  if(!info.profile){
    await call('/v1/account/onboarding',profile(a));
    info.profile=true;await journal(a,info);
  }
  if(!info.avatar){
    await call('/v1/account/display',{version:0,defaultView:'photos',grid:[],avatar:await portrait(a)},'PUT');
    info.avatar=true;await journal(a,info);
  }
  console.log('Profile',a.handle);
  return {call,a,info};
}
async function travel({a,info,call}){
  if(info.featured)return;
  const t=a.trip;
  if(!info.trip){
    const trip=await call('/v1/trips',{operationId:code(a,'trip'),title:t.title,destination:t.destination,timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[]});
    info.trip=trip.id;await journal(a,info);
  }
  const path='/v1/trips/'+info.trip;
  const plan=await call(path);
  assert(plan.role==='OWNER' && plan.trip.title===t.title);
  let revision=plan.trip.revision;
  for(const [index,s] of t.stops.entries()){
    const stopId=code(a,'stop'+index);
    if(plan.activities.some(v=>v.id===stopId))continue;
    const result=await call(path+'/apply',{operationId:code(a,'apply'+index),action:'save-stop',stopId,privateNote:'',baseRevision:revision,fields:step(s)});
    revision=result.revision??(await call(path)).trip.revision;
  }
  if(!info.guide){
    const guide=await call(path+'/share/guide',{operationId:code(a,'guide'),baseRevision:revision,visibility:'public',includeSchedule:true,summary:t.intro,tips:t.tip});
    assert(guide.id);info.guide=guide.id;await journal(a,info);
  }
  await call('/v1/account/featured-guide',{guideId:info.guide},'PUT');
  info.featured=true;await journal(a,info);console.log('Guide',a.handle);
}
async function publish({a,info,call},n){
  if(!a.posts[n] || info.posts[n])return;
  const p=a.posts[n],blob=await bytes(p.file),operationId=code(a,'post'+n);
  if(!info.tickets[n]){
    const ticket=await call('/v1/media/upload-intent',{scope:'post',targetId:operationId,index:0,mime:'image/webp',sha256:hash(blob),bytes:blob.length});
    if(ticket.uploadUrl){
      const u=new URL(ticket.uploadUrl);
      assert(u.protocol==='https:' && u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/upload/sign/') && u.pathname.endsWith('/'+ticket.id+'.webp'));
      const result=await fetch(u,{method:'PUT',headers:{origin,'content-type':'image/webp'},body:blob,redirect:'error',signal:AbortSignal.timeout(40000)});
      if(!result.ok)throw Error('Signed upload '+result.status);
    }
    info.tickets[n]=ticket.id;await journal(a,info);
  }
  const result=await call('/v1/community',payload(a,p,operationId,info.tickets[n]));
  assert(result.id);info.posts[n]=result.id;await journal(a,info);
  console.log('Post',a.handle,n+1);
}
async function arrange({a,info,call}){
  if(info.done)return;
  const path='/v1/profiles/'+a.handle+'/display';
  const display=await call(path);
  assert(display.avatar && info.posts.length===a.posts.length);
  if(!display.grid.length)await call('/v1/account/display',{version:display.version,grid:info.posts,defaultView:'photos'},'PUT');
  else assert.deepEqual(display.grid,info.posts);
  info.done=true;await journal(a,info);
}
async function audit(a){
  const info=await prior(a);
  assert(info.done && info.featured);
  const path='/v1/profiles/'+a.handle;
  const profile=await send(null,path),display=await send(null,path+'/display'),featured=await send(null,path+'/featured-guide');
  assert(profile.handle===a.handle && profile.bio===a.bio && display.avatar && display.defaultView==='photos');
  assert.deepEqual(display.grid,info.posts);
  assert(featured.guide?.id===info.guide);
  const {items}=await send(null,'/v1/community?handle='+a.handle);
  for(const [i,id] of info.posts.entries()){
    const row=items.find(p=>p.id===id);
    assert(row?.body===a.posts[i].body && row.author.handle===a.handle && row.mediaIds[0]===info.tickets[i]);
  }
  console.log('Verified',a.handle,info.posts.length,featured.guide.title);
}
async function pool(list,fn){
  const queue=[...list];
  let failure;
  await Promise.all(Array.from({length:3},async()=>{while(queue.length&&!failure){
    const next=queue.shift();try{await fn(next)}catch(error){failure=error}
  }}));
  if(failure)throw failure;
}
if(action==='audit')await pool(selected,audit);
else{
  const actors=[];
  await pool(selected,async a=>{const actor=await setup(a);if(actor)actors.push(actor)});
  if(action==='publish'){
    actors.sort((a,b)=>a.a.handle.localeCompare(b.a.handle));
    await pool(actors,travel);
    for(let n=0;n<Math.max(...selected.map(a=>a.posts.length));n++)await pool(actors,x=>publish(x,n));
    await pool(actors,arrange);
  }
}
console.log(action,'complete',limit);
