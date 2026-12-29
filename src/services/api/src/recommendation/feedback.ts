import {createRoute,type z} from '@hono/zod-openapi';
import type {Firestore,DocumentData,DocumentReference,Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {communityFeedback,communityPreferences,communityUpdate,discoveryTopics} from '@tripmate/api-contract/social';
import {acknowledgement} from '../accounts.ts';
import {enabledAuthor,postVisible} from '../community.ts';
import {digest} from '../digest.ts';
import {dueAt,expiryQueue} from './expiry.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {pageReader,type PageReader} from '../page-reader.ts';
import {tuneTopic,accumulate,activeBuckets,affinity,communityTopics,type InterestAction,type Observation} from './interests.ts';

type Packet=z.infer<typeof communityFeedback>;
type Confirmed={action:'plan'|'save';postId:string;version:number};
const settings=(db:Firestore,uid:string)=>db.doc('beta2Accounts/'+uid+'/settings/community');
const learningEnabled=()=>process.env.TRIPMATE_COMMUNITY_RANKING!=='off';

// Read the exact consent generation together with a bookmark or receipt.
// This adds no extra round trip. A write committed before opt-in cannot be
// credited later, even if its confirmation races a reset on a second device.
export async function readWithConsent(tx:Transaction,ref:DocumentReference,uid:string,relevant:boolean){
  if(!relevant || !learningEnabled())return {row:(await tx.get(ref)).data(),version:undefined};
  const [row,pref]=await tx.getAll(ref,settings(ref.firestore,uid));
  const version=pref.get('enabled')===true?Number(pref.get('version')):undefined;
  return {row:row.data(),version};
}

export function preferences(raw?:DocumentData,now=Date.now()){
  const enabled=raw?.enabled===true;
  const scores=enabled?affinity(raw?.buckets,now):{};
  const tuned=enabled?activeBuckets(raw?.buckets,now).flatMap(row=>Object.entries(row.picks??{}).map(
    ([topic,score])=>({topic,choice:score===1?'more':'less'}))):[];
  return communityPreferences.parse({
    ...(tuned.length && {tuned}),
    version:raw?.version??0,enabled,
    more:discoveryTopics.filter(topic=>(scores[topic]??0)>.12),
    less:discoveryTopics.filter(topic=>(scores[topic]??0)<-.12),
  });
}

export async function exportCommunity(db:Firestore,uid:string){
  const raw=(await settings(db,uid).get()).data();
  if(!raw)return [];
  return [{...preferences(raw),days:raw.enabled?activeBuckets(raw.buckets,Date.now()):[]}];
}

async function requireActive(db:Firestore,tx:Transaction,uid:string){
  const [actor,account]=await tx.getAll(db.doc('members/'+uid),db.doc('beta2Accounts/'+uid));
  if(actor.get('enabled')!==true||actor.get('status')==='disabling'||!account.exists)
    throw new ApiError(403,'role-denied');
}

async function observe(db:Firestore,reader:PageReader,uid:string,postId:string,action:InterestAction):Promise<Observation|null>{
  // A client cannot send arbitrary weights, topics or text. Posts must still
  // be public and visible now, even if a delayed batch came from an old tab.
  const row=(await reader.get(db.doc('beta2Posts/'+postId))).data();
  if(!row || row.visibility!=='public' || row.groupId!==undefined || row.uid===uid ||
      !await postVisible(db,reader,row,uid))return null;
  const [author,hidden]=await Promise.all([
    enabledAuthor(db,row.uid,uid,reader),
    reader.get(db.doc('beta2Accounts/'+uid+'/hiddenPosts/'+postId)),
  ]);
  if(!author || hidden.exists || (action==='place' && !row.placeIds?.length))return null;
  const topics=communityTopics(row.body??'',row.placeIds??[]);
  return topics.length?{action,topics}:null;
}

async function record(db:Firestore,uid:string,packet:Packet|Confirmed){
  if(!learningEnabled())return;
  const ref=settings(db,uid);
  await db.runTransaction(async tx=>{
    const raw=(await tx.get(ref)).data();
    if(raw?.enabled!==true || raw.version!==packet.version)return;
    const now=Date.now();
    const batch='events' in packet;
    const receipts=(Array.isArray(raw.receipts)?raw.receipts:[]).filter(row=>row.at>now-86400000);
    if(batch && receipts.some(row=>row.id===packet.operationId))return;
    await requireActive(db,tx,uid);
    const reader=pageReader(tx);
    const actions=new Map<string,InterestAction>();
    for(const {postId,action} of batch?packet.events:[packet]){
      if(!actions.has(postId) || action==='place' || (action==='read' && actions.get(postId)==='skip'))
        actions.set(postId,action);
    }
    const rows=await Promise.all([...actions].map(([postId,action])=>observe(db,reader,uid,postId,action)));
    const accepted=rows.filter(row=>row!==null);
    if(!accepted.length)return;
    if(batch)receipts.push({id:packet.operationId,at:now});
    const buckets=accumulate(raw.buckets,accepted,now);
    const next=dueAt(buckets)??now+86_400_000;
    if(next!==dueAt(Array.isArray(raw.buckets)?raw.buckets:[]))tx.set(db.collection(expiryQueue).doc(uid),{due:next});
    tx.update(ref,{buckets,receipts:receipts.slice(-24)});
  });
}

// Only invoked by a successful, non-replayed domain write. No private trip,
// stop, amount or note is needed. Feedback cannot undo or fail the user action.
export async function confirmedPostAction(db:Firestore,uid:string,postId:string,action:Confirmed['action'],version:number|undefined){
  if(!version)return;
  await record(db,uid,{postId,action,version}).catch(()=>undefined);
}

export function registerCommunityLearning({app,db,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/account/community',middleware:[member] as const,security:bearer,
    responses:responses(communityPreferences,'My Community topic preferences, separate from Explore'),
  }),async c=>{
    c.header('Cache-Control','private, no-store');
    const row=await settings(db(),c.get('actor').uid).get();
    return c.json(preferences(row.data()),200);
  });
  app.openapi(createRoute({
    method:'put',path:'/v1/account/community',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(communityUpdate)},responses:responses(communityPreferences,'Start, reset or erase Community topic learning'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid;
    const ref=settings(store,uid),input=c.req.valid('json');
    const updated=await store.runTransaction(async tx=>{
      await requireActive(store,tx,uid);
      const raw=(await tx.get(ref)).data();
      if(raw?.operationId===input.operationId){
        if(raw.digest!==digest(input))throw new ApiError(409,'changed-intent');
        return preferences(raw);
      }
      if(input.version!==(raw?.version??0))throw new ApiError(409,'conflict');
      if(input.tune){
        if(!input.enabled || !raw?.enabled || !learningEnabled())throw new ApiError(409,'conflict');
        const now=Date.now();
        const buckets=tuneTopic(raw.buckets,now,input.tune.topic,input.tune.choice);
        const next={version:input.version+1,enabled:true,operationId:input.operationId,digest:digest(input),buckets};
        const due=dueAt(buckets),queue=store.collection(expiryQueue).doc(uid);
        if(due)tx.set(queue,{due});else tx.delete(queue);
        tx.set(ref,next);
        return preferences(next,now);
      }
      // Replace, never merge. Turning this off or resetting deletes every
      // learned bucket and retry marker atomically, even under a disable flag.
      const next={...input,version:input.version+1,digest:digest(input)};
      tx.set(ref,next);
      if(raw?.enabled)tx.delete(store.collection(expiryQueue).doc(uid));
      return preferences(next);
    });
    return c.json(updated,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/community/feedback',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(communityFeedback)},responses:responses(acknowledgement,'Private, optional Community topic feedback'),
  }),async c=>{
    await record(db(),c.get('actor').uid,c.req.valid('json'));
    return c.json({ok:true as const},200);
  });
}
