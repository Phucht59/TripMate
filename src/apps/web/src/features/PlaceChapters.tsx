import {Children,isValidElement,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ActionMenu} from '@/components/tripmate/ActionMenu';
import {LayoutGrid,Mail,Ellipsis, BookOpen, Camera, ChevronLeft, ChevronRight, ChevronDown, CircleHelp, Compass, List, MessageSquareText, NotebookText, Star, ZoomIn, ZoomOut, Check} from 'lucide-react';
import catalogImages from './catalog-images.json';
import {Modal} from '@/components/tripmate/Controls';
import {useLanguage,useTranslate} from '@/lib/language';

export const chapters={
  postcard:['Bưu thiếp',Mail],intro:['Giới thiệu',Compass],photos:['Ảnh',Camera],stories:['Bài viết',NotebookText],
  experiences:['Ăn & chơi',Compass],guide:['Cẩm nang',BookOpen],
  reviews:['Đánh giá',Star],questions:['Hỏi đáp',CircleHelp],practical:['Trước khi đi',MessageSquareText]
} as const;
type Chapter=keyof typeof chapters;

// Use the resolved sticky offset, including the device's safe area.
function stickyInset(bar:HTMLElement){
  return parseFloat(getComputedStyle(bar).top)||0;
}

function align(target:HTMLElement,bar:HTMLElement){
  const gap=stickyInset(bar)+(target.id==='intro'?0:bar.getBoundingClientRect().height+14);
  const top=scrollY+target.getBoundingClientRect().top-gap;
  // Sparse places can end less than a viewport below the selected chapter.
  // Reserve only the space a jump needs, then release it as details expand.
  const reader=bar.parentElement;
  if(reader){
    const prior=parseFloat(reader.style.getPropertyValue('--tm-chapter-tail')) || 0;
    const needed=(target.id==='practical'||target.id==='postcard')?Math.max(0,Math.ceil(top+innerHeight-document.documentElement.scrollHeight+prior)):0;
    if(needed!==prior)reader.style.setProperty('--tm-chapter-tail',needed+'px');
  }
  window.scrollTo({top,behavior:'instant'});
}

export function revealChapter(id:string){
  const target=document.getElementById(id);
  const bar=target?.closest('.tm-reading-body')?.querySelector<HTMLElement>('.tm-place-index');
  if(!target || !bar)return;
  target.focus({preventScroll:true});
  bar.dispatchEvent(new CustomEvent('chapterjump',{detail:target}));
}

// Links into the existing reader. Only offer chapters the reader can reach.
export function PlaceShortcuts({name,thumb,album,experiences}:{
  name:string;thumb:string;album:()=>void;experiences?:string;
}){
  const t=useTranslate();
  const jump=(id:Chapter)=>requestAnimationFrame(()=>revealChapter(id));
  return <ActionMenu label={t('Thao tác với')+' '+name} className="tm-place-shortcuts"
    trigger={<Ellipsis aria-hidden="true" size={22}/>}>
    <div className="tm-shortcut-title"><img alt="" src={thumb}/><strong>{name}</strong></div>
    <button type="button" onClick={album}><Camera size={19}/>{t('Xem ảnh')}</button>
    {experiences && <button type="button" onClick={()=>jump('experiences')}><Compass size={19}/>{t(experiences)}</button>}
    <button type="button" onClick={()=>jump('practical')}><MessageSquareText size={19}/>{t('Trước khi đi')}</button>
  </ActionMenu>;
}

type IndexProps={name:string;experienceTitle:string;album?:(()=>void);children:ReactNode;ready:boolean;sparse:boolean;checking?:boolean};

export function PlaceChapters({name,children,album,experienceTitle,ready,sparse,checking}:IndexProps){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const [current,setCurrent]=useState('intro');
  const en=useLanguage(s=>s.language==='en');
  const chapterTitle=(id:Chapter)=>id==='postcard'?(en?'Postcard':'Bưu thiếp'):t(id==='experiences'?experienceTitle:chapters[id][0]);
  const ref=useRef<HTMLElement>(null);
  const drag=useRef<number>(0);
  const anchor=useRef<HTMLElement|null>(null);
  const pending=useRef<{id:string;index:number}|null>(null);
  const previous=useRef<string[]>([]);
  // Read the actual permitted sections. Empty and withdrawn chapters have no tab.
  const sections=Children.toArray(children).filter(child=>isValidElement<{id:Chapter}>(child));
  // Lead with the local editor's note and a short, dependable planning
  // section. Keep the same order in the index, in the sheet and in the DOM.
  const experience=sections.findIndex(child=>child.props.id==='experiences');
  if(experience>0)sections.unshift(...sections.splice(experience,1));
  if(sparse){
    const practical=sections.findIndex(child=>child.props.id==='practical');
    const insert=sections.findIndex(child=>['guide','reviews','questions'].includes(child.props.id));
    if(insert>=0 && practical>insert)sections.splice(insert,0,...sections.splice(practical,1));
  }
  const ids=sections.map(child=>child.props.id);
  const keys:Chapter[]=album?['intro','photos',...ids]:['intro',...ids];
  const source=ids.join(' ');
  useLayoutEffect(()=>{
    const bar=ref.current;
    if(!bar)return;
    const sections=bar.nextElementSibling!;
    const targets=[...sections.querySelectorAll<HTMLElement>(':scope>section[id]')];
    // Hide a withdrawn section immediately. If the reader jumped to it,
    // preserve only its ordinal during the permission check, never its text.
    const old=anchor.current;
    if(old && !old.isConnected){
      const index=previous.current.indexOf(old.id);
      if(index>=0 && document.activeElement===document.body)pending.current={id:old.id,index};
      anchor.current=null;
    }
    previous.current=targets.map(node=>node.id);
    if(pending.current && !checking){
      const {id,index}=pending.current;
      pending.current=null;
      if(document.activeElement===document.body){
        const next=targets.find(node=>node.id===id)??targets[Math.min(index,targets.length-1)];
        if(next){
          next.focus({preventScroll:true});
          anchor.current=next;
        }else bar.querySelector('button')?.focus({preventScroll:true});
      }
    }
    let frame=0;
    function update(){
      frame=0;
      const inset=stickyInset(bar!);
      const y=inset+bar!.getBoundingClientRect().height+16;
      const last=targets.at(-1);
      const end=scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-2;
      const pinned=anchor.current;
      if(pinned?.isConnected){
        const at=pinned.getBoundingClientRect().top;
        if(Math.abs(at-y+2)<3 || (end && at>=y-3) || pinned.id==='intro' && (scrollY<2 || Math.abs(at-inset)<3)){
          setCurrent(pinned.closest('section[id]')?.id??'intro');return;
        }
      }
      anchor.current=null;
      const active=end?last:targets.filter(el=>el.getBoundingClientRect().top<=y).at(-1);
      setCurrent(active?.id??'intro');
    }
    function scroll(){if(!frame)frame=requestAnimationFrame(update)}
    const edge=()=>{
      bar.toggleAttribute('data-more',bar.scrollLeft+bar.clientWidth<bar.scrollWidth-2);
      bar.toggleAttribute('data-earlier',bar.scrollLeft>2);
    };
    function realign(){
      edge();
      if(anchor.current?.isConnected)align(anchor.current,bar!);
      update();
    }
    function jump(event:Event){
      pending.current=null;
      anchor.current=(event as CustomEvent<HTMLElement>).detail;
      realign();
    }
    const abandon=()=>{pending.current=null};
    const gestures=['wheel','pointerdown','keydown'] as const;
    for(const type of gestures)window.addEventListener(type,abandon,{passive:true});
    const observer=new ResizeObserver(realign);
    for(const node of [bar,sections,document.getElementById('intro'),...targets])if(node)observer.observe(node);
    realign();
    bar.addEventListener('scroll',edge,{passive:true});
    bar.addEventListener('chapterjump',jump);
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('resize',realign);
    return ()=>{
      for(const type of gestures)window.removeEventListener(type,abandon);
      bar.removeEventListener('scroll',edge);
      cancelAnimationFrame(frame);observer.disconnect();bar.removeEventListener('chapterjump',jump);
      window.removeEventListener('scroll',scroll);window.removeEventListener('resize',realign);
    };
  },[source,checking]);
  useLayoutEffect(()=>{
    const bar=ref.current;
    const selected=bar?.querySelector<HTMLElement>(':scope>button[aria-current]');
    if(!bar)return;
    if(!selected){bar.scrollLeft=0;return}
    const left=selected.offsetLeft, right=left+selected.offsetWidth;
    const menu=bar.firstElementChild?.clientWidth??0;
    if(bar.scrollWidth>bar.clientWidth && matchMedia('(max-width:767px)').matches){
      bar.scrollLeft=left-menu-16;
      return;
    }
    if(left<bar.scrollLeft+menu+8)bar.scrollLeft=left-menu-12;
    else if(right>bar.scrollLeft+bar.clientWidth-8)bar.scrollLeft=right-bar.clientWidth+12;
  },[current,source]);
  function choose(id:Chapter){
    setOpen(false);
    if(id==='photos')album?.();
    else requestAnimationFrame(()=>revealChapter(id));
  }
  return <><nav ref={ref} className="tm-place-index" aria-label={t('Nội dung địa điểm')}>
    <button type="button" aria-haspopup="dialog" title={t('Mục lục')} aria-label={t('Mục lục')} onClick={()=>setOpen(true)}><List size={19} aria-hidden="true"/><span>{t('Mục lục')}</span><ChevronDown size={15} aria-hidden="true"/></button>
    {ids.map(id=><button key={id} type="button"
      data-chapter={id} aria-current={id===current?'location':undefined} onClick={()=>choose(id)}>{chapterTitle(id)}</button>)}
    {open && <Modal sheet title={name} className="tm-chapter-sheet" close={()=>setOpen(false)}>
      <div className="tm-chapter-links" onTouchStart={e=>{drag.current=e.touches[0].clientY}}
        onTouchEnd={e=>{if(e.changedTouches[0].clientY-drag.current>90 && !e.currentTarget.parentElement?.scrollTop)setOpen(false)}}>
        {keys.map(id=>{const [,Icon]=chapters[id];return <button type="button" key={id}
          aria-current={current===id?'location':undefined} onClick={()=>choose(id)}>
          <Icon size={20}/>{chapterTitle(id)}{current===id && <Check size={18}/>}</button>})}
      </div>
    </Modal>}
  </nav>
    <div className="tm-place-sections" aria-busy={!ready}>{sections}</div>
  </>;
}

export type EditorialPhoto={
  id:string;src:string;thumb:string;caption:string;scope:'here'|'area';noteId?:string;
  credit:{title:string;author:string;license:string;url:string;licenseUrl?:string};
};
export function PlacePhoto({name,photos,selected,close,choose,loaded,startGrid}:{
  startGrid?:boolean;name:string;photos:EditorialPhoto[];selected:string;close:()=>void;choose:(id:string)=>void;loaded:(id:string)=>void;
}){
  const t=useTranslate();
  const [grid,setGrid]=useState(!!startGrid && photos.length>1);
  const [zoom,setZoom]=useState(false);
  const viewer=useRef<HTMLButtonElement>(null);
  const [error,setError]=useState<string>();
  const touch=useRef<{x:number;y:number}>(undefined);
  const frame=useRef<HTMLDivElement>(null);
  const index=Math.max(0,photos.findIndex(item=>item.id===selected));
  const image=photos[index];
  const {credit}=image;
  function move(by:number){
    if(grid){setGrid(false);requestAnimationFrame(()=>viewer.current?.focus({preventScroll:true}))}
    if(photos.length<2)return;
    setZoom(false);setError(undefined);
    choose(photos[(index+by+photos.length)%photos.length].id);
  }
  const [width,height]=(catalogImages as Record<string,number[]>)[image.src]??[3,2];
  const tap=useRef({x:.5,y:.5});
  function toggle(x=.5,y=.5){
    tap.current={x,y};
    setZoom(!zoom);
  }
  useLayoutEffect(()=>{
    const el=frame.current;
    if(!el)return;
    if(!zoom){el.scrollTo(0,0);return}
    const {x,y}=tap.current;
    el.scrollTo({left:x*el.scrollWidth-el.clientWidth/2,top:y*el.scrollHeight-el.clientHeight/2,behavior:'instant'});
  },[zoom]);
  return <Modal title={name} wide className="tm-place-lightbox" close={close}
    onKeyDown={event=>{
      if(grid || zoom || !['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();move(event.key==='ArrowLeft'?-1:1);
    }}
    headerAction={<>
      {photos.length>1 && <button className="tm-icon-button" type="button" ref={viewer}
        aria-pressed={grid} aria-label={t('Tất cả ảnh')} onClick={()=>{setZoom(false);setGrid(!grid)}}>
        <LayoutGrid size={20}/>
      </button>}
      {!grid && error!==image.id && <button className="tm-icon-button" type="button" aria-label={t(zoom?'Thu nhỏ':'Phóng to')} onClick={()=>toggle()}>
      {zoom?<ZoomOut/>:<ZoomIn/>}</button>}</>}>
    {grid?<div className="tm-photo-collection">
      {(['here','area'] as const).map(scope=>{
        const group=photos.filter(photo=>photo.scope===scope);
        return !!group.length && <section key={scope}>
          <h3>{t(scope==='area'?'Quanh khu vực':'Ảnh tại đây')} <small>{group.length}</small></h3>
          <div>{group.map(photo=><button type="button" key={photo.id} aria-current={image.id===photo.id || undefined}
            onClick={()=>move(photos.indexOf(photo)-index)}>
            <img alt="" src={photo.thumb} loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>
            <span>{photo.caption}</span>
          </button>)}</div>
        </section>
      })}
    </div>:<>
    <div className="tm-full-frame" ref={frame} data-zoom={zoom} tabIndex={zoom?0:undefined}
      style={{aspectRatio:width+'/'+height}} data-portrait={height>width}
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
        <img key={image.id} src={image.src} width={width} height={height} alt={image.caption} onLoad={()=>{if(image.scope==='here')loaded(image.id)}} onClick={event=>{
          const rect=event.currentTarget.getBoundingClientRect();
          const factor=Math.min(rect.width/width,rect.height/height);
          toggle(.5+(event.clientX-rect.left-rect.width/2)/(factor*width),.5+(event.clientY-rect.top-rect.height/2)/(factor*height));
        }} onError={()=>setError(image.id)}/>}
    </div>
    {photos.length>1 && <div className="tm-album-strip">
      {photos.map((photo,i)=>Math.abs(i-index)<=3 && <button key={photo.id} type="button" aria-label={photo.caption}
        aria-pressed={i===index} onClick={()=>move(i-index)}><img src={photo.thumb} alt=""/></button>)}
    </div>}
    <div className="tm-album-footer">
      {photos.length>1 && <button className="tm-icon-button" aria-label={t('Ảnh trước')} onClick={()=>move(-1)}><ChevronLeft/></button>}
      <div aria-live="polite">
        {(photos.length>1 || image.caption.trim()!==name.trim()) &&
          <strong>{photos.length>1 && (index+1)+' / '+photos.length+' · '}{image.caption}</strong>}
        <small>{t(image.scope==='area'?'Quanh khu vực':'Ảnh tại đây')} · <a href={credit.url} target="_blank" rel="noopener noreferrer">{credit.author} ↗</a>
          {' · '}{credit.licenseUrl?<a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">{credit.license}</a>:credit.license}</small>
      </div>
      {photos.length>1 && <button className="tm-icon-button" aria-label={t('Ảnh tiếp theo')} onClick={()=>move(1)}><ChevronRight/></button>}
    </div>
    </>}
  </Modal>;
}
