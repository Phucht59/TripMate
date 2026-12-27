import {useLayoutEffect,useRef,useState,type Ref,type PointerEvent} from 'react';
import {Check,Images,Minus,Plus,RotateCcw,Trash2,ZoomIn} from 'lucide-react';
import {useLanguage,useTranslate} from '@/lib/language';
import {
  type Point,type Letter,type TextBox,type StoryScene,paintStory,scaleAt,initialPhoto,limitPhoto,photoBounds,
  clamp,frameW,frameH,skies,inks,newLetter
} from '@/lib/storyScene';
import './story-editor.css';

type Props={
  image:HTMLImageElement|null;scene:StoryScene;edit:(scene:StoryScene)=>void;
  locked:boolean;pick:Ref<HTMLInputElement>;choose:(input:HTMLInputElement)=>void;
  caption:string;describe:(value:string)=>void;
};
const center={x:frameW/2,y:frameH/2};
const middle=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function position(el:HTMLElement,clientX:number,clientY:number){
  const rect=el.getBoundingClientRect();
  return {x:(clientX-rect.x)*frameW/rect.width,y:(clientY-rect.y)*frameH/rect.height};
}
function inside(box:TextBox,p:Point){
  return p.x>=box.left-15 && p.x<=box.left+box.w+15 && p.y>=box.top-15 && p.y<=box.top+box.h+15;
}
type Tool='photo'|'sky'|number;
export function StoryEditor({image,scene,edit,locked,pick,choose,caption,describe}:Props){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const [tool,select]=useState<Tool>('photo');
  const [dragging,drag]=useState(false);
  const lettering=typeof tool==='number'?scene.letters[tool]:undefined;
  const canvas=useRef<HTMLCanvasElement>(null);
  const text=useRef<HTMLInputElement>(null);
  const boxes=useRef<TextBox[]>([]);
  const touches=useRef(new Map<number,Point>());
  const target=useRef(-1);
  const active=useRef(scene);
  const currentEdit=useRef(edit);
  useLayoutEffect(()=>{active.current=scene;currentEdit.current=edit},[scene,edit]);
  useLayoutEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(ctx && image)boxes.current=paintStory(ctx,image,scene);
  },[image,scene]);
  function change(next:StoryScene){
    active.current=next;
    currentEdit.current(next);
  }
  function write(index:number,props:Partial<Letter>){
    const now=active.current;
    change({...now,letters:now.letters.map((l,i)=>i===index?{...l,...props}:l)});
  }
  function shift(index:number,dx:number,dy:number){
    if(!image)return;
    const now=active.current;
    const l=now.letters[index],box=boxes.current[index];
    if(l && box){
      const x=clamp(box.left+box.w/2+dx,14+box.w/2,frameW-14-box.w/2);
      const y=clamp(box.top+box.h/2+dy,115+box.h/2,frameH-64-box.h/2);
      write(index,{x,y});
    }else change({...now,photo:limitPhoto(image,{...now.photo,x:now.photo.x+dx,y:now.photo.y+dy})});
  }
  function zoom(factor:number){
    if(!image)return;
    const now=active.current;
    change({...now,photo:scaleAt(image,now.photo,now.photo.zoom*factor,center)});
  }
  useLayoutEffect(()=>{
    const el=canvas.current;
    if(!el || !image || locked)return;
    const wheel=(e:WheelEvent)=>{
      e.preventDefault();
      const now=active.current;
      const zoom=now.photo.zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-160,160)*.0025);
      change({...now,photo:scaleAt(image,now.photo,zoom,position(el,e.clientX,e.clientY))});
    };
    el.addEventListener('wheel',wheel,{passive:false});
    return ()=>el.removeEventListener('wheel',wheel);
  },[image,locked]);
  function down(e:PointerEvent<HTMLCanvasElement>){
    if(!image || locked || e.button!==0 || touches.current.size>=2)return;
    const p=position(e.currentTarget,e.clientX,e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId,p);
    if(touches.current.size===1){
      let idx=boxes.current.length-1;
      while(idx>=0 && (!scene.letters[idx]?.text.trim() || !inside(boxes.current[idx],p)))idx--;
      target.current=idx;
      if(idx>=0)select(idx);
    }else target.current=-1;
    drag(true);
  }
  function move(e:PointerEvent<HTMLCanvasElement>){
    const pointers=touches.current,start=pointers.get(e.pointerId);
    if(!start || locked || !image)return;
    const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
    const end=position(e.currentTarget,e.clientX,e.clientY);
    pointers.set(e.pointerId,end);
    if(other){
      const now=active.current;
      const zoom=now.photo.zoom*distance(end,other)/Math.max(1,distance(start,other));
      change({...now,photo:scaleAt(image,now.photo,zoom,middle(start,other),middle(end,other))});
    }else shift(target.current,end.x-start.x,end.y-start.y);
  }
  function end(e:PointerEvent<HTMLCanvasElement>){
    touches.current.delete(e.pointerId);
    if(!touches.current.size)drag(false);
  }
  const full=scene.letters.length>=4 && scene.letters.every(l=>l.text.trim());
  function add(){
    const i=scene.letters.findIndex(l=>!l.text.trim());
    if(full)select(typeof tool==='number'?(tool+1)%scene.letters.length:0);
    else if(i>=0)select(i);
    else if(scene.letters.length<4){
      select(scene.letters.length);
      change({...scene,letters:[...scene.letters,newLetter(scene.letters.length)]});
    }
    requestAnimationFrame(()=>text.current?.focus());
  }
  const colors=en?['White','Black','Honey','Pink','Mint','Sky']:['Trắng','Đen','Mật ong','Hồng','Bạc hà','Xanh trời'];
  const themes=en?['From photo','Ink','Sunset','Sea','Lilac','Sand']:['Theo ảnh','Mực','Hoàng hôn','Biển','Tử đinh hương','Cát'];
  const picker=<label className="tm-story-pick">
    <Images size={image?17:31} aria-hidden="true"/>{t(image?'Đổi ảnh':'Chọn ảnh từ thiết bị')}
    <input ref={pick} type="file" disabled={locked} accept="image/*" onChange={e=>choose(e.currentTarget)}/>
  </label>;
  const description=<label className="tm-story-caption"><span className="sr-only">{t('Chú thích')}</span>
    <input placeholder={t('Viết chú thích…')} disabled={locked} value={caption} maxLength={200} onChange={e=>describe(e.target.value)} />
  </label>;
  if(!image)return <><div className="tm-story-preview">{picker}</div>{description}</>;
  const photoMode=tool==='photo';
  const label=en?'Move photo or text with arrows. Use + or − to zoom.':'Dùng phím mũi tên để di chuyển ảnh hoặc chữ, phím + và − để thu phóng.';
  return <>
    <div className="tm-story-preview" data-dragging={dragging} data-zoom={scene.photo.zoom.toFixed(3)} data-pan={[Math.round(scene.photo.x),Math.round(scene.photo.y)].join(",")}>
      <canvas ref={canvas} width="450" height="800" tabIndex={locked?-1:0}
        role="img" aria-label={[label,...scene.letters.map(l=>l.text)].join(' ')}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onKeyDown={e=>{
          if(locked)return;
          const side=e.shiftKey?60:15;
          const idx=typeof tool==='number'?tool:-1;
          switch(e.key){
            case 'Home':case 'End':{
              if(idx>=0 || !image)return;
              const {w,h}=photoBounds(image,scene.photo);
              const dir=e.key==='Home'?1:-1;
              change({...scene,photo:{...scene.photo,x:center.x+dir*Math.max(0,w-frameW)/2,y:center.y+dir*Math.max(0,h-frameH)/2}});
              break;
            }
            case 'ArrowLeft':shift(idx,-side,0);break;
            case 'ArrowRight':shift(idx,side,0);break;
            case 'ArrowUp':shift(idx,0,-side);break;
            case 'ArrowDown':shift(idx,0,side);break;
            case '+':case '=':zoom(1.12);break;
            case '-':zoom(1/1.12);break;
            default:return;
          }
          e.preventDefault();
        }}/>
      {picker}
      {caption.trim() && !dragging && <span className="tm-story-words">{caption}</span>}
    </div>
    <fieldset className="tm-story-palette" disabled={locked}>
      <div className="tm-scene-actions">
        <button type="button" aria-pressed={photoMode} onClick={()=>select('photo')}><ZoomIn size={18}/>{t('Ảnh')}</button>
        <button type="button" aria-pressed={!!lettering} onClick={add}>
          <span aria-hidden="true">Aa</span>{full?(en?'Edit text':'Sửa chữ'):(en?'Add text':'Thêm chữ')}</button>
        <button type="button" aria-pressed={tool==='sky'} onClick={()=>select('sky')}><i style={{background:'linear-gradient(135deg,'+skies[scene.backdrop].join(',')+')'}}/>{en?'Canvas':'Nền'}</button>
        <button type="button" aria-label={en?'Reset photo':'Đặt lại ảnh'} title={en?'Reset photo':'Đặt lại ảnh'} onClick={()=>{select('photo');change({...scene,photo:initialPhoto()})}}><RotateCcw size={18}/></button>
      </div>
      {photoMode && <div className="tm-scene-zoom">
        <button type="button" aria-label={en?'Zoom out':'Thu nhỏ'} onClick={()=>zoom(.85)}><Minus size={18}/></button>
        <input type="range" min="48" max="600" step="1" aria-label={en?'Photo size':'Kích thước ảnh'} value={Math.round(scene.photo.zoom*100)} onChange={e=>zoom(Number(e.target.value)/(100*scene.photo.zoom))}/>
        <button type="button" aria-label={en?'Zoom in':'Phóng to'} onClick={()=>zoom(1.18)}><Plus size={18}/></button>
        <output>{Math.round(scene.photo.zoom*100)}%</output>
      </div>}
      {tool==='sky' && <div className="tm-scene-colors">{skies.map((pair,i)=>
        <button key={i} type="button" title={themes[i]} aria-label={themes[i]} aria-pressed={scene.backdrop===i} onClick={()=>change({...scene,backdrop:i})}>
          <i style={{background:'linear-gradient(135deg,'+pair.join(',')+')'}}/>
        </button>)}</div>}
      {typeof tool==='number' && lettering && <div className="tm-letter-tools">
        <div className="tm-letter-entry">
          <input ref={text} value={lettering.text} maxLength={110} placeholder={en?'Type on photo…':'Viết lên ảnh…'} aria-label={en?'Text on photo':'Chữ trên ảnh'}
            onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();select('photo')}}}
            onChange={e=>write(tool,{text:e.target.value})}/>
          <button type="button" aria-label={en?'Delete text':'Xóa chữ'} onClick={()=>{change({...scene,letters:scene.letters.filter((_,i)=>i!==tool)});select('photo')}}><Trash2 size={17}/></button>
          <button type="button" aria-label={en?'Done':'Xong'} onClick={()=>select('photo')}><Check size={20}/></button>
        </div>
        <div className="tm-letter-style">
          {scene.letters.length>1 && <button type="button" className="tm-letter-next"
            aria-label={en?`Next text, editing ${tool+1} of ${scene.letters.length}`:`Chuyển lớp chữ, đang sửa ${tool+1} trên ${scene.letters.length}`}
            onClick={()=>select((tool+1)%scene.letters.length)}>{tool+1}/{scene.letters.length}</button>}
          <button type="button" data-type={lettering.style} aria-label={en?'Change font':'Đổi kiểu chữ'}
            onClick={()=>write(tool,{style:lettering.style==='modern'?'serif':lettering.style==='serif'?'mono':'modern'})}>Aa</button>
          <button type="button" aria-label={en?'Text background':'Nền chữ'} aria-pressed={lettering.badge} onClick={()=>write(tool,{badge:!lettering.badge})}><span>A</span></button>
          <input type="range" aria-label={en?'Text size':'Cỡ chữ'} min="36" max="130" value={lettering.size} onChange={e=>write(tool,{size:Number(e.target.value)})}/>
        </div>
        <div className="tm-scene-colors">{inks.map((ink,i)=>
          <button key={ink} type="button" aria-label={colors[i]} title={colors[i]} aria-pressed={lettering.color===ink} onClick={()=>write(tool,{color:ink})}>
            <i style={{background:ink}}/>
          </button>)}</div>
      </div>}
      <small className="tm-scene-hint">{lettering?(en?'Drag text on the photo to move it.':'Kéo dòng chữ đến nơi bạn muốn.'):
        tool==='sky'?(en?'Zoom out to show more of the background.':'Thu nhỏ ảnh để thấy thêm màu nền.'):
        <><span>{en?'Pinch to zoom. Drag to move.':'Chụm hai ngón để thu phóng, kéo để di chuyển.'}</span><span>{en?'Scroll to zoom. Drag the photo or text to move it.':'Cuộn để thu phóng. Kéo ảnh hoặc chữ để di chuyển.'}</span></>}</small>
      {scene.letters.some(l=>l.text.trim()) && <div className="tm-scene-layers">{scene.letters.map((l,i)=>l.text.trim()&&
        <button type="button" key={i} aria-pressed={tool===i} onClick={()=>select(i)}>{l.text}</button>)}</div>}
      {!lettering && description}
    </fieldset>
  </>;
}
