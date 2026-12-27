import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { Aperture, ArrowLeft, ArrowRight, BookmarkCheck, ChevronLeft, ChevronRight, CircleAlert, GripHorizontal, Layers, Plus, Trash2 } from 'lucide-react';
import { useLanguage, useTranslate } from '@/lib/language';
import { PhotoPreview } from './PhotoPreview';
import {FilmLab} from './FilmLab';
import './post-album.css';

type AlbumProps = {
  files:File[];
  descriptions:string[];
  failed:number[];
  selected:number;
  select:(index:number)=>void;
  remove:(index:number)=>void;
  move:(from:number,to:number)=>void;
  replace:(from:File,to:File,index:number)=>void;
  add:()=>void;
};
type Drag = {
  pointer:number;from:number;startX:number;pitch:number;to:number;offset:number;
};

// One temporary URL for both the sharp original and its ambient frame.
// The entire image stays visible, including very tall camera photos.
function AlbumPhoto({file,alt}:{file:File;alt:string}){
  const picture=useRef<HTMLImageElement>(null);
  useLayoutEffect(()=>{
    const image=picture.current;
    if(!image)return;
    const url=URL.createObjectURL(file);
    image.src=url;
    image.parentElement?.style.setProperty('--tm-local-negative','url("'+url+'")');
    return ()=>{
      image.parentElement?.style.removeProperty('--tm-local-negative');
      URL.revokeObjectURL(url);
    };
  },[file]);
  return <img ref={picture} alt={alt} draggable={false}/>;
}

export function PostAlbum({files,descriptions,failed,selected,select,remove,move,replace,add}:AlbumProps){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const hint=useId();
  const swipe=useRef<{x:number;y:number}|null>(null);
  const resetSwipe=(stage:HTMLDivElement)=>{
    swipe.current=null;
    stage.style.removeProperty('--tm-glide');
  };
  const strip=useRef<HTMLDivElement>(null);
  const focusAfterMove=useRef<number|null>(null);
  const pointer=useRef<Drag|null>(null);
  const suppressClick=useRef(false);
  const [drag,setDrag]=useState<Drag|null>(null);
  const [keyboard,setKeyboard]=useState(false);
  const [printing,openPrint]=useState<{file:File;index:number}>();
  // A moved image keeps its object URL. A second pick of the same photo
  // still has a separate button and description until the user removes it.
  const names=files.map(file=>JSON.stringify([file.name,file.lastModified,file.size]));
  const count=files.length, multiple=count>1;
  const current=drag?.from??selected;
  const failedPhoto=failed.includes(current);
  const cover=t(current===0?'Ảnh bìa':'Đặt làm bìa');
  const earlier=en?'Move photo left':'Đưa ảnh sang trái';
  const later=en?'Move photo right':'Đưa ảnh sang phải';
  const clamp=(n:number)=>Math.min(count-1,Math.max(0,n));

  useLayoutEffect(()=>{
    if(focusAfterMove.current===null)return;
    strip.current?.querySelectorAll<HTMLButtonElement>('.tm-strip-pick')[focusAfterMove.current]?.focus({preventScroll:true});
    focusAfterMove.current=null;
  },[files]);

  function reorder(from:number,target:number,focus=false){
    const to=clamp(target);
    if(from===to)return;
    if(focus)focusAfterMove.current=to;
    move(from,to);
  }

  // Keep DOM order (and therefore pointer capture) stable until release.
  // Vertical movement still scrolls the dialog on a touch screen.
  function begin(event:PointerEvent<HTMLButtonElement>,index:number){
    if(!event.isPrimary || event.button!==0 || pointer.current)return;
    setKeyboard(false);
    suppressClick.current=false;
    const row=strip.current?.querySelectorAll<HTMLButtonElement>('.tm-strip-pick');
    if(!row || row.length<2)return;
    const pitch=row[1].getBoundingClientRect().left-row[0].getBoundingClientRect().left;
    if(pitch<=0)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current={pointer:event.pointerId,from:index,startX:event.clientX,pitch,to:index,offset:0};
  }
  function slide(event:PointerEvent<HTMLButtonElement>){
    const state=pointer.current;
    if(!state || event.pointerId!==state.pointer)return;
    const dx=event.clientX-state.startX;
    if(!suppressClick.current && Math.abs(dx)<6)return;
    suppressClick.current=true;
    const pos=Math.max(0,Math.min(count-1,state.from+dx/state.pitch));
    const next={...state,to:Math.round(pos),offset:(pos-state.from)*state.pitch};
    pointer.current=next;
    setDrag(next);
  }
  function finish(event:PointerEvent<HTMLButtonElement>,drop:boolean){
    const state=pointer.current;
    if(!state || event.pointerId!==state.pointer)return;
    pointer.current=null;
    setDrag(null);
    if(drop && suppressClick.current){
      if(state.from===state.to)select(state.from);
      else reorder(state.from,state.to,true);
    }
  }
  function keydown(event:KeyboardEvent<HTMLButtonElement>,index:number){
    const destinations:Record<string,number>={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:count-1};
    if(!(event.key in destinations) || event.ctrlKey || event.metaKey)return;
    event.preventDefault();
    // Alt shortcuts do not always turn on the browser's :focus-visible
    // heuristic when the thumbnail was originally selected with a mouse.
    setKeyboard(true);
    const to=clamp(destinations[event.key]);
    if(event.altKey)reorder(index,to,true);
    else {
      strip.current?.querySelectorAll<HTMLButtonElement>('.tm-strip-pick')[to]?.focus({preventScroll:true});
      select(to);
    }
  }
  function offset(index:number){
    if(!drag)return 0;
    if(index===drag.from)return drag.offset;
    if(index>drag.from && index<=drag.to)return -drag.pitch;
    if(index<drag.from && index>=drag.to)return drag.pitch;
    return 0;
  }

  return <>
    <div className={'tm-post-stage tm-album-view'+(multiple?'':' tm-roll')} data-single={!multiple}
      onTouchStart={event=>{
        const touch=event.touches[0];
        swipe.current=multiple && event.touches.length===1 && !(event.target as Element).closest('button')?{x:touch.clientX,y:touch.clientY}:null;
      }}
      onTouchMove={event=>{
        const start=swipe.current;
        if(!start || event.touches.length!==1)return;
        const dx=event.touches[0].clientX-start.x;
        if(Math.abs(dx)<Math.abs(event.touches[0].clientY-start.y))return;
        const edge=dx>0?selected===0:selected===files.length-1;
        event.currentTarget.style.setProperty('--tm-glide',Math.max(-56,Math.min(56,dx*(edge ? .11 : .44)))+'px');
      }}
      onTouchCancel={event=>resetSwipe(event.currentTarget)}
      onTouchEnd={event=>{
        const start=swipe.current;
        resetSwipe(event.currentTarget);
        if(!start || event.changedTouches.length!==1 || !multiple)return;
        const dx=event.changedTouches[0].clientX-start.x;
        if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(event.changedTouches[0].clientY-start.y)){
          select(clamp(selected+(dx>0?-1:1)));
        }
      }}>
      {failedPhoto?<span className="tm-album-failed"><CircleAlert size={24}/>{t('Ảnh {n} bị lỗi').replace('{n}',String(current+1))}</span>:
        <AlbumPhoto key={names[current]} file={files[current]} alt={descriptions[current] || t('Ảnh')+' '+(current+1)}/>}
      {multiple && <>
        {selected>0 && <button type="button" className="tm-step-photo" aria-label={t('Ảnh trước')} onClick={()=>select(selected-1)}>
          <ChevronLeft size={20} aria-hidden="true"/></button>}
        {selected<count-1 && <button type="button" className="tm-step-photo tm-next-photo" aria-label={t('Ảnh tiếp theo')} onClick={()=>select(selected+1)}>
          <ChevronRight size={20} aria-hidden="true"/></button>}
      </>}
      <div className="tm-album-top">
        {multiple && <span aria-live="polite" aria-atomic="true"><Layers size={15} aria-hidden="true"/>{current+1} / {count}</span>}
        <button type="button" className="tm-album-remove" aria-label={t('Bỏ ảnh')+' '+(current+1)}
          title={t('Bỏ ảnh')} onClick={()=>remove(current)}><Trash2 size={18}/></button>
      </div>
      <div className="tm-album-base">
        {multiple && !failedPhoto && <button type="button" aria-pressed={!current} aria-disabled={!current}
          onClick={()=>reorder(current,0)}>{current===0?<BookmarkCheck size={17}/>:<Layers size={16}/>}{cover}</button>}
        {!multiple && <button type="button" onClick={add}><Plus size={17}/>{t('Thêm ảnh')}</button>}
        {!failedPhoto && <button type="button" className="tm-album-edit" onClick={()=>openPrint({file:files[current],index:current})}>
          <Aperture size={18}/>{en?'Edit photo':'Chỉnh ảnh'}
        </button>}
      </div>
    </div>
    {printing && files[printing.index]===printing.file && <FilmLab file={printing.file} close={()=>openPrint(undefined)}
      apply={photo=>{openPrint(undefined);replace(printing.file,photo,printing.index)}}/>}
    {multiple && <div className="tm-album-tray" data-reordering={!!drag}>
      <div ref={strip} className="tm-roll tm-order-roll tm-post-thumbs" role="group" data-ordering={!!drag} data-keyboard={keyboard}
        aria-label={en?'Photo order':'Thứ tự ảnh'} aria-describedby={hint}>
        {files.map((file,i)=>{
          const isMoving=drag?.from===i;
          const failedItem=failed.includes(i);
          const order=isMoving?drag.to:i-offset(i)/(drag?.pitch??1);
          const occurrence=names.slice(0,i).filter(name=>name===names[i]).length;
          return <button type="button" className="tm-strip-pick" key={names[i]+occurrence} data-dragging={isMoving}
            aria-pressed={i===current} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+Home Alt+End"
            aria-label={t('Xem ảnh')+' '+(i+1)} aria-invalid={failedItem || undefined}
            style={{transform:'translateX('+offset(i)+'px)'+(isMoving?' translateY(-5px) scale(1.06)':'')}}
            onPointerDown={e=>begin(e,i)} onPointerMove={slide} onPointerUp={e=>finish(e,true)}
            onPointerCancel={e=>finish(e,false)} onLostPointerCapture={e=>finish(e,false)}
            onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()}
            onKeyDown={e=>keydown(e,i)}
            onClick={event=>{if(!suppressClick.current || !event.detail)select(i);suppressClick.current=false}}>
            {failedItem?<CircleAlert size={22}/>:<PhotoPreview file={file}/>}
            <span aria-hidden="true">{order+1}</span>
          </button>;
        })}
        {count<5 && <button type="button" className="tm-strip-add" aria-label={t('Thêm ảnh')} title={t('Thêm ảnh')} onClick={add}><Plus size={22}/></button>}
      </div>
      <div className="tm-album-sort">
        <span id={hint}><GripHorizontal size={17}/>{en?'Drag to reorder':'Kéo ảnh để sắp xếp'}</span>
        <button type="button" title={earlier} aria-label={earlier} disabled={selected===0} onClick={()=>reorder(selected,selected-1)}><ArrowLeft size={17}/></button>
        <button type="button" title={later} aria-label={later} disabled={selected===count-1} onClick={()=>reorder(selected,selected+1)}><ArrowRight size={17}/></button>
      </div>
    </div>}
  </>;
}
