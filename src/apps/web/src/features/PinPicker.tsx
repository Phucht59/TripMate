import { useLayoutEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react';
import { Message, Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { fromPixel, mercator, useStreetTiles } from './streetTiles';
import { parsePin, searchPlaces } from './StopSearch';
import type { Point } from './driving';

type Selection={point:Point;label?:string};
type Gesture={id:number;startX:number;startY:number;dragPin:boolean;origin:Point;moved:boolean};

export function PinPicker({initial,anchor,title,close,accept,stale,pending,noteError,retryNote,initialQuery,rememberQuery}:{
  initialQuery?:string;rememberQuery?:(query:string)=>void;
  stale?:boolean;pending?:boolean;noteError?:Error;retryNote?:()=>void;
  initial?:Point;anchor?:Point;title?:string;close:()=>void;accept:(selection:Selection)=>void;
}){
  const t=useTranslate();
  const [center,setCenter]=useState<Point>(initial??anchor??[16.3,106.5]);
  const [zoom,setZoom]=useState(initial?16:anchor?14:5);
  const [pin,setPin]=useState<Selection|undefined>(initial?{point:initial}:undefined);
  const [query,setQuery]=useState(initialQuery??'');
  const [results,setResults]=useState<Selection[]>();
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const searchId=useRef(0);
  const confirm=useRef<HTMLButtonElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const gesture=useRef<Gesture|undefined>(undefined);
  const [{w,h},resize]=useState({w:0,h:0});
  useLayoutEffect(()=>{
    const el=canvas.current!;
    const observer=new ResizeObserver(()=>resize({w:el.clientWidth,h:el.clientHeight}));
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  const scale=256*2**zoom/360;
  const {tiles,preview,retry}=useStreetTiles(true,center[1]-w/2/scale,mercator(center[0])+h/2/scale,scale,w,h);
  useLayoutEffect(()=>{
    const el=canvas.current!;
    const ctx=el.getContext('2d');
    if(!ctx || !w || !h)return;
    el.width=w;el.height=h;
    for(const tile of tiles??preview??[])ctx.drawImage(tile.image,Math.round(tile.x),Math.round(tile.y),256,256);
  },[w,h,tiles,preview]);
  const x=pin?w/2+((pin.point[1]-center[1]+540)%360-180)*scale:0;
  const y=pin?h/2+(mercator(center[0])-mercator(pin.point[0]))*scale:0;
  const select=(item:Selection)=>{
    searchId.current++;
    setBusy(false);
    setCenter(item.point);setZoom(16);setPin(item);
    setResults(undefined);setQuery('');setFailed(false);
    requestAnimationFrame(()=>confirm.current?.focus({preventScroll:true}));
  };
  const rounded=pin?.point.map(n=>Number(n.toFixed(6)));
  const search=async()=>{
    const id=++searchId.current;
    setFailed(false);setResults(undefined);
    const point=parsePin(query);
    if(point){select({point});return;}
    setBusy(true);
    try{
      const items=await searchPlaces(query.trim());
      if(searchId.current===id)setResults(items);
    }catch{if(searchId.current===id)setFailed(true);}
    finally{if(searchId.current===id)setBusy(false);}
  };
  function changeZoom(delta:number){
    if(pin && x>=0 && y>=0 && x<=w && y<=h)setCenter(pin.point);
    setZoom(zoom+delta);
  }
  return <Modal title={t(title?'Di chuyển ghim':'Chọn trên bản đồ')} className="tm-picker" close={close}
    onKeyDown={event=>{
      if(event.key!=='Escape' || event.nativeEvent.isComposing)return;
      event.preventDefault();event.stopPropagation();
      if(!event.repeat)close();
    }}
    footer={<>
      <button type="button" className="tm-button" onClick={close}>{t('Hủy')}</button>
      <button ref={confirm} type="button" className="tm-button tm-primary" disabled={stale || pending || busy || !!query.trim() || !hasCoordinates(rounded)}
        onClick={()=>{if(pin && !busy && !query.trim() && hasCoordinates(rounded))accept({...pin,point:rounded});}}>{t('Dùng vị trí này')}</button>
    </>}>
    {stale ? <small role="alert">{t('Ngày hoặc hoạt động đã thay đổi. Hãy mở lại bản đồ từ lịch mới.')}</small> :
      pending && <Message loading={!noteError} error={noteError} retry={retryNote}/>}
    <form className="tm-pin-search" onSubmit={e=>{e.preventDefault();void search();}}>
      <input type="search" maxLength={120} placeholder={t('Tên, địa chỉ hoặc tọa độ')} aria-label={t('Tìm trên bản đồ')} value={query}
        onChange={e=>{setQuery(e.target.value);rememberQuery?.(e.target.value);searchId.current++;setResults(undefined);setFailed(false);setBusy(false);}}/>
      <button type="submit" className="tm-icon-button" aria-label={t('Tìm tọa độ')} disabled={!query.trim() || busy}><Search size={19}/></button>
    </form>
    {busy || failed || results?.length===0 ? <small role="status">{t(busy?'Đang tìm…':failed?'Không thể tìm lúc này. Thử lại hoặc nhập tọa độ.':'Không tìm thấy. Thêm tên thành phố hoặc nhập tọa độ.')}</small>:null}
    {!!results?.length && <div className="tm-pin-results">
      <span role="status" className="sr-only">{results.length} {document.documentElement.lang==='en'?'matches':'kết quả'}</span>
      {results.map((item,i)=>{
        const [name,...address]=item.label!.split(', ');
        return <button className="tm-stop-match" type="button" key={i} onClick={()=>select(item)}>
          <MapPin size={18} aria-hidden="true"/><span><strong>{name}</strong>
          {!!address.length && <small>{address.join(', ')}</small>}</span>
        </button>;
      })}
    </div>}
    <div className="tm-picker-map" data-ready={!!tiles?.length}
      onPointerDown={e=>{
        if(!e.isPrimary || e.button!==0 || !(e.target instanceof Element))return;
        const dragPin=!!e.target.closest('.tm-drop-pin');
        if(!dragPin && e.target!==canvas.current)return;
        gesture.current={id:e.pointerId,startX:e.clientX,startY:e.clientY,dragPin,origin:dragPin && pin?pin.point:center,moved:false};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const g=gesture.current;
        if(!g || g.id!==e.pointerId)return;
        const dx=e.clientX-g.startX,dy=e.clientY-g.startY;
        if(!g.moved && Math.hypot(dx,dy)<5)return;
        g.moved=true;
        if(g.dragPin)setPin({point:fromPixel(g.origin,dx,dy,scale)});
        else setCenter(fromPixel(g.origin,-dx,-dy,scale));
      }}
      onPointerUp={e=>{
        const g=gesture.current;
        if(g?.id!==e.pointerId)return;
        if(!g.dragPin && !g.moved){
          const box=e.currentTarget.getBoundingClientRect();
          setPin({point:fromPixel(center,e.clientX-box.left-w/2,e.clientY-box.top-h/2,scale)});
        }
        gesture.current=undefined;
      }}
      onLostPointerCapture={()=>{gesture.current=undefined;}}>
      <canvas ref={canvas} aria-hidden="true"/>
      {!tiles && !preview && <small>{t('Đang tải bản đồ…')}</small>}
      {tiles && !tiles.length && <button type="button" className="tm-button" onClick={retry}>{t('Tải lại bản đồ')}</button>}
      {pin && <button type="button" className="tm-drop-pin" aria-label={t('Di chuyển ghim')}
        style={{left:x,top:y}} onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return;
          e.preventDefault();
          const step=e.shiftKey?20:2;
          const point=fromPixel(pin.point,e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,
            e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0,scale);
          setPin({point});
          if(x<28 || x>w-28 || y<50 || y>h-24)setCenter(point);
        }}><MapPin size={42} fill="currentColor" stroke="white" strokeWidth={1.6}/></button>}
      <div className="tm-picker-controls">
        <button type="button" aria-label={t('Phóng to')} disabled={zoom>=19} onClick={()=>changeZoom(1)}><Plus size={19}/></button>
        <button type="button" aria-label={t('Thu nhỏ')} disabled={zoom<=3} onClick={()=>changeZoom(-1)}><Minus size={19}/></button>
        <button type="button" aria-label={t('Về vị trí đã chọn')} onClick={()=>pin?setCenter(pin.point):setPin({point:center})}><LocateFixed size={18}/></button>
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>
    <div className="tm-picker-caption">
      <strong>{pin?.label || title || t('Chạm để đặt ghim, kéo để chỉnh vị trí.')}</strong>
      <span>{rounded?.join(', ')}</span>
    </div>
    {!results?.length && (title || query.trim()) && <small>{t(query.trim()?'Chọn một kết quả hoặc xóa từ khóa để dùng ghim hiện tại.':'Tìm theo tên để đổi địa điểm. Kéo ghim để chỉnh tọa độ và giữ tên.')}</small>}
  </Modal>;
}
