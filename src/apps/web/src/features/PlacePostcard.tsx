import {useCallback,useEffect,useRef,useState} from 'react';
import {Download,PenLine,Check} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import './postcard.css';

type Place={name:string;destination:string;placeId:string;category:string};
type Painter=CanvasRenderingContext2D;
// All three inks work with the same screen print. Draw at export size so
// neither font substitution nor a different crop changes the saved picture.
const inks=[
  ['#ffd296','#ffeabd','#ec602f','#e38559','#994239','#602936','#2e2332','#fff7dc'],
  ['#87d4d6','#fcf3bd','#ff7641','#74b3a8','#287d82','#155563','#0a3040','#fff9d9'],
  ['#1a2350','#c78499','#ffde99','#855786','#523b71','#302854','#191931','#fff3cd']
];
function landscape(c:Painter,place:Place,tone:number){
  const [sky,haze,sun,far,medium,near,ink,paper]=inks[tone];
  const coastal=/Hạ Long|Cát Bà|Bái Tử Long|Lan Hạ/i.test(place.name+' '+place.destination);
  const town=!coastal && (/Hội An|Huế|Hà Nội|Sài Gòn/.test(place.destination) || place.category==='Văn hóa');
  const at=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const draw=(color:string,d:string)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const line=(color:string,d:string,w:number)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(d))};
  let seed=Array.from(place.placeId).reduce((a,s)=>a+s.charCodeAt(0),1);
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  c.save();
  rect(0,0,1500,1000,paper);
  c.beginPath();c.rect(28,28,1444,743);c.clip();
  const wash=c.createLinearGradient(0,0,0,570);wash.addColorStop(0,sky);wash.addColorStop(1,haze);
  c.fillStyle=wash;c.fillRect(0,0,1500,800);
  at(1010,289,135,sun);
  if(tone===2)for(let i=0;i<55;i++)at(rand()*1500,rand()*320,rand()*2.2,paper);
  c.globalAlpha=.48;
  for(let i=0;i<14;i++)rect(rand()*1460,219+rand()*245,45+rand()*205,2+rand()*3,paper);
  c.globalAlpha=1;
  draw(far,'M0 480Q180 340 285 387L478 315L555 348L608 344Q747 404 814 395L913 373L1025 431L1227 325Q1314 344 1500 250V613H0Z');
  draw(medium,'M0 343L233 427Q317 391 401 422T590 463L761 414L1020 486Q1204 392 1332 396L1500 328V600H0Z');
  rect(0,525,1500,275,medium);
  rect(0,525,1500,8,haze);
  for(let i=0;i<70;i++){
    c.globalAlpha=.18+rand()*.33;
    rect(50+rand()*1400,536+rand()*226,rand()*130,rand()*4+1,paper);
  }
  for(let i=0;i<32;i++){
    c.globalAlpha=.4+rand()*.4;
    rect(952+rand()*98,535+rand()*215,rand()*80,2+rand()*4,haze);
  }
  c.globalAlpha=1;
  if(town){
    for(let i=0;i<10;i++){
      const x=i*157-20,y=345+rand()*88;
      c.save();c.translate(x,y);
      rect(0,0,157,532-y,i%3===1?haze:far);
      draw(near,'M-14 3L12 -43L136 -43L170 3Z');
      rect(-10,2,176,6,ink);
      for(let n=0;n<4;n++)rect(12+n*37,19,20,35,n===1?sun:near);
      rect(10,65,128,4,near);
      rect(30,77,83,530-y-77,ink);
      for(const a of [20,55,111,144])rect(a,76,4,530-y-76,near);
      c.restore();
    }
    rect(0,527,1500,14,ink);
    line(ink,'M-20 25Q460 346 1210 10',5);
    for(const [x,y,s] of [[98,94,1.35],[234,144,.82],[391,172,1.12],[535,181,.72],[663,170,.65],[813,145,.8]]){
      c.save();c.translate(x,y);c.scale(s,s);
      line(ink,'M0 -29V135',3);at(0,75,44,sun);
      for(const b of [14,27,41]){c.beginPath();c.ellipse(0,75,b,44,0,0,Math.PI*2);c.strokeStyle=near;c.lineWidth=2;c.stroke()}
      rect(-12,27,24,8,ink);rect(-12,114,24,8,ink);rect(-3,122,6,30,sun);c.restore();
    }
  }else if(coastal){
    draw(near,'M0 543V372L86 343L134 251L195 222L235 310L298 328L370 506L467 450L489 284L519 264L540 208L590 216L648 404L684 443L708 540Z');
    draw(ink,'M0 645V181L85 149L139 176L197 407L283 416L349 546L474 623Z M1130 544L1165 464L1204 449L1245 335L1270 330L1299 274L1355 249L1398 376L1437 388L1500 235V580Z');
  }else{
    draw(near,'M0 277C321 319 373 479 542 464Q665 464 792 542H0Z M1113 542Q1322 479 1500 409V542Z');
    draw(ink,'M0 819V482Q207 437 460 724L815 777V819Z');
    for(const [x,y,s] of [[93,324,1],[258,418,.78],[370,519,.5]]){
      c.save();c.translate(x,y);c.scale(s,s);
      draw(ink,'M0 0Q-102 129 -79 345H-53Q-92 112 0 0M-1 5Q-112 -85 -232 13Q-117 -34 -1 5M0 0Q-109 5 -126 151Q-77 69 0 0M0 0Q40 -110 199 -37Q62 -47 0 0M0 0Q120 -10 170 96Q57 14 0 0M0 0Q5 -130 -76 -146Q-30 -102 0 0');
      c.restore();
    }
  }
  draw(ink,'M525 633Q634 654 819 628L780 662H570Z');
  if(!town){draw(paper,'M661 466L661 619L553 634Z M675 526L678 619L781 609Z');rect(666,460,5,190,ink)}
  else{at(631,595,11,ink);draw(ink,'M626 599L605 644L661 649L637 601Z');line(ink,'M589 558L729 698',5)}
  for(let i=0;i<4;i++){c.save();c.translate(749+52*i,179-39*Math.sin(i));line(ink,'M-15 -4 Q-5 -7 0 4Q6 -6 19 -9',3);c.restore()}
  c.globalAlpha=.14;
  for(let i=0;i<9700;i++)rect(rand()*1500,rand()*780,1+rand()*3,1+rand()*2,i%2===0?paper:ink);
  c.restore();
  c.fillStyle=ink;c.textAlign='left';c.textBaseline='alphabetic';
  c.font='bold 79px Newsreader, Georgia, serif';c.fillText(place.name,54,877,1135);
  c.save();c.translate(1333,880);c.rotate(-.14);
  for(const r of [76,84])line(near,'M-'+r+' 0a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0',3);
  c.textAlign='center';c.fillStyle=near;c.font='bold 21px sans-serif';c.fillText('VIỆT NAM',0,-30);c.fillText('TripMate',0,45);
  draw(near,'M-51 14L-22 -12L-9 0L8 -23L53 14Z');at(36,-10,7,near);c.restore();
}

export function Postcard(place:Place){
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
      <small>{en?'Illustration · Created on this device':'Minh họa · Tạo ngay trên thiết bị của bạn'}</small>
      {error && <span role="alert">{en?'Couldn’t save. Please try again.':'Chưa thể tải ảnh. Vui lòng thử lại.'}</span>}
    </div>
  </div>;
}
