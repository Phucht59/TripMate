import {useEffect,useRef,useState,type RefObject} from 'react';
import {useLanguage} from '@/lib/language';
import {api} from '@/lib/api';
import {memoryKey} from './postcardPress';
import type {CardDesign,CardMemory} from '@tripmate/api-contract/journey';
import {type CardPlace} from './postcardArt';
import {drawGround,paintCard,paperSize} from './postcardScene';

function loadPhoto(src:string){
  const photo=new Image();photo.src=src;
  return photo.decode().then(()=>photo);
}
async function readImage(src:string,signal:AbortSignal){
  if(!src.startsWith('/v1/'))return loadPhoto(src);
  const url=URL.createObjectURL(await api<Blob>(src,{signal,binary:true}));
  try{return await loadPhoto(url)}finally{URL.revokeObjectURL(url)}
}
// The screen and the exported PNG always use the same renderer. Keep the
// expensive print pass off the path used by pointer movement and typing.
export function CardSurface({place,art,canvas,ready,small=false,memories}:{
  place:CardPlace;art:CardDesign;canvas?:RefObject<HTMLCanvasElement|null>;ready?:(state:boolean)=>void;small?:boolean;memories?:CardMemory[];
}){
  const internal=useRef<HTMLCanvasElement>(null);
  const element=canvas??internal;
  const cache=useRef<{key:string;base:HTMLCanvasElement}|undefined>(undefined);
  const images=useRef(new Map<string,HTMLImageElement>());
  const en=useLanguage(s=>s.language==='en');
  const [failed,warn]=useState(false);
  const [attempt,retry]=useState(0);
  const frame=useRef(0);
  const pending=useRef(new Map<string,{file:Promise<HTMLImageElement|undefined>;controller:AbortController}>());
  useEffect(()=>{
    const jobs=pending.current;
    return ()=>{for(const job of jobs.values())job.controller.abort();jobs.clear()};
  },[]);
  useEffect(()=>{
    const target=element.current;
    if(!target)return;
    const {layout,tone,variation}=art;
    const key=[place.placeId,place.day,layout,tone,variation].join('|');
    const files=art.layers.flatMap(layer=>{
      if(layer.kind==='photo')return [layer.image];
      if(layer.kind!=='memory')return [];
      const path=memories?.find(row=>memoryKey(row)===memoryKey(layer))?.image;
      return path?[path]:[];
    });
    let alive=true;
    async function apply(){
      if(!target)return;
      const rebuild=cache.current?.key!==key;
      if(rebuild || files.some(src=>!images.current.has(src)))ready?.(false);
      for(const src of images.current.keys())if(!files.includes(src))images.current.delete(src);
      // A pan, stroke or keystroke never restarts a linked photo download.
      const jobs=pending.current;
      for(const [src,job] of jobs)if(!files.includes(src)){job.controller.abort();jobs.delete(src)}
      await Promise.all([...new Set(files)].filter(src=>!images.current.has(src)).map(async src=>{
        if(!jobs.has(src)){
          const controller=new AbortController();
          jobs.set(src,{controller,file:readImage(src,controller.signal).catch(()=>undefined)});
        }
        const img=await jobs.get(src)!.file;
        if(!alive)return;
        if(img)images.current.set(src,img);
        if(img)jobs.delete(src);
      }));
      if(!alive)return;
      if(rebuild){
        const src=place.photo;
        const photo=layout==='bleed' && src && new URL(src,location.href).origin===location.origin
          ? await loadPhoto(src).catch(()=>undefined):undefined;
        if(!alive)return;
        cache.current={key,base:drawGround(place,layout,tone,variation,photo)};
      }
      const ctx=target.getContext('2d');
      if(ctx && cache.current){
        paintCard(ctx,cache.current.base,place,art,images.current,memories);
        if(small)cache.current=undefined;
        const missing=files.some(src=>!images.current.has(src));
        warn(missing);
        ready?.(!missing);
      }
    }
    frame.current=requestAnimationFrame(()=>{void apply().catch(()=>{if(alive)ready?.(false)})});
    return ()=>{alive=false;cancelAnimationFrame(frame.current)};
  },[place,art,element,ready,small,memories,attempt]);
  const {width,height}=paperSize(art.ratio);
  return <><canvas ref={element} width={small?660:width} height={small?Math.round(660*height/width):height} aria-label={[place.name,...art.layers.flatMap(l=>l.kind==='text'?[l.text]:[])].join(' · ')} role="img"/>
    {failed && !small && <button type="button" className="tm-paper-retry" onPointerDown={e=>e.stopPropagation()} onClick={()=>{
      pending.current.clear();retry(n=>n+1);
    }}>{en?'Photo unavailable · Retry':'Ảnh chưa tải được · Thử lại'}</button>}
  </>;
}
