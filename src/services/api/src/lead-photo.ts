import {z} from '@hono/zod-openapi';
import {firstAlbumAccept,leadFeedRepresentation} from '@tripmate/api-contract/social';
import {responses} from './http.ts';

type LeadImage={bytes:Buffer;preview?:Buffer}|{bytes?:never;preview:Buffer};
export type LeadPhoto={firstAlbum?:boolean;index?:number;load?:(signal:AbortSignal)=>Promise<LeadImage>};

export function feedResponses<S extends z.ZodType>(schema:S,description:string){
  const json=responses(schema,description);
  return {...json,200:{...json[200],content:{
    ...json[200].content,
    [leadFeedRepresentation]:{schema:z.string().openapi({format:'binary',
      description:'Exact Accept on an unfiltered first For You page only. One UTF-8 JSON line (LF), optionally followed by "feed N" or "original N" (ASCII, LF) and exactly N WebP bytes, up to 1 MiB. Only Accept '+firstAlbumAccept+' also permits "feed@I N" or "original@I N" when the first row with media is at zero-based index I > 0. A missing image falls back to the authorized media route.'})},
  }}};
}

// Never make ordinary JSON, pagination, or background readers transfer images.
let active=0;
export function requestLead(request:Request,key:'feed'|'mode'):LeadPhoto|undefined{
  if(process.env.TRIPMATE_LEAD_PHOTO==='off' || request.method!=='GET')return;
  const accept=request.headers.get('accept');
  if(accept!==leadFeedRepresentation && accept!==firstAlbumAccept)return;
  const query=new URL(request.url).searchParams;
  if(query.size===1 && query.get(key)==='for-you')return {firstAlbum:accept===firstAlbumAccept};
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
          controller.enqueue(Buffer.from((preview?'feed':'original')+position+' '+image.length+'\n'));
          controller.enqueue(image);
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
