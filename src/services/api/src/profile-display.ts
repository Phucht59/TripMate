import {createRoute,z} from '@hono/zod-openapi';
import {bearer} from '@tripmate/api-contract';
import {author as byline,handle,pageOf,profileContact,portraitBatch,profileDisplay,profileDisplayWrite} from '@tripmate/api-contract/social';
import {enabledAuthor,enabledAuthors} from './community.ts';
import {listReader,useListQueries} from './list-reader.ts';
import {rememberByline} from './list-proofs.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';

type Display=z.infer<typeof profileDisplay>;
const blank:Display={avatar:null,grid:[],version:0};

// The browser sends a bounded square crop, not the original camera file.
// JPEG permits Safari's canvas fallback. Only a decoded and re-encoded,
// single-frame WebP leaves this service, without EXIF or location data.
export async function encodePortrait(input:string) {
  try {
    const bytes=Buffer.from(input,'base64');
    if(bytes.length>15360 || bytes.toString('base64')!==input ||
        !(bytes.toString('ascii',0,4)==='RIFF' || (bytes[0]===255 && bytes[1]===216))) throw new Error();
    const {default:sharp}=await import('sharp');
    const image=sharp(bytes,{limitInputPixels:256*256,failOn:'warning'});
    const meta=await image.metadata();
    if(!['jpeg','webp'].includes(meta.format) || (meta.pages??1)!==1 ||
        meta.width!==meta.height || meta.width<64 || meta.width>256) throw new Error();
    for(const size of [192,128,96]){
      const output=await image.clone().resize(size,size,{withoutEnlargement:true}).webp({quality:82}).toBuffer();
      if(output.length<=15360) return output.toString('base64');
    }
  }catch{throw new ApiError(422,'media-format');}
  throw new ApiError(422,'media-format');
}

// Recheck on read as well as write. A previously pinned post can have
// changed audiences or been removed since the last profile edit.
async function publicPhotos(store:FirebaseFirestore.Firestore,tx:FirebaseFirestore.Transaction,uid:string,ids:string[]){
  if(!ids.length)return [];
  const photos=await tx.getAll(...ids.map(id=>store.doc('beta2Posts/'+id)));
  return photos.flatMap(snapshot=>{
    const row=snapshot.data();
    return row && row.uid===uid && row.kind==='photo' && Array.isArray(row.mediaIds) && row.mediaIds.length &&
      row.visibility==='public' && !row.groupId && !row.withdrawn && !(row.moderationUntil>Date.now()) ? [snapshot.id] : [];
  });
}

export function registerProfileDisplay({app,db,browse,member}:ApiScope){
  // One bounded read for the authors visible on screen. Never return a
  // private profile, relationship, post ID or photo for an unavailable user.
  app.openapi(createRoute({method:'get',path:'/v1/portraits',middleware:[browse] as const,
    security:[...bearer,{}],request:{query:z.object({names:z.string().max(495).regex(/^[a-z0-9_-]{3,30}(,[a-z0-9_-]{3,30}){0,15}$/)})},
    responses:responses(portraitBatch,'Available public portraits'),
  }),async c=>{
    c.header('Cache-Control','private, no-store');
    const store=db(),names=[...new Set(c.req.valid('query').names.split(','))];
    const items=await store.runTransaction(async tx=>{
      const docs=await tx.getAll(...names.map(name=>store.doc('beta2Profiles/'+name)));
      const profiles=docs.flatMap(doc=>{
        const row=doc.data();
        return row && !row.groupId && !(row.moderationUntil>Date.now()) ? [{uid:String(row.uid),name:doc.id}] : [];
      });
      const reader=listReader(store,tx);
      for(const doc of docs){
        const row=doc.data();
        const name=byline.safeParse({handle:doc.id,displayName:row?.displayName}).data;
        if(name && name.handle===doc.id && typeof row?.uid==='string' && row.uid && !row.groupId && !(row.moderationUntil>Date.now())){
          reader.checks?.suggest?.(store.doc('beta2Accounts/'+row.uid),name);
        }
      }
      const authors=await enabledAuthors(store,profiles.map(p=>p.uid),c.get('actor')?.uid,reader);
      const allowed=profiles.filter((p,i)=>authors[i]?.handle===p.name);
      if(!allowed.length)return [];
      if(useListQueries(store) && process.env.TRIPMATE_SCROLL_READS!=='off'){
        profiles.forEach((p,i)=>{
          const person=authors[i];
          if(person && person.handle===p.name)rememberByline(store,p.uid,person);
        });
      }
      const images=await tx.getAll(...allowed.map(p=>store.doc('beta2Accounts/'+p.uid+'/presentation/profile')));
      return allowed.map((p,i)=>({handle:p.name,avatar:profileDisplay.shape.avatar.parse(images[i].get('avatar')??null)}));
    },{readOnly:true});
    return c.json({items},200);
  });
  app.openapi(createRoute({method:'get',path:'/v1/profiles/{handle}/display',middleware:[browse] as const,
    security:[...bearer,{}],request:{params:z.object({handle})},
    responses:responses(profileDisplay,'Public portrait and ordered, still-visible photos'),
  }),async c=>{
    c.header('Cache-Control','private, no-store');
    const store=db(),name=c.req.valid('param').handle;
    const result=await store.runTransaction(async tx=>{
      const profile=(await tx.get(store.doc('beta2Profiles/'+name))).data();
      if(!profile || profile.groupId || profile.moderationUntil>Date.now()) throw new ApiError(404,'unavailable');
      const author=await enabledAuthor(store,profile.uid,c.get('actor')?.uid,tx);
      if(author?.handle!==name) throw new ApiError(404,'unavailable');
      const value=(await tx.get(store.doc(`beta2Accounts/${profile.uid}/presentation/profile`))).data();
      if(!value)return blank;
      const data=profileDisplay.parse(value);
      const grid=await publicPhotos(store,tx,profile.uid,data.grid);
      return {...data,grid,covers:data.covers?.filter(item=>grid.includes(item.postId))};
    },{readOnly:true});
    return c.json(result,200);
  });

  app.openapi(createRoute({method:'put',path:'/v1/account/display',middleware:[member] as const,security:bearer,
    request:{body:jsonBody(profileDisplayWrite)},responses:responses(profileDisplay,'Update my profile display'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),input=c.req.valid('json');
    const ref=store.doc(`beta2Accounts/${uid}/presentation/profile`);
    const portrait=input.avatar ? await encodePortrait(input.avatar) : input.avatar;
    const result=await store.runTransaction(async tx=>{
      const current=profileDisplay.parse((await tx.get(ref)).data()??blank);
      if(current.version!==input.version) throw new ApiError(409,'changed-intent');
      const grid=await publicPhotos(store,tx,uid,input.grid??current.grid);
      if(input.grid && grid.length!==input.grid.length) throw new ApiError(409,'post-unavailable');
      const covers=(input.covers??current.covers??[]).filter(item=>grid.includes(item.postId));
      const next={version:current.version+1,grid,covers,defaultView:input.defaultView??current.defaultView??'all',
        ...((input.passportTheme || current.passportTheme) && {passportTheme:input.passportTheme??current.passportTheme}),
        avatar:portrait===undefined ? current.avatar : portrait};
      tx.set(ref,next);
      return next;
    });
    return c.json(result,200);
  });

  // Personal connections only. No public graph, global directory scans,
  // Firebase UIDs in cursors or disclosure of private group identities.
  app.openapi(createRoute({method:'get',path:'/v1/account/relationships/{direction}',middleware:[member] as const,security:bearer,
    request:{params:z.object({direction:z.enum(['followers','following'])}),
      query:z.object({cursor:z.string().regex(/^\d{1,15}_\d{1,3}$/).optional()})},
    responses:responses(pageOf(profileContact),'My available contacts in this direction'),
  }),async c=>{
    const uid=c.get('actor').uid,store=db(),direction=c.req.valid('param').direction;
    const [time,skip]=c.req.valid('query').cursor?.split('_').map(Number)??[0,0];
    const result=await store.runTransaction(async tx=>{
      const collection=store.collection(`beta2Accounts/${uid}/${direction}`).orderBy('since','desc');
      const batch=await tx.get((time?collection.startAt(time).offset(skip):collection).limit(17));
      const rows=batch.docs.slice(0,16);
      const ids=rows.map(row=>row.id);
      const members=await enabledAuthors(store,ids,uid,listReader(store,tx));
      const profiles=new Map<string,string>();
      for(const [i,m] of members.entries())if(m)profiles.set(m.handle,ids[i]);
      const claims=profiles.size ? await tx.getAll(...Array.from(profiles.keys(),name=>store.doc('beta2Profiles/'+name))) : [];
      const current=new Map(claims.map(row=>[row.id,row.data()]));
      const sources=direction==='followers' && ids.length ?
        await tx.getAll(...ids.map(id=>store.doc(`beta2Accounts/${id}/following/${uid}`))) : null;
      const items=members.flatMap((person,i)=>{
        if(!person || (sources && !sources[i].exists)) return [];
        const entry=current.get(person.handle);
        if(!entry || entry.uid!==ids[i] || entry.groupId || entry.moderationUntil>Date.now())return [];
        if(useListQueries(store) && process.env.TRIPMATE_SCROLL_READS!=='off')rememberByline(store,ids[i],person);
        return [profileContact.parse(person)];
      });
      const last=rows.at(-1)?.get('since');
      const tied=(last===time?skip:0)+rows.filter(row=>row.get('since')===last).length;
      const nextCursor=batch.size>16 && Number.isSafeInteger(last) && tied<1000 ? last+'_'+tied : null;
      return {items,nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });
}
