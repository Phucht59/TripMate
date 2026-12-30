import {enabled as discEnabled,hosted,scheduleThread} from './disc/outbox.ts';
import {createRoute,z} from '@hono/zod-openapi';
import type {Firestore} from 'firebase-admin/firestore';
import {bearer,entityId,pageQuery} from '@tripmate/api-contract';
import {pageOf,recommendation,recommendationWrite} from '@tripmate/api-contract/social';
import {acknowledgement,digest,writeKey,exportEntry} from './accounts.ts';
import {catalog} from './catalog.ts';
import {enabledAuthors,readAttachedPost,readPage} from './community.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {listReader} from './list-reader.ts';
import {questionPlaces} from './trip-access.ts';

const params=z.object({postId:entityId});
const path='/v1/posts/{postId}/recommendations';
const denied=()=>new ApiError(404,'unavailable');
async function access(db:Firestore,reader:PageReader,uid:string,id:string,withdraw=false){
  const removal=withdraw && (discEnabled() || hosted());
  if(!questionPlaces() && !removal)throw denied();
  const post=await readAttachedPost(db,id,uid,reader,'reference');
  if(!(questionPlaces() && post?.purpose==='question') &&
      !(removal && post?.visibility==='public' && !post.groupId))throw denied();
  return db.doc('beta2Posts/'+id);
}
type Ballot={uid:string;places:string[]};

export function registerRecommendations({app,member,db}:ApiScope){
  app.openapi(createRoute({
    method:'get',path,middleware:[member] as const,security:bearer,
    request:{params,query:pageQuery},responses:responses(pageOf(recommendation),'Visible place references in this discussion'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{postId}=c.req.valid('param'),{cursor}=c.req.valid('query');
    const page=await store.runTransaction(async tx=>{
      const reader=listReader(store,tx);
      const base=await access(store,reader,uid,postId);
      const source=base.collection('comments').select('uid','placeIds','withdrawn');
      const {rows,nextCursor}=await readPage(source,cursor,20,tx);
      const candidates=rows.filter(doc=>!doc.data().withdrawn && doc.data().placeIds?.length);
      const authors=await enabledAuthors(store,candidates.map(doc=>doc.data().uid),uid,reader);
      const refs=candidates.flatMap((doc,index)=>{
        const author=authors[index];
        if(!author)return [];
        const places=(doc.data().placeIds as string[]).filter(id=>catalog.has(id));
        return places.length?[{id:doc.id,proposer:writeKey(postId,doc.data().uid),places}]:[];
      });
      if(!refs.length)return {items:[],nextCursor};
      const ballots:Ballot[]=(await reader.get(base.collection('questionVotes').doc('current'))).data()?.votes??[];
      const voters=await enabledAuthors(store,ballots.map(b=>b.uid),uid,reader);
      const allowed=ballots.filter((_,i)=>voters[i]);
      const seen=new Set<string>();
      const items=refs.map(ref=>({...ref,feedback:ref.places.flatMap(placeId=>{
        if(seen.has(placeId))return [];
        seen.add(placeId);
        const votes=allowed.filter(b=>b.places.includes(placeId));
        return [{placeId,useful:votes.length,mine:votes.some(b=>b.uid===uid)}];
      })}));
      return {items,nextCursor};
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(page,200);
  });

  app.openapi(createRoute({
    method:'post',path,middleware:[member] as const,security:bearer,
    request:{params,body:jsonBody(recommendationWrite)},responses:responses(acknowledgement,'Vote, save places privately or remove my comment'),
  }),async c=>{
    const store=db(),uid=c.get('actor').uid,{postId}=c.req.valid('param'),input=c.req.valid('json');
    await store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const base=await access(store,reader,uid,postId,input.action==='withdraw');
      const account=store.doc('beta2Accounts/'+uid);
      const receipt=account.collection('receipts').doc('recommendation-'+input.operationId);
      const key=digest([postId,input]);
      const previous=(await reader.get(receipt)).data();
      if(previous){
        if(previous.digest!==key)throw new ApiError(409,'changed-intent');
        return;
      }
      if(input.action==='withdraw'){
        const ref=base.collection('comments').doc(input.commentId);
        if((await reader.get(ref)).data()?.uid!==uid)throw denied();
        await scheduleThread(store,tx,postId,(await reader.get(base)).data()!);
        tx.delete(ref);
        tx.delete(exportEntry(store,uid,'comments',ref));
      }else{
        const selected=input.action==='save'?input.items:[input];
        const rows=await reader.getAll(...selected.map(s=>base.collection('comments').doc(s.commentId)));
        const authors=await enabledAuthors(store,rows.flatMap(row=>row.exists?[row.data()!.uid]:[]),uid,reader);
        if(authors.length!==rows.length || rows.some((doc,i)=>{
          const id=selected[i].placeId,row=doc.data();
          return !authors[i] || !row || row.withdrawn || !catalog.has(id) || !row.placeIds?.includes(id);
        }))throw denied();
        if(input.action==='vote'){
          const ref=base.collection('questionVotes').doc('current');
          const votes:Ballot[]=(await reader.get(ref)).data()?.votes??[];
          const others=votes.filter(b=>b.uid!==uid);
          const places=new Set(votes.find(b=>b.uid===uid)?.places??[]);
          if(input.enabled)places.add(input.placeId);
          else places.delete(input.placeId);
          if(places.size)others.push({uid,places:[...places]});
          if(others.length>50)throw new ApiError(429,'vote-limit');
          tx.set(ref,{votes:others});
        }else{
          const saves=await reader.getAll(...selected.map(s=>account.collection('saved').doc(s.placeId)));
          saves.forEach((doc,i)=>{
            if(doc.exists && doc.data()?.kind!=='place')throw new ApiError(409,'bookmark-changed');
            if(!doc.exists)tx.create(doc.ref,{id:selected[i].placeId,kind:'place',collectionId:'default'});
          });
        }
      }
      tx.create(receipt,{digest:key});
    });
    return c.json({ok:true as const},200);
  });
}
