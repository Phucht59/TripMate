import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore } from 'firebase-admin/firestore';
import { bearer, entityId } from '@tripmate/api-contract';
import { placeOrigin, proposalPhoto, tripParams } from '@tripmate/api-contract/journey';
import { enabledAuthor, readAttachedPost } from './community.ts';
import { ApiError, type ApiScope } from './http.ts';
import { attachedMediaMetadata, matchesAsset, readAttachedMedia } from './media.ts';
import { pageReader, type PageReader } from './page-reader.ts';
import { resolveTripAccess, teamIdeas, tripPermissions } from './trip-access.ts';

function unavailable():never { throw new ApiError(404,'unavailable'); }
const normalize = (text:string)=>text.trim().normalize('NFC').replace(/\s+/gu,' ');

// A client cannot attach an arbitrary album to a different place. A comment
// author and the parent author have independent visibility checks.
export async function checkPlaceOrigin(db:Firestore, reader:PageReader, uid:string,
  origin:z.infer<typeof placeOrigin>, placeId:string|null|undefined, location:string|undefined) {
  if (!placeId && !location?.trim()) unavailable();
  const title=normalize(location ?? '');
  const { postId, commentId }=origin;
  const post=await readAttachedPost(db,postId,uid,reader,'reference');
  if (!post) throw new ApiError(404,'post-unavailable');
  if (commentId) {
    const comment=(await reader.get(db.doc('beta2Posts/'+postId+'/comments/'+commentId))).data();
    if (!comment || comment.withdrawn || !await enabledAuthor(db,comment.uid,uid,reader)) unavailable();
    if (placeId ? !comment.placeIds?.includes(placeId)
      : !comment.placeNames?.some((name:string)=>normalize(name)===title)) unavailable();
  } else if (placeId ? !post.placeIds.includes(placeId) : normalize(post.location ?? '')!==title) unavailable();
  return post;
}

export async function checkPhoto(db:Firestore, reader:PageReader, uid:string,
  photo:z.infer<typeof proposalPhoto>, placeId:string|null|undefined, title:string) {
  const {postId,mediaId}=photo;
  const post=await checkPlaceOrigin(db,reader,uid,photo,placeId,title);
  if (post.groupId || post.visibility!=='public' || !post.mediaIds.includes(mediaId)) unavailable();
  return attachedMediaMetadata(db,mediaId,postId,reader);
}

// Project only bytes through the trip. Never reveal post, comment or media
// identifiers in a ballot, plan, notification, viewer projection or copy.
export function registerProposalPhoto({app,member,db}:Pick<ApiScope,'app'|'member'|'db'>) {
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/suggestions/{suggestionId}/photo',
    middleware:[member] as const,security:bearer,
    request:{params:tripParams.extend({suggestionId:entityId}),query:z.object({entry:entityId.optional()}).strict()},
    responses:{200:{description:'Current, authorized proposal image',content:{
      'image/webp':{schema:z.string().openapi({format:'binary'})},
    }}},
  }),async c=>{
    const store=db(),uid=c.get('actor').uid;
    const {tripId,suggestionId}=c.req.valid('param');
    const {entry}=c.req.valid('query');
    if(entry && !teamIdeas())unavailable();
    const authorize=()=>store.runTransaction(async tx=>{
      const reader=pageReader(tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if (!access || !tripPermissions.contribute(access.role)) unavailable();
      const root=store.collection('beta2Trips').doc(tripId);
      const target=root.collection('suggestions').doc(suggestionId);
      const row=(await reader.get(target)).data();
      const contribution=entry ? (await reader.get(target.collection('discussion').doc(entry))).data() : undefined;
      if(entry && (contribution?.kind!=='proposal' || !await enabledAuthor(store,contribution.uid,uid,reader)))unavailable();
      const parsed=proposalPhoto.safeParse(entry?contribution?.photo:row?.photo);
      if (!row || !parsed.success) unavailable();
      if(!entry && row.photoBy && !await enabledAuthor(store,row.photoBy,uid,reader))unavailable();
      if (row.status==='accepted') {
        const plan=(await reader.get(root.collection('plans').doc('current'))).data();
        if (!plan || plan.revision!==access.trip.revision ||
          !plan.activities.some((stop:{id:string;photoSuggestionId?:string})=>
            stop.id===row.stopId && stop.photoSuggestionId===suggestionId)) unavailable();
      } else if (row.status!=='pending') unavailable();
      const identity=await checkPhoto(store,reader,uid,parsed.data,row.placeId,row.title);
      return {photo:parsed.data,identity};
    },{readOnly:true});
    const {photo,identity}=await authorize();
    const {bytes,preview}=await readAttachedMedia(store,photo.mediaId,photo.postId,pageReader(store),true,true);
    // The storage request may finish after a membership change or withdrawal.
    const current=await authorize();
    if (photo.postId!==current.photo.postId || photo.mediaId!==current.photo.mediaId ||
      !matchesAsset(bytes,identity) || !matchesAsset(bytes,current.identity)) unavailable();
    return c.body(preview ?? bytes,200,{'content-type':'image/webp','cache-control':'private, no-store'});
  });
}
