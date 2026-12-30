import {createRoute} from '@hono/zod-openapi';
import {bearer,pageQuery} from '@tripmate/api-contract';
import {ideaSourceQuery,ideaSource,tripParams,ideaAction,ideaEntry,ideaParams} from '@tripmate/api-contract/journey';
import {pageOf} from '@tripmate/api-contract/social';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {catalog} from './catalog.ts';
import {enabledAuthors,readAttachedPost,readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader} from './page-reader.ts';
import {listReader} from './list-reader.ts';
import {checkPhoto,checkPlaceOrigin} from './proposal-photo.ts';
import {resolveTripAccess,tripPermissions,teamIdeas} from './trip-access.ts';
import {checkReceipt,receiptRef} from './trips.ts';

export function entryKey(now:number,key:string){
  return String(9999999999999-now).padStart(13,'0')+'_'+key;
}

export function registerDiscussion({db,member,app}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/idea-source',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:ideaSourceQuery},responses:responses(ideaSource,'Preview tags on an accessible TripMate link'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const {tripId}=c.req.valid('param');
    const {kind,id}=c.req.valid('query');
    const uid=c.get('actor').uid;
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if(!access||!tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const post=kind==='post'?await readAttachedPost(store,id,uid,reader,'reference'):null;
      if(kind==='post' && !post)throw new ApiError(404,'unavailable');
      const places=Array.from(new Set(post?.placeIds??[id])).flatMap(key=>{
        const place=catalog.get(key);
        return place?[{id:key,name:place.name,destination:place.destination,region:place.region,coordinates:place.coordinates??undefined}]:[];
      });
      if(!post&&!places.length)throw new ApiError(404,'unavailable');
      return ideaSource.parse({author:post?.author.displayName,places});
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/suggestions/{suggestionId}/discussion',middleware:[member] as const,security:bearer,
    request:{params:ideaParams,query:pageQuery},responses:responses(pageOf(ideaEntry),'Contributions with currently readable sources'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const {tripId,suggestionId}=c.req.valid('param');
    const {cursor}=c.req.valid('query');
    const uid=c.get('actor').uid;
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const reader=listReader(store,tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      const target=store.doc('beta2Trips/'+tripId+'/suggestions/'+suggestionId);
      const row=(await reader.get(target)).data();
      if(!row)throw new ApiError(404,'unavailable');
      const page=await readPage(target.collection('discussion'),cursor,10,tx);
      const authors=await enabledAuthors(store,page.rows.map(doc=>doc.data().uid),uid,reader);
      const items=await Promise.all(page.rows.map(async(doc,i)=>{
        const item=doc.data();
        const person=authors[i];
        if(!person)return null;
        let source:string|undefined;
        let hasPhoto=false;
        if(item.source){
          try{
            await checkPlaceOrigin(store,reader,uid,item.source,row.placeId,row.title);
            source=item.source.commentId?'comment':'post';
          }catch(error){
            if(!(error instanceof ApiError && error.status===404))throw error;
          }
        }else if(item.kind==='proposal')source=row.placeId?'place':'manual';
        if(source && item.photo && row.status!=='skipped'){
          try{
            await checkPhoto(store,reader,uid,item.photo,row.placeId,row.title);
            hasPhoto=true;
          }catch(error){
            if(!(error instanceof ApiError && error.status===404))throw error;
          }
        }
        // Never forward raw references or copy a caption into this discussion.
        return ideaEntry.parse({id:doc.id,author:person.displayName,kind:item.kind,...(hasPhoto && {hasPhoto:true}),note:item.note,proposedTitle:item.proposedTitle,proposedPoint:item.proposedPoint,createdAt:item.createdAt,source});
      }));
      return {items:items.filter(item=>item!==null),nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/suggestions/{suggestionId}/discussion',middleware:[member] as const,security:bearer,
    request:{params:ideaParams,body:jsonBody(ideaAction)},responses:responses(acknowledgement,'Comment on or skip a shared idea'),
  }),async c=>{
    if(!teamIdeas())throw new ApiError(404,'unavailable');
    const {tripId,suggestionId}=c.req.valid('param');
    const uid=c.get('actor').uid;
    const input=c.req.valid('json');
    const store=db();
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role))throw new ApiError(404,'unavailable');
      if(input.action==='skip' && !tripPermissions.editPlan(access.role))throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'discussion',tripId,suggestionId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      const root=store.doc('beta2Trips/'+tripId);
      const ref=root.collection('suggestions').doc(suggestionId);
      const row=(await tx.get(ref)).data();
      if(!row || row.status==='skipped')throw new ApiError(404,'unavailable');
      const createdAt=Date.now(),key=writeKey(uid,input.operationId);
      if(input.action==='skip'){
        if(row.status!=='pending' || input.baseRevision!==access.trip.revision)throw new ApiError(409,'conflict');
        tx.update(ref,{status:'skipped',decidedBy:uid,decidedAt:createdAt});
        tx.delete(root.collection('pendingPlaces').doc(row.slotId??row.placeId));
      }else{
        if(!input.note.text && !input.note.estimate && !input.note.priority)throw new ApiError(422,'empty-comment');
        tx.create(ref.collection('discussion').doc(entryKey(createdAt,key)),{kind:'comment',uid,note:input.note,createdAt});
      }
      tx.update(root,{decisionVersion:key});
      tx.create(receipt,{operationId:input.operationId,status:'confirmed',tripId,digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
}
