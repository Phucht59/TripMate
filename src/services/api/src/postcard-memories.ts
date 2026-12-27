import type {Firestore} from 'firebase-admin/firestore';
import {entityId} from '@tripmate/api-contract';
import {cardMemory,type CardMemory,type PostcardView} from '@tripmate/api-contract/journey';
import {readPage,readPost,enabledAuthor} from './community.ts';
import {ApiError} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {readable as readableStory} from './stories.ts';

type Reference=Pick<CardMemory,'source'|'id'>;
const collection=(source:Reference['source'])=>source==='story'?'beta2Stories':'beta2Posts';

// Resolve the author's current words and an authorized image endpoint. Do not
// copy captions, media bytes or the audience into saved postcard artwork.
async function readMemory(store:Firestore,reader:PageReader,uid:string,storiesEnabled:boolean,{id,source}:Reference){
  if(source==='story' && !storiesEnabled)return null;
  const row=(await reader.get(store.doc(collection(source)+'/'+id))).data();
  if(!row || row.uid!==uid || row.moderationUntil>Date.now())return null;
  const base={source,id,createdAt:row.createdAt};
  if(source==='story'){
    const photo=entityId.safeParse(row.photoId).data;
    if(!photo || !readableStory(row,uid))return null;
    const [author,media]=await Promise.all([
      enabledAuthor(store,uid,uid,reader),reader.get(store.doc('beta2Media/'+photo)),
    ]);
    const slot=media.data();
    if(!author || !slot || slot.uid!==uid || slot.storyId!==id || slot.removedAt || slot.retiring ||
      !readableStory(row,uid))return null;
    return cardMemory.parse({...base,text:row.caption??'',image:'/v1/stories/'+id+'/photo'});
  }
  const post=await readPost(store,id,row,uid,reader,'reference');
  if(!post)return null;
  const photo=post.mediaIds[0];
  if(!photo)return post.body.trim()?cardMemory.parse({...base,text:post.body}):null;
  const slot=(await reader.get(store.doc('beta2Media/'+photo))).data();
  if(!slot || slot.uid!==uid || slot.postId!==id || slot.removedAt || slot.retiring)return null;
  return cardMemory.parse({...base,text:post.body,image:'/v1/posts/'+id+'/media/'+photo});
}

export async function memoryPage(store:Firestore,uid:string,storiesEnabled:boolean,source:Reference['source'],cursor?:string){
  if(source==='story' && !storiesEnabled)throw new ApiError(404,'unavailable');
  return store.runTransaction(async tx=>{
    const {rows,nextCursor}=await readPage(store.collection(collection(source)).where('uid','==',uid),cursor,16,tx);
    const reader=pageReader(tx,rows);
    const results=await Promise.all(rows.map(doc=>readMemory(store,reader,uid,storiesEnabled,{source,id:doc.id})));
    return {items:results.filter(item=>item!==null),nextCursor};
  },{readOnly:true});
}

export async function hydrateMemories(store:Firestore,reader:PageReader,uid:string|undefined,storiesEnabled:boolean,
  view:PostcardView,writing=false):Promise<PostcardView>{
  const refs=new Map<string,Reference>();
  for(const face of [view.design,view.inside]){
    for(const layer of face?.layers??[]){
      if(layer.kind==='memory')refs.set(layer.source+'/'+layer.id,layer);
    }
  }
  if(!refs.size)return view;
  if(!uid || !view.editable || view.shared)throw new ApiError(404,'unavailable');
  const results=await Promise.all([...refs.values()].map(ref=>readMemory(store,reader,uid,storiesEnabled,ref)));
  // Let the author recover other layers after a source is retired. A fresh
  // write must remove unavailable references before it can become current.
  const memories=results.filter(item=>item!==null);
  if(writing && memories.length!==refs.size)throw new ApiError(422,'memory-unavailable');
  return {...view,memories};
}
