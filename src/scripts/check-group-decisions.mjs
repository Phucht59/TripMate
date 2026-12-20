import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fork} from 'node:child_process';
import assert from 'node:assert/strict';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
import {createAuthority} from '../services/api/index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
const admin=getFirebaseAdmin(),api=createAuthority({publicBrowsing:true});
const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
const extended=process.argv.includes('--journey');
let requests=0,bytes=0,streams=0,references=0;
const stream=admin.db.requestStream.bind(admin.db);
admin.db.requestStream=(method,bidi,input,...args)=>{
 streams++;
 references+=input.documents?.length??0;
 return stream(method,bidi,input,...args);
};
async function request(token,path,body,method=body?'POST':'GET'){
 const startStreams=streams,startRefs=references;
 const response=await api.request('/v1/'+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body&&JSON.stringify(body)});
 if(response.headers.get('content-type')==='image/webp'){
   const value=Buffer.from(await response.arrayBuffer());
   return {status:response.status,value,size:0};
 }
 const text=await response.text();
 return {status:response.status,value:JSON.parse(text),size:Buffer.byteLength(text),streams:streams-startStreams,refs:references-startRefs};
}
if(process.argv.includes('--peer')){
 process.on('message',async args=>process.send(await request(...args)));
 process.on('disconnect',()=>process.exit());
 process.send('ready');
 await new Promise(()=>{});
}
const peer=extended && fork(new URL(import.meta.url),['--peer'],{silent:true});
if(peer) await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{peer.kill();reject(Error('peer startup timeout'))},30000);
 peer.once('message',()=>{clearTimeout(timer);resolve()});
});
async function call(token,path,body,status=200,method,remote=false) {
 const result=remote ? await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('peer timeout')),30000);
   peer.once('message',value=>{clearTimeout(timer);resolve(value)});
   peer.send([token,path,body,method]);
 }) : await request(token,path,body,method);
 if(remote){streams+=result.streams;references+=result.refs}
 requests++;bytes+=result.size;
 if(status===null)return result;
 assert.equal(result.status,status,path.split('/')[0]+' '+(body?.action??method)+' '+result.status);
 return result.value;
}
async function actor(handle,displayName){
 const email=handle+'-'+key()+'@example.test',password=key();
 const user=await admin.auth.createUser({email,password,emailVerified:true});
 await admin.db.doc('members/'+user.uid).set({enabled:true,status:'active'});
 const auth=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const {idToken}=await auth.json();assert(idToken);
 await call(idToken,'account/onboarding',{handle,displayName,tastes:[]});
 return {uid:user.uid,handle,call:(...args)=>call(idToken,...args)};
}

try {
const party=await Promise.all(Array.from({length:10},(_,i)=>actor('guest-'+i,'Khách '+i)));
const [owner,editor,friend]=party;
const viewer=party.at(-1);
const trip='trips/'+(await owner.call('trips',{operationId:key(),title:'Hội An cuối năm',destination:'Hội An',
  timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-29',endDate:'2027-01-02',savedPlaceIds:[]})).id;
for(const person of party.slice(1)){
 const role=person===editor?'EDITOR':person===viewer?'VIEWER':'COMPANION';
 const invite=await owner.call(trip+'/invites',{operationId:key(),handle:person.handle,role});
 await person.call('invites/'+invite.id+'/accept',{});
}
const baseRevision=(await owner.call(trip)).trip.revision;
const apply=trip+'/apply',ideas=trip+'/suggestions';
let location='Bến thuyền cuối phố',photo,fixtureImage,initialNotice;
const notices=async member=>(await member.call('notifications')).items.filter(item=>item.type==='schedule');
if(extended){
 const image=fixtureImage=await readFile('apps/web/public/assets/catalog/hoi-an-thumb.webp');
 process.env.TRIPMATE_MEDIA_SUPABASE_URL='https://storage.example.test';
 process.env.TRIPMATE_MEDIA_SUPABASE_KEY='sb_secret_test_only';
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async(input,init)=>{
   if(new URL(String(input)).hostname!=='storage.example.test')return originalFetch(input,init);
   if(init?.method==='POST')return Response.json({url:'/object/upload/sign/test?token=synthetic'});
   return new Response(image,{headers:{'content-type':'image/webp','content-length':String(image.length)}});
 };
 const operationId=key(),mediaIds=[];
 for(let index=0;index<5;index++){
   const ticket=await owner.call('media/upload-intent',{index,scope:'post',targetId:operationId,mime:'image/webp',
     bytes:image.length,sha256:createHash('sha256').update(image).digest('hex')});
   mediaIds.push(ticket.id);
 }
 const input={operationId,kind:'photo',visibility:'public',location,body:'Hẹn ở đây',placeIds:[],mediaIds,guideId:null};
 const article=await owner.call('community',input);
 assert.equal((await owner.call('community',input)).id,article.id);
 const post='posts/'+article.id;
 const third=await friend.call(post);
 assert.equal(third.mediaIds[2],mediaIds[2]);

 location=third.location;
 assert.equal(location,'Bến thuyền cuối phố');
 await friend.call(post+'/comments',{operationId:key(),body:'Hẹn nhé',placeNames:[location],placeIds:[]});
 const comment=(await owner.call(post+'/comments')).items[0];
 location=comment.placeNames[0];
 photo={postId:article.id,mediaId:third.mediaIds[2],commentId:comment.id};
 const invalid={action:'suggest',baseRevision,location,photo};
 await friend.call(apply,{...invalid,operationId:key(),photo:{...photo,mediaId:'wrong'}},404);
 await friend.call(apply,{...invalid,operationId:key(),location:'Unrelated'},404);
 await admin.db.doc('beta2Posts/'+article.id).update({visibility:'followers'});
 await owner.call(apply,{...invalid,operationId:key()},404);
 await admin.db.doc('beta2Posts/'+article.id).update({visibility:'public'});
}
const proposal={action:'suggest',operationId:key(),baseRevision,location,photo};
const proposed=await friend.call(apply,proposal);
if(extended)assert.deepEqual(await friend.call(apply,proposal),proposed);
await editor.call(apply,{...proposal,photo:undefined,operationId:key(),location:' BẾN THUYỀN  cuối phố '},409);
const suggestionId=(await owner.call(ideas)).items[0].id;
const thumbnail=ideas+'/'+suggestionId+'/photo';
if(extended){
 const pending=(await editor.call(ideas)).items[0];
 assert.equal(pending.hasPhoto,true);
 assert(!JSON.stringify(pending).includes(photo.postId));
 assert.deepEqual(await editor.call(thumbnail),fixtureImage);
 await viewer.call(thumbnail,undefined,404);
 const block=admin.db.doc('beta2Accounts/'+editor.uid+'/blocks/'+friend.uid);
 await block.set({enabled:true});
 await editor.call(thumbnail,undefined,404);
 await block.delete();
}
const vote={action:'vote',baseRevision,suggestionId,support:true};
await viewer.call(apply,{...vote,operationId:key()},403);
const voters=party.slice(0,-1);
const ballots=voters.map(()=>({...vote,operationId:key()}));
const start=Date.now();
const results=await Promise.all(voters.map((person,i)=>person.call(apply,ballots[i])));
console.log('nine concurrent voters ms',Date.now()-start);
assert.deepEqual(await friend.call(apply,ballots[2]),results[2]);
assert.equal((await owner.call(ideas)).items[0].votes,9);
// Replay the original successful and denied ballots between two waves.
// A rejection must not strand the next actor or apply another voter's result.
for(const support of [false,true]){
 const started=Date.now();
 const attempts=voters.map(person=>person.call(apply,{...vote,support,operationId:key()}));
 attempts.splice(3,0,viewer.call(apply,{...vote,operationId:key()},403));
 await Promise.all(attempts);
 console.log('concurrent votes with denied viewer',support,Date.now()-started);
 assert.deepEqual(await friend.call(apply,ballots[2]),results[2]);
 const row=(await owner.call(ideas)).items[0];
 assert.equal(row.votes,support?9:0);
 assert.equal(row.supported,support);
}
await friend.call(apply,{...vote,support:false,operationId:key()});
assert.equal((await friend.call(ideas)).items[0].supported,false);
assert.equal((await editor.call(ideas)).items[0].votes,8);
const accept={action:'accept-suggestion',baseRevision,suggestionId,day:4,time:'18:30',operationId:key()};
await friend.call(apply,accept,403);
async function race(path,first,second){
 const results=await Promise.all([owner.call(path,first,null),editor.call(path,second,null,'POST',true)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
 const i=results.findIndex(x=>x.status===200);
 const receipt=results[i].value;
 assert.deepEqual(await [owner,editor][i].call(path,[first,second][i]),receipt);
 return receipt;
}
const scheduled=extended ? await race(apply,{...accept,operationId:key()},accept) : await editor.call(apply,accept);
if(!extended)assert.deepEqual(await editor.call(apply,accept),scheduled);
await owner.call(apply,{...accept,operationId:key()},409);
const stop=(await friend.call(ideas)).items[0].stop;
assert.equal(stop.date,'2027-01-01');
const edit={action:'save-stop',operationId:key(),baseRevision:scheduled.revision,stopId:stop.id,
 fields:{title:proposal.location,location:proposal.location,placeId:null,date:'2027-01-02',dayIndex:5,time:'07:45',sharedNote:'Cổng chính'},
 privateNote:'private-fixture'};
const changed=await editor.call(apply,edit);
const after=(await friend.call(ideas)).items[0];
assert.equal(after.stop.date,edit.fields.date);
assert.equal(after.stop.time,'07:45');
assert.equal(after.votes,8);
assert(!JSON.stringify(after).includes(edit.privateNote));
assert.deepEqual((await owner.call(trip+'/private')).stopNotes,{});
assert.equal((await editor.call(trip+'/private')).stopNotes[stop.id],edit.privateNote);
if(extended){
 const updated=(await owner.call(trip)).activities;
 assert.equal(updated.length,1);
 assert.equal(updated[0].photoSuggestionId,suggestionId);
 assert.equal((await viewer.call(trip)).activities[0].photoSuggestionId,undefined);
 assert.deepEqual(await friend.call(thumbnail),fixtureImage);
 [initialNotice]=await notices(friend);
 assert.equal(initialNotice.href,'/'+trip+'/planner?stop='+stop.id);
 assert(initialNotice.label.includes('07:45'));
 assert.equal((await notices(viewer)).length,0);
 assert.equal((await notices(editor)).length,0);
 assert.equal(updated[0].previousSlot.time,'18:30');
 assert.equal(updated[0].previousSlot.source,'EDITOR');
 assert.equal((await viewer.call(trip)).activities[0].previousSlot,undefined);
 await owner.call(apply,{...edit,operationId:key()},409);
 const base=async()=>({operationId:key(),baseRevision:(await owner.call(trip)).trip.revision});
 await owner.call(apply,{action:'check-in',stopId:stop.id,confirmedEarly:true,...await base()});
 const expenses=trip+'/expenses';
 for(const [currency,originalAmount] of [['VND',10001],['USD',12.35]]){
   const payload={...await base(),originalAmount,currency,category:'Khác',note:'fixture-bill',visibility:'shared',splitWith:[owner.uid,editor.uid,friend.uid]};
   const receipt=await owner.call(expenses,payload);
   assert.deepEqual(await owner.call(expenses,payload),receipt);
   await owner.call(expenses,{...payload,originalAmount:1},409);
 }
 const transfer=(await owner.call(expenses+'/overview')).split[0];
 assert(transfer);
 await race(trip+'/settlements',{...transfer,operationId:key()},{...transfer,operationId:key()});
 const ledger=(await admin.db.doc('beta2Trips/'+trip.split('/')[1]+'/financial/current').get()).data();
 assert.deepEqual(ledger.actual,{VND:10001,USD:1235});
 for(const table of Object.values(ledger.balances)) assert.equal(Object.values(table).reduce((a,b)=>a+b,0),0);
 const publish={...await base(),summary:'Hành trình năm ngày',tips:'Đi sớm',visibility:'public',includeSchedule:true};
 await friend.call(trip+'/share/guide',publish,404);
 const guide=await owner.call(trip+'/share/guide',publish);
 const outside=await actor('visiting-qa','Khách mới');
 const detail=await outside.call('guides/'+guide.id);
 assert.equal(detail.itinerary.length,5);
 assert.equal(detail.author.handle,owner.handle);
 assert.equal(detail.version,1);
 assert.equal(detail.itinerary[4].stops[0].time,'07:45');
 for(const secret of [owner.uid,friend.uid,edit.privateNote,edit.fields.sharedNote,'fixture-bill'])assert(!JSON.stringify(detail).includes(secret));
 const saved='saved/guide/'+guide.id;
 await outside.call(saved,{enabled:true},200,'PUT');
 const copy={operationId:key(),guideId:guide.id,version:1,startDate:'2027-02-01'};
 const duplicate=await outside.call('trips/copy',copy);
 assert.deepEqual(await outside.call('trips/copy',copy),duplicate);
 await outside.call(saved,{enabled:false},200,'PUT');
 await owner.call('guides/'+guide.id,undefined,200,'DELETE');
 await outside.call('guides/'+guide.id,undefined,404);
 const cloned=await outside.call('trips/'+duplicate.id);
 assert.equal(cloned.trip.source.author,owner.handle);
 assert.equal(cloned.trip.source.version,1);
 assert.equal(cloned.trip.endDate,'2027-02-05');
 assert.equal(cloned.activities[0].date,'2027-02-05');
 assert.equal(cloned.activities[0].time,'07:45');
 assert.equal(cloned.activities[0].title,location);
 assert.equal(cloned.activities[0].previousSlot,undefined);
 assert.equal(cloned.activities[0].photoSuggestionId,undefined);
 assert(!JSON.stringify(detail).includes(photo.mediaId));
 await outside.call(thumbnail,undefined,404);
 const latest=await base();
 await race(apply,{...edit,...latest,fields:{...edit.fields,time:'08:20'}},
   {...edit,...latest,operationId:key(),fields:{...edit.fields,time:'08:40'}});
 const effective=(await friend.call(trip)).activities[0];
 const [replacement]=await notices(friend);
 assert.equal(replacement.id,initialNotice.id);
 assert.notEqual(replacement.version,initialNotice.version);
 assert(replacement.label.includes(effective.time));
 await friend.call('notifications/'+initialNotice.id+'/read?version='+initialNotice.version,undefined,409,'PUT');
 await admin.db.doc('beta2Posts/'+photo.postId).update({withdrawn:true});
 await friend.call(thumbnail,undefined,404);
 assert.equal(effective.previousSlot.time,'07:45');
 assert(['08:20','08:40'].includes(effective.time));

}
await owner.call(apply,{action:'remove-stop',stopId:stop.id,operationId:key(),baseRevision:(await owner.call(trip)).trip.revision});
assert.equal((await friend.call(ideas)).items[0].stop,undefined);
if(extended){
 const [removed]=await notices(friend);
 assert.equal(removed.href,null);
 assert.match(removed.label,/không còn trong lịch trình/);
}
await owner.call(trip+'/members/'+friend.uid,{role:null},200,'PUT');
await friend.call(ideas,undefined,404);
if(extended){
 const [lost]=await notices(friend);
 assert.equal(lost.href,null);
 assert(!lost.label.includes(location));
 await friend.call(thumbnail,undefined,404);
}
await friend.call(apply,ballots[2],404);
if(extended)console.log('v5 two processes',{requests,bytes,streams,references});
console.log('PASS 10 actors, five days, 9 ballots, viewer denial, edit after schedule, private note, removal and revoked replay');

} finally {if(peer)peer.kill()}
