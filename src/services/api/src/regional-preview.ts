import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {join} from 'node:path';

type Runtime={
  getCache:()=>{get:(key:string)=>Promise<unknown>;set:(key:string,value:string,options:{ttl:number})=>Promise<void>};
  waitUntil:(work:Promise<unknown>)=>void;
};
type Source={bytes:number;sha256:string};
type Preview={
  read:(fallback?:{start:()=>Promise<unknown>;signal:AbortSignal})=>Promise<Buffer|undefined>;
  save:(image:Buffer)=>void;
  prepare?:(image:Promise<Buffer|undefined>)=>void;
};
// Only ciphertext can outlive the six-minute local file budget. A hit
// never renews its expiry and never substitutes for an audience check.
const localTtl=360, regionalTtl=3600, limit=192*1024;
export const fastCover=()=>process.env.TRIPMATE_FAST_COVER!=='off';
// Only spend extra encoding time on a public cover larger than a whole
// regional slot. Smaller images keep the existing fast path and cache keys.
export const detailCover=(bytes:number)=>bytes>=limit && process.env.TRIPMATE_DETAIL_COVER!=='off';
const hot=new Map<string,{expires:number;image:Buffer}>();

// Production only. No new credentials for the storage provider. Missing or
// unavailable runtime cache always uses the normal authorized media loader.
export function regionalPreview(postId:string,mediaId:string,source:Source):Preview|undefined{
  const secret=process.env.TRIPMATE_PREVIEW_KEY?.trim();
  if(process.env.VERCEL_ENV!=='production' || process.env.FIRESTORE_EMULATOR_HOST ||
     !secret || !/^[0-9a-f]{64}$/.test(secret))return;
  try{
    const runtime=createRequire(join(process.cwd(),'package.json'))('@vercel/functions') as Runtime;
    const scope=[process.env.VERCEL_PROJECT_ID,process.env.TRIPMATE_MEDIA_SUPABASE_URL,process.env.TRIPMATE_MEDIA_BUCKET];
    return previewSlot(runtime,Buffer.from(secret,'hex'),JSON.stringify(scope),postId,mediaId,source);
  }catch{return}
}

// Cache only the validated, smaller WebP. Bind it to the complete source
// identity, encoder version and a hard expiry independent of provider TTL.
// Never cache a page, viewer, access decision, or full-size original.
export function previewSlot(runtime:Runtime,key:Buffer,scope:string,postId:string,mediaId:string,source:Source):Preview|undefined{
  if(!Number.isSafeInteger(source.bytes) || source.bytes<40*1024 || !/^[0-9a-f]{64}$/.test(source.sha256))return;
  const id=createHash('sha256').update(key).update(JSON.stringify(
    [detailCover(source.bytes)?'lead-feed-webp-v2':'lead-feed-webp-v1',
      scope,postId,mediaId,source.bytes,source.sha256])).digest('hex');
  const fast=fastCover();
  const ttl=fast?regionalTtl:localTtl;
  const cache=runtime.getCache();
  const now=Date.now();
  for(const [name,entry] of hot)if(entry.expires<=now)hot.delete(name);
  const remember=(image:Buffer,expires:number)=>{
    if(hot.size>=16)hot.delete(hot.keys().next().value!);
    hot.set(id,{image,expires:Math.min(expires,Date.now()+localTtl*1000)});
    return image;
  };
  let missed=false;
  const slot:Preview={
    async read(fallback){
      const local=hot.get(id);
      if(local && local.expires>Date.now())return local.image;
      let timer:ReturnType<typeof setTimeout>|undefined;
      try{
        // A bounded lookup can finish after we have started the origin
        // fetch. Still accept a definite miss before the verified file
        // arrives. Never write on a timeout or a failed read alone.
        const lookup=cache.get(id).then(value=>{
          if(value===null)missed=true;
          return value;
        });
        const timeout=Symbol();
        let raw=await Promise.race([lookup,new Promise<typeof timeout>(resolve=>{
          timer=setTimeout(()=>resolve(timeout),160);
        })]);
        // The deadline starts the normal storage read. A valid regional
        // response can still arrive first, especially on a cold worker.
        // Never wait on a stalled cache once storage finishes, or decode
        // a late result after cancellation. Publication has no fallback.
        if(raw===timeout && fast && fallback && !fallback.signal.aborted){
          raw=await Promise.race([lookup,fallback.start().then(()=>undefined)]);
          if(fallback.signal.aborted)return;
        }
        if(typeof raw!=='string' || raw.length>4*Math.ceil((limit+36)/3))return;
        const data=Buffer.from(raw,'base64');
        if(data.length<56 || data.length>limit+36)return;
        const expires=data.readDoubleBE(0);
        if(!Number.isSafeInteger(expires) || expires>now+ttl*1000)return;
        const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(8,20));
        cipher.setAAD(Buffer.concat([Buffer.from(id),data.subarray(0,8)]));
        cipher.setAuthTag(data.subarray(20,36));
        const image=Buffer.concat([cipher.update(data.subarray(36)),cipher.final()]);
        // Provider TTL may be a little later than our hard cutoff.
        if(expires<=Date.now()){missed=true;return}
        return remember(image,expires);
      }catch{return}finally{clearTimeout(timer)}
    },
    save(image){
      if(!missed || image.length>limit || image.length>source.bytes*.75 || image.length<20)return;
      missed=false;
      const expires=now+ttl*1000;
      if(expires<=Date.now() || hot.has(id))return;
      remember(image,expires);
      try{
        const date=Buffer.alloc(8),nonce=randomBytes(12);
        date.writeDoubleBE(expires);
        const cipher=createCipheriv('aes-256-gcm',key,nonce);
        cipher.setAAD(Buffer.concat([Buffer.from(id),date]));
        const body=Buffer.concat([cipher.update(image),cipher.final()]);
        const data=Buffer.concat([date,nonce,cipher.getAuthTag(),body]).toString('base64');
        runtime.waitUntil(cache.set(id,data,{ttl}).catch(()=>{}));
      }catch{/* A failed cache write cannot prevent the response. */}
    },
  };
  if(fast)slot.prepare=image=>{
    // A publication is already committed. Never hold its receipt for the
    // optional derivative, or retain the original in the shared cache.
    try{
      runtime.waitUntil((async()=>{
        if(await slot.read())return;
        const bytes=await image;
        if(bytes)slot.save(bytes);
      })().catch(()=>{}));
    }catch{/* Hosting without background tasks can populate on first read. */}
  };
  return slot;
}
