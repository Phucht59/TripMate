import {lazy,Suspense,useMemo,useRef,useState} from 'react';
import {Download,PenLine,Check} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {useSession} from '@/lib/session';
import './postcard.css';

import {PlaceCheckIn} from './PlaceCheckIn';
import {CardSurface} from './CardSurface';
import {inks,type CardPlace} from './postcardArt';
import {initialCard} from './postcardScene';
const Studio=lazy(()=>import('./PostcardStudio').then(m=>({default:m.PostcardStudio})));
export function Postcard(place:CardPlace){
  const [studio,open]=useState(false);
  const [editing,start]=useState(false);
  const {destination,placeId,category}=place;
  const en=useLanguage(s=>s.language==='en');
  const signed=useSession(s=>!!(s.verified && s.user));
  const [tone,choose]=useState(()=>category==='Văn hóa'?0:1);
  const [message,write]=useState('');
  const [error,setError]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [ready,setReady]=useState(false);
  const colors=en?['Amber','Lagoon','Twilight']:['Nắng chiều','Biển xanh','Chạng vạng'];
  const art=useMemo(()=>initialCard(place,tone,message,en),[place,tone,message,en]);
  function download(){
    if(!canvas.current)return;
    const link=document.createElement('a');
    try{
      setError(false);
      link.download='TripMate-'+placeId+'.png';
      link.href=canvas.current.toDataURL('image/png');
      link.click();
    }catch{setError(true)}
  }
  return <div className="tm-place-postcard">
    <h2>{en?'A postcard from ':'Bưu thiếp từ '}{destination}</h2>
    <CardSurface place={place} art={art} canvas={canvas} ready={setReady}/>
    {!editing?<button type="button" className="tm-button tm-primary tm-start-card" onClick={()=>start(true)}>
      <PenLine size={17}/>{en?'Make a postcard':'Tạo bưu thiếp'}
    </button>:<div className="tm-postcard-edit">
      <label><PenLine size={17}/><input type="text" autoComplete="off" maxLength={42}
        aria-label={en?'Your message':'Lời nhắn trên bưu thiếp'} placeholder={en?'Write a message…':'Viết vài dòng gửi bạn…'}
        value={message} onChange={event=>write(event.target.value)}/></label>
      <div>{colors.map((color,i)=><button type="button" key={i} title={color} aria-label={color} aria-pressed={tone===i} onClick={()=>{if(tone!==i){setReady(false);choose(i)}}}>
        <span style={{background:'linear-gradient(155deg,'+inks[i][0]+' 48%,'+inks[i][5]+' 49%)'}}>{tone===i && <Check size={17}/>}</span>
      </button>)}
      <button className="tm-print-postcard" disabled={!ready} type="button" onClick={download}><Download size={18}/>{en?'Save image':'Tải ảnh'}</button></div>
      {signed?<PlaceCheckIn place={{...place,id:placeId}} initial={art}/>:<button type="button" className="tm-design-print" onClick={()=>open(true)}><PenLine size={17}/>{en?'Design your own':'Tự thiết kế'}</button>}
      {studio && <Suspense fallback={<small>…</small>}><Studio initial={art} place={place} close={()=>open(false)}/></Suspense>}
      <small>{en?'Check in to save both sides in your profile.':'Check-in để lưu cả hai mặt vào Hồ sơ.'}</small>
      {error && <span role="alert">{en?'Couldn’t save. Please try again.':'Chưa thể tải ảnh. Vui lòng thử lại.'}</span>}
    </div>}
  </div>;
}
