import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {Download,PenLine,Check} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import './postcard.css';

import {inks,landscape,type CardPlace} from './postcardArt';
import {initialCard} from './postcardScene';
const Studio=lazy(()=>import('./PostcardStudio').then(m=>({default:m.PostcardStudio})));
export function Postcard(place:CardPlace){
  const [studio,open]=useState(false);
  const {name,destination,placeId,category}=place;
  const en=useLanguage(s=>s.language==='en');
  const [tone,choose]=useState(()=>category==='Văn hóa'?0:1);
  const [message,write]=useState('');
  const [error,setError]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [visible,setVisible]=useState(false);
  const [ready,setReady]=useState(false);
  const latest=useRef(message);
  // Only repaint the line of handwriting on each keystroke.
  const sign=useCallback((text:string)=>{
    const c=canvas.current?.getContext('2d');
    if(!c)return;
    c.fillStyle=inks[tone][7];
    c.fillRect(30,890,1170,94);
    c.fillStyle=inks[tone][6];
    c.font='italic 43px Georgia, serif';
    c.fillText(text.trim() || destination+' · Việt Nam',57,947,1130);
  },[tone,destination]);
  useEffect(()=>{
    const el=canvas.current;
    if(!el)return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect()}
    },{rootMargin:'420px'});
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  const colors=en?['Amber','Lagoon','Twilight']:['Nắng chiều','Biển xanh','Chạng vạng'];
  useEffect(()=>{
    const element=canvas.current;
    if(!element||!visible)return;
    let alive=true;
    function render(){
      if(!alive)return;
      const ctx=element?.getContext('2d');
      if(!ctx){setError(true);return}
      landscape(ctx,{name,destination,placeId,category},tone);
      sign(latest.current);
      setReady(true);
    }
    void document.fonts.load('79px Newsreader').then(render,render);
    return ()=>{alive=false};
  },[name,destination,placeId,category,tone,visible,sign]);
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
    <canvas width={1500} height={1000} ref={canvas} aria-label={[en?'Illustration':'Minh họa',name,colors[tone],message].filter(Boolean).join(' · ')} role="img"/>
    <div className="tm-postcard-edit">
      <label><PenLine size={17}/><input type="text" autoComplete="off" maxLength={42}
        aria-label={en?'Your message':'Lời nhắn trên bưu thiếp'} placeholder={en?'Write a message…':'Viết vài dòng gửi bạn…'}
        value={message} onChange={event=>{latest.current=event.target.value;write(latest.current);sign(latest.current)}}/></label>
      <div>{colors.map((color,i)=><button type="button" key={i} title={color} aria-label={color} aria-pressed={tone===i} onClick={()=>{if(tone!==i){setReady(false);choose(i)}}}>
        <span style={{background:'linear-gradient(155deg,'+inks[i][0]+' 48%,'+inks[i][5]+' 49%)'}}>{tone===i && <Check size={17}/>}</span>
      </button>)}
      <button className="tm-print-postcard" disabled={!ready} type="button" onClick={download}><Download size={18}/>{en?'Save image':'Tải ảnh'}</button></div>
      <button type="button" className="tm-design-print" onClick={()=>open(true)}><PenLine size={17}/>{en?'Design your own':'Tự thiết kế'}</button>
      {studio && <Suspense fallback={<small>…</small>}><Studio initial={initialCard(place,tone,message)} place={place} close={()=>open(false)}/></Suspense>}
      <small>{en?'Illustration · Created on this device':'Minh họa · Tạo ngay trên thiết bị của bạn'}</small>
      {error && <span role="alert">{en?'Couldn’t save. Please try again.':'Chưa thể tải ảnh. Vui lòng thử lại.'}</span>}
    </div>
  </div>;
}
