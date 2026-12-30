import { leadFeedRepresentation } from '@tripmate/api-contract/social';

// Bind the transfer to the actual authorized object, never to an ID alone.
// Sorting and dropping a post cannot give its bytes to another row or visit.
type Attachment = { path: string; generation: number; file: Promise<Blob | undefined>; active: () => boolean; release: () => void };
const transfers = new WeakMap<object, Attachment>();
const limit = 1024 * 1024;
export const previewFiles = new WeakSet<Blob>();

export function wantsLeadPhoto(path: string) {
  if (typeof document === 'undefined' || typeof navigator === 'undefined' ||
      (path !== '/v1/account?feed=for-you' && path !== '/v1/community?mode=for-you') ||
      location.pathname !== '/community' || location.search || location.hash ||
      document.hidden || ('prerendering' in document && document.prerendering) || window.scrollY > 1) return false;
  return !(navigator as Navigator & {connection?: {saveData?:boolean}}).connection?.saveData;
}

export async function takeLeadPhoto(item: object, path: string, generation: number, signal: AbortSignal) {
  signal.throwIfAborted();
  const offer=transfers.get(item);
  if(!offer || offer.path!==path || offer.generation!==generation || !offer.active())return;
  transfers.delete(item);
  try{
    const blob=await offer.file;
    signal.throwIfAborted();
    return offer.active()?blob:undefined;
  }finally{
    offer.release();
  }
}

// Read the JSON frame without delaying the rest of the page for storage.
// Legacy and non-photo responses retain the ordinary JSON contract.
export async function readLeadingPage(response: Response, generation: number, signal: AbortSignal) {
  if (response.headers.get('content-type')?.split(';')[0]!==leadFeedRepresentation) return response.json();
  if (!response.body) throw new SyntaxError('Missing feed response');
  const reader=response.body.getReader();
  let chunk:Uint8Array=new Uint8Array();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  async function line(max:number){
    let size=0,text='';
    for(;;){
      if(!chunk.length){
        const next=await reader.read();
        if(next.done)throw new SyntaxError('Truncated feed frame');
        chunk=next.value;
      }
      const index=chunk.indexOf(10);
      const part=index===-1?chunk:chunk.subarray(0,index);
      size+=part.length;
      if(size>max)throw new SyntaxError('Oversized feed frame');
      text+=decoder.decode(part,{stream:index===-1});
      chunk=chunk.subarray(part.length+1);
      if(index!==-1)return text;
    }
  }
  async function image(index:number){
    const header=/^(feed|original|unlock)(?:@([1-9]\d?))? ([1-9]\d{0,6})$/.exec(await line(19));
    if(!header || Number(header[2]??0)!==index)return;
    if(header[1]!=='unlock' && active())window.tripmateCover?.end();
    const size=Number(header[3]);
    if(size<20 || size>limit)return;
    const bytes=new Uint8Array(size);
    let received=0;
    for(;;){
      if(chunk.length+received>size)return;
      bytes.set(chunk,received);
      received+=chunk.length;
      const next=await reader.read();
      if(next.done)break;
      chunk=next.value;
    }
    if(received!==size)return;
    let webp=bytes;
    if(header[1]==='unlock'){
      const cover=window.tripmateCover;
      if(size!==32 || !post.editorial || !cover || !active())return;
      // The packet is fetched in parallel. A slow edge must not hold up
      // an authorized fallback until the entire feed transfer expires.
      let deadline:number|undefined;
      const raw=await Promise.race([cover.result,new Promise<undefined>(resolve=>{
        deadline=window.setTimeout(()=>resolve(undefined),320);
      })]).finally(()=>{clearTimeout(deadline);cover.end()});
      if(!active() || !raw || raw.byteLength<64 || raw.byteLength>192*1024+44)return;
      const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
      const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(16,28),additionalData:raw.slice(0,16)},key,raw.slice(28));
      if(!active())return;
      webp=new Uint8Array(data);
    }
    if(new DataView(webp.buffer).getUint32(4,true)!==webp.length-8 ||
       String.fromCharCode(...webp.subarray(0,4))!=='RIFF' ||
       String.fromCharCode(...webp.subarray(8,12))!=='WEBP')return;
    const blob=new Blob([webp],{type:'image/webp'});
    if(header[1]!=='original')previewFiles.add(blob);
    return blob;
  }
  const cancel=()=>{void reader.cancel().catch(()=>{});};
  let page;
  try{
    page=JSON.parse(await line(2*limit));
  }catch(error){
    cancel();
    throw error;
  }
  // Capture the row from the JSON before the client applies its own sort.
  // The optional index in the binary frame must agree with that same row.
  const items=(page?.openingFeed??page)?.items;
  const index=Array.isArray(items)?items.findIndex(item=>item?.mediaIds?.length):-1;
  const post=index<0?undefined:items[index];
  const media=Array.isArray(post?.mediaIds)?post.mediaIds[0]:undefined;
  if(signal.aborted || document.hidden || post?.kind!=='photo'||post.visibility!=='public'||post.groupId ||
     typeof post.id!=='string'||typeof media!=='string'||!media){
    cancel();
    return page;
  }
  const lifetime=new AbortController();
  const active=()=>!signal.aborted && !lifetime.signal.aborted && !document.hidden;
  const release=()=>{
    transfers.delete(post);
    lifetime.abort();
    clearTimeout(timer);
    cancel();
  };
  const timer=window.setTimeout(release,8000);
  const options={once:true,signal:lifetime.signal};
  signal.addEventListener('abort',release,options);
  document.addEventListener('visibilitychange',release,options);
  window.addEventListener('pagehide',release,options);
  const file=image(index).catch(()=>undefined).finally(cancel);
  transfers.set(post,{path:'/v1/posts/'+post.id+'/media/'+media,generation,file,active,release});
  return page;
}
