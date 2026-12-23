import {useEffect,useRef,useState} from 'react';
import {BookOpen, Camera, ChevronLeft, ChevronRight, ChevronDown, CircleHelp, Compass, List, MessageSquareText, NotebookText, Star, ZoomIn, ZoomOut, Check} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';

export const chapters={
  intro:['Giới thiệu',Compass],photos:['Ảnh',Camera],stories:['Bài viết',NotebookText],
  experiences:['Ăn & chơi',Compass],guide:['Cẩm nang',BookOpen],
  reviews:['Đánh giá',Star],questions:['Hỏi đáp',CircleHelp],practical:['Trước khi đi',MessageSquareText]
} as const;
type Chapter=keyof typeof chapters;

export function revealChapter(id:string){
  const target=document.getElementById(id);
  if(!target)return;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start',behavior:'instant'});
}

export function PlaceChapters({name,available,album,experienceTitle}:{name:string;experienceTitle:string;available:Partial<Record<Chapter,boolean>>;album:()=>void}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const [current,setCurrent]=useState('intro');
  const ref=useRef<HTMLElement>(null);
  const drag=useRef<number>(0);
  const keys=(Object.keys(chapters) as Chapter[]).filter(id=>available[id]);
  const source=keys.join(' ');
  useEffect(()=>{
    const bar=ref.current;
    if(!bar)return;
    const targets=source.split(' ').map(id=>document.getElementById(id)).filter(Boolean);
    let frame=0;
    function update(){
      frame=0;
      const y=(bar?.getBoundingClientRect().height??52)+110;
      const active=targets.filter(el=>el && el.getBoundingClientRect().top<y).at(-1);
      setCurrent(active?.id??'intro');
    }
    function scroll(){if(!frame)frame=requestAnimationFrame(update)}
    update();window.addEventListener('scroll',scroll,{passive:true});
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',scroll)};
  },[source]);
  function choose(id:Chapter){
    setOpen(false);
    if(id==='photos')album();
    else requestAnimationFrame(()=>revealChapter(id));
  }
  return <nav ref={ref} className="tm-place-index" aria-label={t('Nội dung địa điểm')}>
    <button type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}><List size={19}/>{t('Mục lục')}<ChevronDown size={15}/></button>
    {keys.filter(id=>id!=='photos' && id!=='intro').map(id=><button key={id} type="button"
      data-chapter={id} aria-current={id===current?'location':undefined} onClick={()=>choose(id)}>{t(id==='experiences'?experienceTitle:chapters[id][0])}</button>)}
    {open && <Modal sheet title={name} className="tm-chapter-sheet" close={()=>setOpen(false)}>
      <div className="tm-chapter-links" onTouchStart={e=>{drag.current=e.touches[0].clientY}}
        onTouchEnd={e=>{if(e.changedTouches[0].clientY-drag.current>90 && !e.currentTarget.parentElement?.scrollTop)setOpen(false)}}>
        {keys.map(id=>{const [label,Icon]=chapters[id];return <button type="button" key={id}
          aria-current={current===id?'location':undefined} onClick={()=>choose(id)}>
          <Icon size={20}/>{t(id==='experiences'?experienceTitle:label)}{current===id && <Check size={18}/>}</button>})}
      </div>
    </Modal>}
  </nav>;
}

export type EditorialPhoto={
  id:string;src:string;thumb:string;caption:string;scope:'here'|'area';noteId?:string;
  credit:{title:string;author:string;license:string;url:string;licenseUrl?:string};
};
export function PlacePhoto({name,photos,selected,close,choose}:{
  name:string;photos:EditorialPhoto[];selected:string;close:()=>void;choose:(id:string)=>void;
}){
  const t=useTranslate();
  const [zoom,setZoom]=useState(false);
  const [error,setError]=useState<string>();
  const touch=useRef<{x:number;y:number}>(undefined);
  const frame=useRef<HTMLDivElement>(null);
  const index=Math.max(0,photos.findIndex(item=>item.id===selected));
  const image=photos[index];
  const {credit}=image;
  function move(by:number){
    if(photos.length<2)return;
    setZoom(false);setError(undefined);
    choose(photos[(index+by+photos.length)%photos.length].id);
  }
  function toggle(){
    if(!zoom)requestAnimationFrame(()=>{
      const node=frame.current;
      if(node)node.scrollTo((node.scrollWidth-node.clientWidth)/2,(node.scrollHeight-node.clientHeight)/2);
    });
    setZoom(!zoom);
  }
  return <Modal title={name} wide className="tm-place-lightbox" close={close}
    onKeyDown={event=>{
      if(zoom || !['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();move(event.key==='ArrowLeft'?-1:1);
    }}
    headerAction={error!==image.id && <button className="tm-icon-button" type="button" aria-label={t(zoom?'Thu nhỏ':'Phóng to')} onClick={toggle}>
      {zoom?<ZoomOut/>:<ZoomIn/>}</button>}>
    <div className="tm-full-frame" ref={frame} data-zoom={zoom}
      onTouchStart={e=>{
        const point=e.touches[0];
        touch.current=!zoom && e.touches.length===1 && (window.visualViewport?.scale??1)===1?{x:point.clientX,y:point.clientY}:undefined;
      }}
      onTouchCancel={()=>{touch.current=undefined}}
      onTouchEnd={e=>{
        const start=touch.current;touch.current=undefined;
        if(!start || e.touches.length)return;
        const end=e.changedTouches[0],dx=end.clientX-start.x;
        if(Math.abs(dx)>55 && Math.abs(dx)>1.6*Math.abs(end.clientY-start.y))move(dx<0?1:-1);
      }}>
      {error===image.id?<button className="tm-button" onClick={()=>setError(undefined)}>{t('Thử lại')}</button>:
        <img key={image.id} src={image.src} alt={image.caption} onClick={toggle} onError={()=>setError(image.id)}/>}
    </div>
    <div className="tm-album-footer">
      {photos.length>1 && <button className="tm-icon-button" aria-label={t('Ảnh trước')} onClick={()=>move(-1)}><ChevronLeft/></button>}
      <div aria-live="polite">
        <strong>{photos.length>1 && (index+1)+' / '+photos.length+' · '}{image.caption}</strong>
        <small>{t(image.scope==='area'?'Quanh khu vực':'Ảnh tại đây')} · <a href={credit.url} target="_blank" rel="noopener noreferrer">{credit.author} ↗</a>
          {' · '}{credit.licenseUrl?<a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">{credit.license}</a>:credit.license}</small>
      </div>
      {photos.length>1 && <button className="tm-icon-button" aria-label={t('Ảnh tiếp theo')} onClick={()=>move(1)}><ChevronRight/></button>}
    </div>
  </Modal>;
}
