import {useEffect,useRef,type RefObject} from 'react';
import type {CardDesign} from '@tripmate/api-contract/journey';
import {type CardPlace} from './postcardArt';
import {drawGround,paintCard} from './postcardScene';

function loadPhoto(src:string){
  const photo=new Image();photo.src=src;
  return photo.decode().then(()=>photo);
}
// The screen and the exported PNG always use the same renderer. Keep the
// expensive print pass off the path used by pointer movement and typing.
export function CardSurface({place,art,canvas,ready,small=false}:{
  place:CardPlace;art:CardDesign;canvas?:RefObject<HTMLCanvasElement|null>;ready?:(state:boolean)=>void;small?:boolean;
}){
  const internal=useRef<HTMLCanvasElement>(null);
  const element=canvas??internal;
  const cache=useRef<{key:string;base:HTMLCanvasElement}|undefined>(undefined);
  const images=useRef(new Map<string,HTMLImageElement>());
  const frame=useRef(0);
  useEffect(()=>{
    const target=element.current;
    if(!target)return;
    const {layout,tone,variation}=art;
    const key=[place.placeId,place.day,layout,tone,variation].join('|');
    const files=art.layers.flatMap(layer=>layer.kind==='photo'?[layer.image]:[]);
    let alive=true;
    async function apply(){
      if(!target)return;
      const rebuild=cache.current?.key!==key;
      if(rebuild || files.some(src=>!images.current.has(src)))ready?.(false);
      for(const src of images.current.keys())if(!files.includes(src))images.current.delete(src);
      await Promise.all(files.filter(src=>!images.current.has(src)).map(async src=>{
        const img=await loadPhoto(src);
        if(alive)images.current.set(src,img);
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
        paintCard(ctx,cache.current.base,place,art,images.current);
        if(small)cache.current=undefined;
        ready?.(true);
      }
    }
    frame.current=requestAnimationFrame(()=>{void apply().catch(()=>{if(alive)ready?.(false)})});
    return ()=>{alive=false;cancelAnimationFrame(frame.current)};
  },[place,art,element,ready,small]);
  return <canvas ref={element} width={small?660:1500} height={small?440:1000} aria-label={[place.name,...art.layers.flatMap(l=>l.kind==='text'?[l.text]:[])].join(' · ')} role="img"/>;
}
