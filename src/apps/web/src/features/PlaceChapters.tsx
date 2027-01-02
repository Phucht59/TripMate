import {Children,isValidElement,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {canMove,motion} from '@/lib/motion';
import {ActionMenu} from '@/components/tripmate/ActionMenu';
import {LayoutGrid,Mail,Ellipsis, BookOpen, Camera, ChevronLeft, ChevronRight, CircleHelp, Compass, List, MessageSquareText, NotebookText, Star, ZoomIn, ZoomOut, Check} from 'lucide-react';
import catalogImages from './catalog-images.json';
import {Modal} from '@/components/tripmate/Controls';
import {useLanguage,useTranslate} from '@/lib/language';

export const chapters={
  postcard:['Bưu thiếp',Mail],intro:['Giới thiệu',Compass],photos:['Ảnh',Camera],stories:['Bài viết',NotebookText],
  experiences:['Ăn & chơi',Compass],guide:['Cẩm nang',BookOpen],
  reviews:['Đánh giá',Star],questions:['Hỏi đáp',CircleHelp],practical:['Trước khi đi',MessageSquareText]
} as const;
export type Chapter=keyof typeof chapters;

// Each entry identifies a destination state. A link to a chapter never needs
// another chapter to load, mount or calculate its height first.
export function PlaceShortcuts({name,thumb,album,experiences,jump}:{
  name:string;thumb:string;album:()=>void;experiences?:string;jump:(id:Chapter)=>void;
}){
  const t=useTranslate();
  return <ActionMenu label={t('Thao tác với')+' '+name} className="tm-place-shortcuts"
    trigger={<Ellipsis aria-hidden="true" size={22}/>}>
    <div className="tm-shortcut-title"><img alt="" src={thumb}/><strong>{name}</strong></div>
    <button type="button" onClick={album}><Camera size={19}/>{t('Xem ảnh')}</button>
    {experiences && <button type="button" onClick={()=>jump('experiences')}><Compass size={19}/>{t(experiences)}</button>}
    <button type="button" onClick={()=>jump('practical')}><MessageSquareText size={19}/>{t('Trước khi đi')}</button>
  </ActionMenu>;
}

type IndexProps={
  name:string;experienceTitle:string;album?:()=>void;children:ReactNode;
  active:Chapter;onSelect:(id:Chapter)=>void;focusId?:string;
};

export function PlaceChapters({name,children,album,experienceTitle,active,onSelect,focusId}:IndexProps){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const en=useLanguage(s=>s.language==='en');
  const chapterTitle=(id:Chapter)=>id==='postcard'?(en?'Postcard':'Bưu thiếp'):t(id==='experiences'?experienceTitle:chapters[id][0]);
  const ref=useRef<HTMLElement>(null);
  const drag=useRef<number>(0);
  const sections=Children.toArray(children).filter(child=>isValidElement<{id:Chapter}>(child));
  const ids=(['experiences','practical','postcard','stories','questions','reviews','guide'] as const)
    .filter(id=>sections.some(child=>child.props.id===id));
  const keys:Chapter[]=album?['intro','photos',...ids]:['intro',...ids];
  const source=ids.join(' ');
  const shown=sections.find(child=>child.props.id===active);
  const prior=useRef<Chapter | undefined>(undefined);
  const slide=useRef<Animation | undefined>(undefined);
  useLayoutEffect(()=>{
    const bar=ref.current;
    if(!bar)return;
    const edge=()=>{
      bar.toggleAttribute('data-more',bar.scrollLeft+bar.clientWidth<bar.scrollWidth-2);
      bar.toggleAttribute('data-earlier',bar.scrollLeft>2);
    };
    const selected=bar.querySelector<HTMLElement>(':scope>button[aria-current]');
    const reveal=()=>{
      const menu=bar.firstElementChild?.clientWidth??0;
      if(selected){
        const left=selected.offsetLeft, right=left+selected.offsetWidth;
        if(left<bar.scrollLeft+menu-1)bar.scrollLeft=left-menu;
        else if(right>bar.scrollLeft+bar.clientWidth+1)bar.scrollLeft=right-bar.clientWidth;
      }
      edge();
    };
    const observer=new ResizeObserver(reveal);
    observer.observe(bar);
    reveal();
    bar.addEventListener('scroll',edge,{passive:true});
    return ()=>{bar.removeEventListener('scroll',edge);observer.disconnect()};
  },[active,source,en]);
  useLayoutEffect(()=>{
    const bar=ref.current;
    const panel=bar?.nextElementSibling?.firstElementChild;
    if(!bar || !(panel instanceof HTMLElement))return;
    const last=prior.current;
    prior.current=active;
    if(last && last!==active && canMove()){
      const prev=bar.querySelector<HTMLElement>('[data-chapter="'+last+'"]');
      const next=bar.querySelector<HTMLElement>('[data-chapter="'+active+'"]');
      if(prev && next){
        const distance=prev.offsetLeft-next.offsetLeft+(prev.offsetWidth-next.offsetWidth)/2;
        // A contents-menu jump can skip several tabs. Avoid sweeping the
        // indicator across unrelated labels or outside the scroller.
        const dx=Math.sign(distance)*Math.min(Math.abs(distance),next.offsetWidth);
        slide.current?.cancel();
        slide.current=next.querySelector('.tm-chapter-rule')?.animate([
          {transform:'translateX('+dx+'px) scaleX(1.35)'},{transform:'none'}
        ],{id:'tm-place-marker',duration:motion.sheetMs,easing:motion.settle});
        panel.animate([{opacity:.28,transform:'translateX('+(dx>0?-13:13)+'px)'},{opacity:1,transform:'none'}],
          {id:'tm-place-panel',duration:motion.sheetMs,easing:motion.easing});
      }
    }
    if(!focusId || (!last && document.querySelector('dialog[open]')))return;
    const note=document.getElementById(focusId);
    const target=note && panel.contains(note)?note:panel;
    target.focus({preventScroll:true});
  },[active,focusId]);
  function choose(id:Chapter){
    setOpen(false);
    if(id==='photos')album?.();
    else onSelect(id);
  }
  return <><nav ref={ref} className="tm-place-index" aria-label={t('Nội dung địa điểm')}>
    <button type="button" aria-haspopup="dialog" title={t('Mục lục')} aria-label={en?'More sections':'Thêm mục'} onClick={()=>setOpen(true)}><List size={19} aria-hidden="true"/><span>{en?'More':'Thêm'}</span></button>
    {ids.map(id=>{const Icon=chapters[id][1];return <button key={id} type="button" id={'place-tab-'+id}
      data-chapter={id} aria-controls={active===id?id:undefined} aria-current={active===id?'location':undefined}
      onKeyDown={event=>{
        if(event.altKey || event.ctrlKey || event.metaKey)return;
        const buttons=Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button[data-chapter]')??[])
          .filter(button=>button.getClientRects().length);
        if(!buttons.length)return;
        const i=buttons.indexOf(event.currentTarget);
        const jump=event.key==='ArrowRight'?i+1:event.key==='ArrowLeft'?i-1:event.key==='Home'?0:event.key==='End'?buttons.length-1:null;
        if(jump===null)return;
        event.preventDefault();
        const button=buttons[(jump+buttons.length)%buttons.length];
        button.focus({preventScroll:true});
        button.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
      }}
      onClick={()=>choose(id)}><Icon size={18} aria-hidden="true"/>{chapterTitle(id)}<i className="tm-chapter-rule" aria-hidden="true"/></button>})}
    {open && <Modal sheet title={name} className="tm-chapter-sheet" close={()=>setOpen(false)}>
      <div className="tm-chapter-links" onTouchStart={e=>{drag.current=e.touches[0].clientY}}
        onTouchEnd={e=>{if(e.changedTouches[0].clientY-drag.current>90 && !e.currentTarget.parentElement?.scrollTop)setOpen(false)}}>
        {keys.map(id=>{const [,Icon]=chapters[id];return <button type="button" key={id}
          aria-current={active===id?'location':undefined} onClick={()=>choose(id)}>
          <Icon size={20}/>{chapterTitle(id)}{active===id && <Check size={18}/>}</button>})}
      </div>
    </Modal>}
  </nav>
    <div className="tm-place-sections" data-chapter={active} key={active}>{shown}</div>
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
