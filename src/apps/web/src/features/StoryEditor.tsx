import {useLayoutEffect,useMemo,useRef,useState,type Ref,type PointerEvent} from 'react';
import {Check,Images,Minus,Plus,RotateCcw,Trash2,Scan,Eye,Pencil,PenLine,Tickets,RotateCw,Undo2,Redo2} from 'lucide-react';
import {useLanguage,useTranslate} from '@/lib/language';
import {
  type Point,type Letter,type TextBox,type StoryScene,paintStory,scaleAt,initialPhoto,limitPhoto,photoBounds,
  clamp,frameW,frameH,skies,inks,newLetter,hitLetter,newMark,markProof,type TravelMark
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
const marks:TravelMark[]=['ticket','seal','tape'];
type Frame={name:string;zoom:number;backdrop:number;offset:number};
function framesFor(image:HTMLImageElement,en:boolean):Frame[]{
  const ratio=image.width/image.height*frameH/frameW;
  const fill=Math.min(6,Math.max(ratio,1/ratio));
  return [
    {name:en?'Original':'Gốc',zoom:1,backdrop:0,offset:0},
    {name:en?'Fill':'Tràn viền',zoom:fill,backdrop:0,offset:0},
    {name:en?'Postcard':'Bưu thiếp',zoom:.86,backdrop:5,offset:-85},
    {name:en?'Film':'Điện ảnh',zoom:Math.max(1,fill*.65),backdrop:1,offset:0},
  ];
}

// Make small, local-only swatches from the chosen photo. A full camera file
// is drawn once, not decoded again for each style or each pinch event.
function makeProofs(image:HTMLImageElement,frames:Frame[]){
  const c=document.createElement('canvas');
  c.width=90;c.height=160;
  const ctx=c.getContext('2d');
  if(!ctx)return [];
  return frames.map(f=>{
    paintStory(ctx,image,{letters:[],photo:{...initialPhoto(),zoom:f.zoom,y:center.y+f.offset},backdrop:f.backdrop});
    return c.toDataURL('image/png');
  });
}

type Tool='photo'|'sky'|'marks'|number;
export function StoryEditor({image,scene,edit,locked,pick,choose,caption,describe}:Props){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const [tool,select]=useState<Tool>('photo');
  const [angleMode,showAngle]=useState(false);
  const [dragging,drag]=useState(false);
  const [preview,setPreview]=useState(false);
  const lettering=typeof tool==='number'?scene.letters[tool]:undefined;
  const canvas=useRef<HTMLCanvasElement>(null);
  const text=useRef<HTMLInputElement>(null);
  const boxes=useRef<TextBox[]>([]);
  const touches=useRef(new Map<number,Point>());
  const target=useRef(-1);
  const active=useRef(scene);
  const currentEdit=useRef(edit);
  // Keep only small, immutable scene descriptions. The source photograph and
  // rendered bitmaps never enter the journal. One pinch or drag is one edit.
  const history=useRef<{past:StoryScene[];future:StoryScene[];group?:string;at:number}>({past:[],future:[],at:0});
  const [canUndo,undoAvailable]=useState(false);
  const [canRedo,redoAvailable]=useState(false);
  useLayoutEffect(()=>{active.current=scene;currentEdit.current=edit},[scene,edit]);
  useLayoutEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(ctx && image)boxes.current=paintStory(ctx,image,scene);
  },[image,scene]);
  function restore(redo:boolean){
    if(!image || locked || preview || touches.current.size)return;
    const h=history.current;
    const snapshot=(redo?h.future:h.past).pop();
    if(!snapshot)return;
    (redo?h.past:h.future).push(active.current);
    h.group=undefined;
    undoAvailable(!!h.past.length);redoAvailable(!!h.future.length);
    active.current=snapshot;
    currentEdit.current(snapshot);
    showAngle(false);
    if(typeof tool==='number' && !snapshot.letters[tool])select('photo');
  }
  function change(next:StoryScene,stream?:string){
    const h=history.current;
    const group=touches.current.size?'gesture':stream;
    const now=performance.now();
    if(!group || h.group!==group || (group!=='gesture' && now-h.at>650)){
      h.past.push(active.current);
      if(h.past.length>24)h.past.shift();
      h.future.length=0;
      undoAvailable(true);redoAvailable(false);
    }
    h.at=now;h.group=group;
    active.current=next;
    currentEdit.current(next);
  }
  function write(index:number,props:Partial<Letter>){
    const now=active.current;
    const stream=props.text!==undefined?'text':props.size!==undefined?'size':props.angle!==undefined?'angle':null;
    change({...now,letters:now.letters.map((l,i)=>i===index?{...l,...props}:l)},stream?stream+index:undefined);
  }
  function shift(index:number,dx:number,dy:number,transform?:Pick<Letter,'angle'|'size'>){
    if(!image)return;
    const now=active.current;
    const l=now.letters[index],box=boxes.current[index];
    if(l && box){
      const x=clamp(box.left+box.w/2+dx,14+box.w/2,frameW-14-box.w/2);
      const y=clamp(box.top+box.h/2+dy,115+box.h/2,frameH-64-box.h/2);
      write(index,{x,y,...transform});
    }else change({...now,photo:limitPhoto(image,{...now.photo,x:now.photo.x+dx,y:now.photo.y+dy})});
  }
  function zoom(factor:number,stream?:string){
    if(!image)return;
    const now=active.current;
    change({...now,photo:scaleAt(image,now.photo,now.photo.zoom*factor,center)},stream);
  }
  useLayoutEffect(()=>{
    const el=canvas.current;
    if(!el || !image || locked || preview)return;
    const wheel=(e:WheelEvent)=>{
      e.preventDefault();
      const now=active.current;
      const zoom=now.photo.zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-160,160)*.0025);
      change({...now,photo:scaleAt(image,now.photo,zoom,position(el,e.clientX,e.clientY))},'wheel');
    };
    el.addEventListener('wheel',wheel,{passive:false});
    return ()=>el.removeEventListener('wheel',wheel);
  },[image,locked,preview]);
  function down(e:PointerEvent<HTMLCanvasElement>){
    if(!image || locked || preview || e.button!==0 || touches.current.size>=2)return;
    const p=position(e.currentTarget,e.clientX,e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId,p);
    if(touches.current.size===1){
      history.current.group=undefined;
      let idx=boxes.current.length-1;
      while(idx>=0 && (!scene.letters[idx]?.text.trim() || !hitLetter(boxes.current[idx],p)))idx--;
      target.current=idx;
      if(idx>=0){select(idx);if(idx!==tool)showAngle(false)}
    }
    drag(true);
  }
  function move(e:PointerEvent<HTMLCanvasElement>){
    const pointers=touches.current,start=pointers.get(e.pointerId);
    if(!start || locked || preview || !image)return;
    const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
    const end=position(e.currentTarget,e.clientX,e.clientY);
    pointers.set(e.pointerId,end);
    if(other){
      const now=active.current;
      const factor=distance(end,other)/Math.max(1,distance(start,other));
      const letter=now.letters[target.current];
      if(letter){
        const delta=Math.atan2(end.y-other.y,end.x-other.x)-Math.atan2(start.y-other.y,start.x-other.x);
        const angle=clamp((letter.angle??0)+Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI,-90,90);
        shift(target.current,(end.x-start.x)/2,(end.y-start.y)/2,{angle,size:clamp(letter.size*factor,36,130)});
      }else change({...now,photo:scaleAt(image,now.photo,now.photo.zoom*factor,middle(start,other),middle(end,other))});
    }else shift(target.current,end.x-start.x,end.y-start.y);
  }
  function end(e:PointerEvent<HTMLCanvasElement>){
    touches.current.delete(e.pointerId);
    if(!touches.current.size)drag(false);
  }
  const full=scene.letters.length>=4 && scene.letters.every(l=>l.text.trim());
  function add(mark?:TravelMark){
    showAngle(false);
    const i=scene.letters.findIndex(l=>!l.text.trim());
    if(mark && !full){
      const index=i<0?scene.letters.length:i;
      const letters=[...scene.letters];
      letters[index]=newMark(mark,index,en);
      select(index);
      change({...scene,letters});
      requestAnimationFrame(()=>text.current?.select());
      return;
    }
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
  const stickers=en?['Ticket','Stamp','Tape']:['Vé tàu','Con dấu','Băng giấy'];
  const marksOpen=tool==='marks';
  const stamps=useMemo(()=>marksOpen?marks.map(mark=>markProof(mark,en)):[],[marksOpen,en]);
  const proofs=useMemo(()=>{
    if(!image)return [];
    const options=framesFor(image,false);
    return makeProofs(image,[...options,...skies.map((_,backdrop)=>({...options[0],backdrop}))]);
  },[image]);
  const picker=<label className="tm-story-pick" title={t(image?'Đổi ảnh':'Chọn ảnh từ thiết bị')}>
    {!image && <span className="tm-scene-postcards" aria-hidden="true"><i/><i/><i/></span>}
    <span className="tm-scene-pick-button"><Images size={image?20:22} aria-hidden="true"/><span>{t(image?'Đổi ảnh':'Chọn ảnh từ thiết bị')}</span></span>
    <input ref={pick} type="file" disabled={locked} accept="image/*" onChange={e=>{setPreview(false);choose(e.currentTarget)}}/>
  </label>;
  const description=<label className="tm-story-caption">
    <span className="sr-only">{t('Chú thích')}</span><PenLine size={17} aria-hidden="true"/>
    <input type="text" placeholder={t('Viết chú thích…')} disabled={locked} value={caption} maxLength={200}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.blur()}}}
      onChange={e=>describe(e.target.value)} />
  </label>;
  if(!image)return <><div className="tm-story-preview">{picker}</div>{description}</>;
  const photoMode=tool==='photo';
  const frames=framesFor(image,en);
  const addLabel=full?(en?'Edit text':'Sửa chữ'):(en?'Add text':'Thêm chữ');
  const viewLabel=preview?(en?'Keep editing':'Chỉnh tiếp'):(en?'Preview':'Xem trước');
  const skyLabel=en?'Canvas':'Nền';
  const stampLabel=en?'Stickers':'Dán tem';
  const editing=typeof tool==='number';
  const pointer=editing?scene.letters[tool]:scene.photo;
  const label=en?'Move photo or text with arrows. Use + or − to zoom.':'Dùng phím mũi tên để di chuyển ảnh hoặc chữ, phím + và − để thu phóng.';
  return <>
    <div className="tm-story-preview" data-dragging={dragging} data-preview={preview} data-zoom={scene.photo.zoom.toFixed(3)} data-pan={[Math.round(scene.photo.x),Math.round(scene.photo.y)].join(",")}>
      <canvas ref={canvas} width="450" height="800" tabIndex={locked||preview?-1:0}
        role="img" aria-label={[preview?(caption||t("Ảnh khoảnh khắc")):label,...scene.letters.map(l=>l.text)].join(' ')}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onKeyDown={e=>{
          if(locked || preview)return;
          if((e.metaKey || e.ctrlKey) && ['z','y'].includes(e.key.toLowerCase())){
            e.preventDefault();restore(e.shiftKey || e.key.toLowerCase()==='y');return;
          }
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
      {!preview && picker}
      <button type="button" aria-label={viewLabel} aria-pressed={preview} title={viewLabel} className="tm-scene-preview" disabled={locked}
        onClick={()=>setPreview(v=>!v)}>{preview?<Pencil size={19}/>:<Eye size={21}/>}</button>
      {!preview && (canUndo || canRedo) && <div className="tm-scene-history" role="group" aria-label={en?'Editing history':'Lịch sử chỉnh ảnh'}>
        <button type="button" disabled={locked || !canUndo} title={en?'Undo':'Hoàn tác'} aria-label={en?'Undo':'Hoàn tác'} onClick={()=>restore(false)}><Undo2 size={20}/></button>
        <button type="button" disabled={locked || !canRedo} title={en?'Redo':'Làm lại'} aria-label={en?'Redo':'Làm lại'} onClick={()=>restore(true)}><Redo2 size={20}/></button>
      </div>}
      {dragging && <div className="tm-scene-guides" aria-hidden="true" data-v={Math.abs((pointer?.x??0)-center.x)<12} data-h={Math.abs((pointer?.y??0)-center.y)<12}/>}
      {caption.trim() && !dragging && <span className="tm-story-words">{caption}</span>}
    </div>
    <div className="tm-story-palette" hidden={preview}>
      <fieldset className="tm-scene-actions" disabled={locked} aria-label={en?'Tools':'Công cụ'}>
        <button type="button" title={t('Ảnh')} aria-label={t('Ảnh')} aria-pressed={photoMode} onClick={()=>select('photo')}>
          <Scan size={21}/><span>{t('Ảnh')}</span></button>
        <button type="button" title={addLabel} aria-label={addLabel} aria-pressed={!!lettering} onClick={()=>add()}>
          <b aria-hidden="true">Aa</b><span>{addLabel}</span></button>
        <button type="button" title={stampLabel} aria-label={stampLabel} aria-pressed={marksOpen} onClick={()=>select(marksOpen?'photo':'marks')}>
          <Tickets size={22}/><span>{stampLabel}</span></button>
        <button type="button" title={skyLabel} aria-label={skyLabel} aria-pressed={tool==='sky'} onClick={()=>select(tool==='sky'?'photo':'sky')}>
          <i style={{background:'linear-gradient(135deg,'+skies[scene.backdrop].join(',')+')'}}/><span>{skyLabel}</span></button>
      </fieldset>
      <fieldset className="tm-scene-instruments" disabled={locked}>
        {marksOpen && <>
          <div className="tm-scene-label"><strong>{en?'Travel prints':'Dấu hành trình'}</strong></div>
          {full?<p role="status">{en?'Remove one of the four layers to add a sticker.':'Xóa một trong bốn lớp chữ để thêm tem.'}</p>:
            <div className="tm-scene-stamps">
              {marks.map((mark,i)=><button type="button" key={mark} onClick={()=>add(mark)}>
                <img src={stamps[i]} draggable={false} alt=""/><span>{stickers[i]}</span>
              </button>)}
            </div>}
          {!full && <small className="tm-scene-custom">{en?'Pick a sticker, then write your own words.':'Chọn tem rồi viết lời của bạn.'}</small>}
        </>}
        {!lettering && !marksOpen && <>
          <div className="tm-scene-label">
            <strong>{photoMode?(en?'Framing':'Bố cục'):(en?'Background':'Màu nền')}</strong>
            {tool==='sky' && <span>{themes[scene.backdrop]}</span>}
          </div>
          <div className="tm-scene-samples" data-sky={tool==='sky'} key={tool}>
            {(photoMode?frames.map(f=>f.name):themes).map((name,i)=>{
              const frame=frames[i];
              const chosen=photoMode?(i!==1||frame.zoom!==1) && scene.photo.zoom===frame.zoom && scene.photo.x===center.x && scene.photo.y===center.y+frame.offset
                && scene.backdrop===frame.backdrop:scene.backdrop===i;
              const label=!photoMode && i===4?(en?'Lilac':'Tím'):name;
              return <button type="button" key={name} aria-label={name} title={name} aria-pressed={chosen}
                onClick={()=>change(photoMode
                  ?{...scene,photo:{...initialPhoto(),zoom:frame.zoom,y:center.y+frame.offset},backdrop:frame.backdrop}
                  :{...scene,backdrop:i})}>
                <i style={proofs.length?{backgroundImage:'url('+proofs[photoMode?i:i+frames.length]+')'}:undefined}/>
                <span>{label}</span>
              </button>;
            })}
          </div>
          <div className="tm-scene-zoom">
            <button type="button" aria-label={en?'Zoom out':'Thu nhỏ'} onClick={()=>zoom(.85)}><Minus size={18}/></button>
            <input type="range" min="48" max="600" step="1" aria-label={en?'Photo size':'Kích thước ảnh'} value={Math.round(scene.photo.zoom*100)} onChange={e=>zoom(Number(e.target.value)/(100*scene.photo.zoom),'zoom')}/>
            <button type="button" aria-label={en?'Zoom in':'Phóng to'} onClick={()=>zoom(1.18)}><Plus size={18}/></button>
            <output>{Math.round(scene.photo.zoom*100)}%</output>
            <button type="button" aria-label={en?'Reset photo':'Đặt lại ảnh'} title={en?'Reset photo':'Đặt lại ảnh'} onClick={()=>{select('photo');change({...scene,photo:initialPhoto()})}}><RotateCcw size={17}/></button>
          </div>
        </>}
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
            <button type="button" title={en?'Rotate':'Xoay chữ'} aria-label={en?'Rotate text':'Xoay chữ'} aria-pressed={angleMode}
              onClick={()=>showAngle(!angleMode)}><RotateCw size={19}/></button>
            {angleMode?<><input type="range" aria-label={en?'Text angle':'Góc chữ'} min="-90" max="90" step="1" value={Math.round(lettering.angle??0)}
              onChange={e=>write(tool,{angle:Number(e.target.value)})}/>
              <button type="button" className="tm-clear-angle" aria-label={en?'Straighten text':'Đặt chữ thẳng'} onClick={()=>write(tool,{angle:0})}>{Math.round(lettering.angle??0)}°</button></>:
              <input type="range" aria-label={en?'Text size':'Cỡ chữ'} min="36" max="130" value={Math.round(lettering.size)} onChange={e=>write(tool,{size:Number(e.target.value)})}/>}
          </div>
          <div className="tm-scene-colors">{inks.map((ink,i)=>
            <button key={ink} type="button" aria-label={colors[i]} title={colors[i]} aria-pressed={lettering.color===ink} onClick={()=>write(tool,{color:ink})}>
              <i style={{background:ink}}/>
            </button>)}</div>
        </div>}
        {!marksOpen && <small className="tm-scene-hint">{lettering?(angleMode?(en?'Drag the dial or use two fingers to rotate.':'Kéo thước hoặc dùng hai ngón để xoay chữ.'):(en?'Drag text on the photo to move it.':'Kéo dòng chữ đến nơi bạn muốn.')):
          tool==='sky'?(en?'Zoom out to show more of the background.':'Thu nhỏ ảnh để thấy thêm màu nền.'):
          <><span>{en?'Pinch to zoom. Drag to move.':'Chụm hai ngón để thu phóng, kéo để di chuyển.'}</span><span>{en?'Scroll to zoom. Drag the photo or text to move it.':'Cuộn để thu phóng. Kéo ảnh hoặc chữ để di chuyển.'}</span></>}</small>}
        {scene.letters.some(l=>l.text.trim()) && <div className="tm-scene-layers">{scene.letters.map((l,i)=>l.text.trim()&&
          <button type="button" key={i} aria-pressed={tool===i} onClick={()=>select(i)}>{l.text}</button>)}</div>}
      </fieldset>
      {!lettering && description}
    </div>
  </>;
}
