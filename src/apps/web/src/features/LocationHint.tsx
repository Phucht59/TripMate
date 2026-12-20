import type { NearbyArea } from './useMeetingSearch';
import { useTranslate } from '@/lib/language';
import { useEffect, useRef, useState } from 'react';
import { Image, LocateFixed, MapPin, X } from 'lucide-react';

type Hint = { photo?: File; label?: string; note?: string; approximate?: boolean };

async function readPhoto(photo:File){
  const {gps}=await import('exifr');
  const coords=await gps(photo);
  if(!coords) return;
  const {nearbyLabel}=await import('@/lib/vietnam');
  return nearbyLabel(coords.latitude,coords.longitude);
}

async function currentArea() {
  const fix=await new Promise<GeolocationPosition>((resolve,reject)=>
    navigator.geolocation.getCurrentPosition(resolve,reject,{maximumAge:30000,timeout:9000,enableHighAccuracy:true}));
  if (!Number.isFinite(fix.coords.accuracy)) return;
  const {nearbyLabel}=await import('@/lib/vietnam');
  const {latitude, longitude, accuracy}=fix.coords;
  const label=nearbyLabel(latitude,longitude,accuracy);
  if(!label)return;
  // Only the open picker needs an approximate centre, never the raw fix.
  const centre=accuracy<=200 ? {lat:Math.round(latitude*100)/100,lon:Math.round(longitude*100)/100} : null;
  return {label,centre};
}

// Only the local area label can enter the editable search. Typing, closing
// the picker or changing account unmounts this control and discards late fixes.
// Both pickers key it by browse mode so opening the directory also retires
// the previous request without preventing a fresh tap from the directory.
export function NearbySearch({suggest}:{suggest:(label:string, centre:NearbyArea | null)=>void}) {
  const t=useTranslate();
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  async function locate(button:HTMLButtonElement, pointer:boolean) {
    const started=performance.now();
    // A late fix can replace the venue under a finger before click. Retire
    // this request as soon as the reader chooses another picker control.
    const panel=button.closest<HTMLElement>('.tm-action-menu-panel, .tm-attachment-sheet');
    const intent=new AbortController();
    const interrupt=(event:Event)=>{
      if(!(event.target instanceof Element)||button.contains(event.target)||
        !event.target.closest('button,input'))return;
      intent.abort();
      setBusy(false);
    };
    const options={capture:true,signal:intent.signal};
    panel?.addEventListener('pointerdown',interrupt,options);
    panel?.addEventListener('focusin',interrupt,options);
    const active=()=>!intent.signal.aborted && button.isConnected && button.closest('details')?.open !== false;
    setBusy(true);
    setNote('');
    try {
      const area=await currentArea();
      if(!active())return;
      if(area){
        // A cached fix can shrink the picker between two taps, making the
        // second one dismiss it or select a different control. Keep the
        // original target until the repeat window ends. Typing still wins.
        const remaining=350-(performance.now()-started);
        if(pointer && remaining>0){
          await new Promise(resolve=>window.setTimeout(resolve,remaining));
          if(!active())return;
        }
        intent.abort();
        suggest(area.label,area.centre);
      }
      else setNote('Không xác định được khu vực. Bạn có thể tự ghi tên nơi đến.');
    } catch(error) {
      if(active())setNote((error as GeolocationPositionError)?.code===1 ?
        'Bạn chưa cho phép định vị. Hãy nhập tên hoặc địa chỉ.' :
        'Chưa lấy được vị trí. Bạn có thể thử lại hoặc tự nhập.');
    } finally {
      if(active())setBusy(false);
      intent.abort();
    }
  }
  return <>
    <button type="button" className="tm-nearby-search" aria-disabled={busy} onClick={event=>{
      event.stopPropagation();
      // WebKit may otherwise route Escape to the enclosing post dialog.
      event.currentTarget.focus({preventScroll:true});
      if(!busy)void locate(event.currentTarget,event.detail>0);
    }}>
      <LocateFixed size={17} aria-hidden="true"/>
      <span>{busy?t('Đang tìm vị trí…'):t('Tìm khu vực gần tôi')}
        <small>{t('Chỉ gợi ý tên, không gửi tọa độ.')}</small>
      </span>
    </button>
    {note && <small role="status">{t(note)}</small>}
  </>;
}

export function LocationHint({photo, choose}:{photo?:File;choose:(place:string)=>void}){
  const t = useTranslate();
  const [hint,setHint]=useState<Hint>();
  const [checking,setChecking]=useState<{photo?:File}>();
  const busy=checking && checking.photo===photo;
  const request=useRef({id:0});
  // A fast GPS or EXIF result can put the consent action directly under
  // the next tap. WebKit and Firefox may report two single clicks.
  const lastPress=useRef<{x:number;y:number;at:number;button:HTMLButtonElement} | null>(null);
  function repeatedPress(event:React.MouseEvent<HTMLButtonElement>) {
    const last=lastPress.current;
    const at=performance.now();
    if(last && last.button!==event.currentTarget && event.detail>0 &&
      at-last.at<350 && Math.hypot(last.x-event.clientX,last.y-event.clientY)<24) {
      last.at=at;
      return true;
    }
    lastPress.current=event.detail ? {x:event.clientX,y:event.clientY,at,button:event.currentTarget} : null;
    return false;
  }
  useEffect(()=>{
    const token=request.current;
    return ()=>{ token.id++; };
  },[photo]);

  async function locatePhoto(file:File){
    const id=++request.current.id;
    setChecking({photo:file});
    const label=await readPhoto(file).catch(()=>undefined);
    if(id!==request.current.id) return;
    setChecking(undefined);
    setHint({photo:file,label,note:label?undefined:'Không xác định được khu vực. Bạn có thể tự ghi tên nơi đến.'});
  }

  async function locate(){
    const id=++request.current.id;
    setChecking({photo});
    try {
      const area=await currentArea();
      if(id===request.current.id) setHint(area ? {label:area.label,approximate:area.centre===null} : {note:'Không xác định được khu vực. Bạn có thể tự ghi tên nơi đến.'});
    } catch(error) {
      if(id===request.current.id) setHint({note:(error as GeolocationPositionError)?.code===1?
        'Bạn chưa cho phép định vị. Vẫn có thể đăng ảnh.':'Chưa lấy được vị trí. Bạn có thể thử lại hoặc tự nhập.'});
    } finally {
      if(id===request.current.id) setChecking(undefined);
    }
  }
  const current=hint?.photo && hint.photo!==photo?undefined:hint;
  return <div className="tm-location-hint">
    {current?.label ? <>
      <button key="confirm" type="button" className="tm-inline-action" onClick={event=>{
        if(!repeatedPress(event))choose(current.label!);
      }}>
        <MapPin size={17}/><span><small>{current.photo?t("Gần nơi chụp ảnh"):current.approximate?t("Khu vực gần đúng"):t("Gần bạn")} {t("· Chạm để thêm")}</small>{current.label}</span>
      </button>
      <button key="dismiss" type="button" className="tm-icon-button" onClick={event=>{if(!repeatedPress(event))setHint(undefined);}} aria-label={t("Bỏ gợi ý vị trí")}><X size={16}/></button>
    </> : <>
      {photo && <button type="button" className="tm-inline-action" disabled={busy} onClick={event=>{if(!repeatedPress(event))void locatePhoto(photo);}}>
        <Image size={17}/>{t("Đọc vị trí từ ảnh đầu tiên")}
      </button>}
      <button type="button" className="tm-inline-action" disabled={busy} onClick={event=>{if(!repeatedPress(event))void locate();}}>
        <LocateFixed size={17}/>{busy?t("Đang tìm vị trí…"):t("Dùng vị trí hiện tại")}
      </button>
    </>}
    {current?.note && <small role="status">{t(current.note)}</small>}
  </div>;
}
