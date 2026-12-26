import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer} from '@tripmate/api-contract';
import {caseId,placeDesk,placeChange,placeImpact,placeFilters,placeCaseInput,placeStatus,
  type PlaceChange,type StaffIdentity} from '@tripmate/api-contract/admin';
import {catalog} from '../catalog.ts';
import {ApiError,jsonBody,responses,type ApiScope} from '../http.ts';
import {digest} from '../digest.ts';
import {audit,requireStaff,staffOnly,staffRecord} from './access.ts';
import {inScope,eligible,transitions,type WorkItem} from './policy.ts';
import {statusOf,canonicalId,placeRegion,readAtlas,revisedPlace,atlasRef,historyRef} from './atlas.ts';

const unavailable=()=>new ApiError(404,'place-unavailable');
const params=z.object({id:caseId});
function maySee(staff:StaffIdentity,id:string){
  return catalog.has(id) && inScope(staff,{kind:'pin',region:placeRegion(id)});
}
function requirePlace(item:WorkItem){
  if(item.kind!=='pin' || !item.target || !catalog.has(item.target) || placeRegion(item.target)!==item.region)throw unavailable();
  return item.target;
}
async function forStaff(store:Firestore,tx:Transaction,staff:StaffIdentity,id:string){
  const item=(await tx.get(store.doc('adminCases/'+id))).data() as WorkItem|undefined;
  if(!item || !inScope(staff,item))throw unavailable();
  const key=requirePlace(item);
  const can=transitions(staff,item);
  if(!(eligible(staff,item) || can.apply || can.approve || can.verify || can.close ||
    (staff.roles.includes('review') && item.decisionBy===staff.id) || staff.roles.includes('operations')))throw unavailable();
  return {item,key,can};
}

async function preview(db:Firestore,tx:Transaction,item:WorkItem,change:PlaceChange){
  const id=requirePlace(item);
  const atlas=await readAtlas(db,tx);
  const before=statusOf(atlas,id);
  const previous=atlas.get(id)??{revision:0,facts:{}};
  const next=await revisedPlace(db,tx,atlas,id,change);
  const affected=[id,...[...atlas.keys()].filter(key=>key!==id && canonicalId(atlas,key)===id)].sort();
  if(affected.length>30)throw new ApiError(422,'too-many-linked-places');
  atlas.set(id,next);
  const after=statusOf(atlas,id);
  const [plans,saves]=await Promise.all([
    tx.get(db.collectionGroup('plans').where('placeIds','array-contains-any',affected).count()),
    tx.get(db.collectionGroup('saved').where('kind','==','place').where('id','in',affected).count()),
  ]);
  const impact=placeImpact.parse({before,after,change,affected,plans:plans.data().count,saves:saves.data().count,issue:item.issue});
  return {impact,previous,next,atlas};
}
export async function proposePlace(db:Firestore,tx:Transaction,item:WorkItem,change:PlaceChange){
  const {impact}=await preview(db,tx,item,change);
  tx.set(db.doc('adminPlaceChanges/'+item.id),impact);
}
export async function applyPlace(db:Firestore,tx:Transaction,item:WorkItem){
  const id=requirePlace(item);
  if(!item.proposer || !eligible(await staffRecord(db,tx,item.proposer),item))throw new ApiError(403,'proposer-inactive');
  const decision=placeImpact.parse((await tx.get(db.doc('adminPlaceChanges/'+item.id))).data());
  const {impact,previous,next,atlas}=await preview(db,tx,item,decision.change);
  if(digest(decision)!==digest(impact))throw new ApiError(409,'place-impact-changed');
  const entries=Object.fromEntries(atlas);
  if(Buffer.byteLength(JSON.stringify(entries))>700000)throw new ApiError(422,'atlas-capacity');
  tx.set(atlasRef(db),{entries});
  tx.create(historyRef(db,id,next.revision),{at:Date.now(),caseId:item.id,before:previous,after:next,change:decision.change});
}

export function registerAdminPlaces({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/places',middleware,security:bearer,
    request:{query:placeFilters},responses:responses(placeDesk,'Scoped place directory')}),async c=>{
    const store=db(),query=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!staff.roles.some(r=>r==='places'||r==='operations'||r==='review'))throw unavailable();
      const atlas=await readAtlas(store,tx);
      const rows=[];
      const search=query.search?.toLocaleLowerCase('vi');
      for(const id of [...catalog.keys()].sort()){
        if((query.after && id<=query.after) || !maySee(staff,id))continue;
        const row=statusOf(atlas,id);
        if(search && !(id+' '+row.name+' '+row.destination).toLocaleLowerCase('vi').includes(search))continue;
        if(query.issue && !row.issues.includes(query.issue))continue;
        rows.push(row);
        if(rows.length===21)break;
      }
      return {items:rows.slice(0,20),next:rows.length>20?rows[19].id:null};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/places/issues',middleware,security:bearer,
    request:{body:jsonBody(placeCaseInput)},responses:responses(z.object({id:caseId}),'Open a verification case without publishing')}),async c=>{
    const store=db(),input=c.req.valid('json');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!staff.roles.includes('places') || !maySee(staff,input.id))throw unavailable();
      const key=digest([staff.id,input.operationId]);
      const receipt=store.doc('adminReceipts/'+key);
      const previous=(await tx.get(receipt)).data();
      if(previous){
        if(previous.digest!==digest(input))throw new ApiError(409,'changed-intent');
        return {id:caseId.parse(previous.result.id)};
      }
      const now=Date.now(),id='DD-'+key.slice(0,16).toUpperCase();
      const item:WorkItem={id,kind:'pin',region:placeRegion(input.id),target:input.id,issue:input.issue,openedBy:staff.id,
        assignee:staff.id,priority:'P2',closed:false,version:1,evidence:[],title:'Kiểm tra · '+catalog.get(input.id)!.name,
        updatedAt:now,dueAt:now+3*86400000,state:'investigating'};
      const ref=store.doc('adminCases/'+id);
      tx.create(ref,item);
      tx.create(ref.collection('history').doc('1'),{at:now,action:'investigate',version:1});
      tx.create(receipt,{digest:digest(input),at:now,result:{id}});
      audit(c,store,tx,staff,{action:'mark-place',target:id,reason:input.reason,outcome:'allowed',version:1});
      return {id};
    });
    return c.json(result,200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/admin/places/cases/{id}',middleware,security:bearer,
    request:{params},responses:responses(z.object({place:placeStatus,impact:placeImpact.optional()}),'Place facts and proposal')}),async c=>{
    const store=db(),{id}=c.req.valid('param');
    return c.json(await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      const {key}=await forStaff(store,tx,staff,id);
      const proposal=await tx.get(store.doc('adminPlaceChanges/'+id));
      const place=statusOf(await readAtlas(store,tx),key);
      return {place,...(proposal.exists && {impact:placeImpact.parse(proposal.data())})};
    },{readOnly:true}),200);
  });
  app.openapi(createRoute({method:'post',path:'/v1/admin/places/cases/{id}/preview',middleware,security:bearer,
    request:{params,body:jsonBody(placeChange)},responses:responses(placeImpact,'Reversible proposal and aggregate counts')}),async c=>{
    const store=db(),{id}=c.req.valid('param'),input=c.req.valid('json');
    return c.json(await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      const {item,can}=await forStaff(store,tx,staff,id);
      if(!can.propose)throw unavailable();
      return (await preview(store,tx,item,input)).impact;
    },{readOnly:true}),200);
  });
}
