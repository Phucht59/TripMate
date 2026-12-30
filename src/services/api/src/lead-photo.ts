import {z} from '@hono/zod-openapi';
import {firstAlbumAccept,leadFeedRepresentation} from '@tripmate/api-contract/social';
import {responses} from './http.ts';
import {editorialCover} from './editorial-cover.ts';

type LeadImage={bytes:Buffer;preview?:Buffer}|{bytes?:never;preview:Buffer};
export type LeadPhoto={firstAlbum?:boolean;index?:number;offer?:string;edition?:{postId:string;mediaId:string};load?:(signal:AbortSignal)=>Promise<LeadImage>};

export function feedResponses<S extends z.ZodType>(schema:S,description:string){
  const json=responses(schema,description);
  return {...json,200:{...json[200],content:{
    ...json[200].content,
    [leadFeedRepresentation]:{schema:z.string().openapi({format:'binary',
      description:'Exact Accept on an unfiltered first For You page only. One UTF-8 JSON line (LF), optionally followed by "feed N" or "original N" (ASCII, LF) and exactly N WebP bytes, up to 1 MiB. '+firstAlbumAccept+' also permits an @I suffix on the frame type for the first album at index I > 0. An optional ;cover= parameter negotiates public editorial covers only. On guest Community reads, seal requests a sealed frame. A matching 32-character lowercase hex tag requests an unlock frame containing a 32-byte key. A miss preserves the standard image frame. A missing image falls back to the authorized media route.'})},
  }}};
}

// Never make ordinary JSON, pagination, or background readers transfer images.
let active=0;
export function requestLead(request:Request,key:'feed'|'mode'):LeadPhoto|undefined{
  if(process.env.TRIPMATE_LEAD_PHOTO==='off' || request.method!=='GET')return;
  const accept=request.headers.get('accept');
  const prefix=firstAlbumAccept+';cover=';
  const offer=accept?.startsWith(prefix)?accept.slice(prefix.length):undefined;
  const negotiated=!!offer && (/^[a-f0-9]{32}$/.test(offer) || (key==='mode' && offer==='seal'));
  if(!negotiated && accept!==leadFeedRepresentation && accept!==firstAlbumAccept)return;
  const query=new URL(request.url).searchParams;
  if(query.size===1 && query.get(key)==='for-you')return {firstAlbum:accept!==leadFeedRepresentation,offer};
}

// Availability is optional. The first chunk always contains the full JSON
// response. Only a complete, authorized image can follow it. Keep the work
// limit until storage actually finishes, even on cancellation or timeout.
export function leadStream(value:unknown,lead:LeadPhoto|undefined,signal:AbortSignal){
  const load=lead?.load;
  if(!load || signal.aborted || active>=8)return;
  const first=Buffer.from(JSON.stringify(value)+'\n');
  const position=lead?.index?'@'+lead.index:'';
  const stop=new AbortController();
  return new ReadableStream<Uint8Array>({
    start(controller){
      controller.enqueue(first);
      const close=()=>{
        if(stop.signal.aborted)return;
        stop.abort();
        controller.close();
      };
      const timer=setTimeout(close,3500);
      stop.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
      signal.addEventListener('abort',close,{once:true,signal:stop.signal});
      active++;
      void (async()=>{
        try{
          const {bytes,preview}=await load(stop.signal);
          const image=preview??bytes;
          if(stop.signal.aborted || !image?.length || image.length>1024*1024)return;
          const edition=lead.edition;
          const packet=preview && edition && lead.offer ?
            editorialCover(lead.offer,edition.postId,edition.mediaId,preview):undefined;
          const body=packet?.data??image;
          controller.enqueue(Buffer.from((packet?.type??(preview?'feed':'original'))+position+' '+body.length+'\n'));
          controller.enqueue(body);
        }catch{
          // No binary frame on withdrawal, stale metadata or storage failure.
        }finally{
          active--;
          close();
        }
      })();
    },
    cancel(){stop.abort()},
  });
}
