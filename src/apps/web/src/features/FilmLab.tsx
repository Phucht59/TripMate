import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Eye,RotateCcw} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {Modal} from '@/components/tripmate/Controls';
import {preparePhoto,rememberPhoto} from '@/lib/photoCodec';
import {frames,looks,plainPrint,printPhoto,type PrintSettings} from '@/lib/photoPrint';
import './film-lab.css';

type Entry={source:File;settings:PrintSettings};
// Reopen a print without compounding its colours or repeatedly compressing it.
// As with the current draft, only the flattened WebP is saved between sessions.
const prints=new WeakMap<File,Entry>();
type Props={file:File;close:()=>void;apply:(next:File)=>void};

async function makePrint(source:HTMLImageElement,settings:PrintSettings){
  const canvas=document.createElement('canvas');
  try{
    printPhoto(canvas,source,settings,1600);
    const bitmap=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Canvas')),'image/png'));
    const webp=await preparePhoto(new File([bitmap],'print.png',{type:'image/png'}));
    const file=new File([webp],'tripmate-print.webp',{type:'image/webp'});
    rememberPhoto(file);
    return file;
  }finally{
    canvas.width=canvas.height=0;
  }
}

export function FilmLab({file,close,apply}:Props){
  const en=useLanguage(s=>s.language==='en');
  const [{source,settings:initial}]=useState(()=>prints.get(file)??{source:file,settings:plainPrint});
  const [settings,set]=useState(initial);
  const [image,loaded]=useState<HTMLImageElement>();
  const [showOriginal,compare]=useState(false);
  const [busy,lock]=useState(false);
  const [error,fail]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const mounted=useRef(false);
  useEffect(()=>{
    const img=new Image();
    mounted.current=true;
    let active=true;
    const url=URL.createObjectURL(source);
    img.src=url;
    img.decode().then(()=>{if(active)loaded(img)},()=>{if(active)fail(true)});
    return ()=>{active=false;mounted.current=false;URL.revokeObjectURL(url)};
  },[source]);
  const samples=useMemo(()=>{
    if(!image)return [];
    const thumbnail=document.createElement('canvas');
    return looks.map(look=>{
      printPhoto(thumbnail,image,{...plainPrint,look},180);
      return thumbnail.toDataURL('image/png');
    });
  },[image]);
  useLayoutEffect(()=>{
    if(!image || !canvas.current)return;
    const handle=requestAnimationFrame(()=>{
      if(!canvas.current)return;
      try{printPhoto(canvas.current,image,showOriginal?plainPrint:settings,740)}
      catch{fail(true)}
    });
    return ()=>cancelAnimationFrame(handle);
  },[image,settings,showOriginal]);
  function adjust(next:Partial<PrintSettings>){
    compare(false);fail(false);set({...settings,...next});
  }
  async function submit(){
    if(!image||busy)return;
    if(settings===initial){close();return}
    if(settings.frame==='photo'&&(settings.look==='original'||!settings.strength)){apply(source);return}
    lock(true);fail(false);
    try{
      const next=await makePrint(image,settings);
      if(!mounted.current)return;
      prints.set(next,{source,settings});
      apply(next);
    }catch{
      if(mounted.current){lock(false);fail(true)}
    }
  }
  const lookNames=en?['Original','Sun','Sea','Silver']:['Gốc','Nắng','Biển','Bạc'];
  const borders=en?['No frame','Postcard','Film']:['Không viền','Bưu thiếp','Cuộn phim'];
  const comparing=en?'Compare original':'So với ảnh gốc';
  return createPortal(<Modal title={en?'Photo lab':'Phòng ảnh'} close={close} sheet busy={busy} className="tm-film-lab"
    footer={<>
      <button type="button" disabled={busy} onClick={()=>adjust(plainPrint)}><RotateCcw size={17}/>{en?'Reset':'Đặt lại'}</button>
      <button type="button" className="tm-film-done" disabled={busy||!image} onClick={()=>void submit()}>
        {busy?(en?'Printing…':'Đang xử lý…'):(en?'Apply':'Áp dụng')}<Check size={18}/>
      </button>
    </>}>
    <div className="tm-film-proof">
      {image?<canvas ref={canvas} role="img" aria-label={showOriginal?lookNames[0]:[lookNames[looks.indexOf(settings.look)],
        borders[frames.indexOf(settings.frame)],settings.frame!=='photo'&&settings.line].filter(Boolean).join(' · ')}/>:!error&&<span role="status">{en?'Loading…':'Đang mở ảnh…'}</span>}
      <button type="button" aria-label={comparing} title={comparing} aria-pressed={showOriginal}
        disabled={!image||busy} onClick={()=>compare(!showOriginal)}><Eye size={19}/>{showOriginal&&lookNames[0]}</button>
    </div>
    <fieldset className="tm-film-options" disabled={!image||busy}>
      <div className="tm-film-looks">
        {looks.map((look,i)=><button key={look} type="button" aria-pressed={look===settings.look}
          onClick={()=>adjust({look,strength:settings.strength||80})}>
          <i style={samples[i]?{backgroundImage:'url('+samples[i]+')'}:undefined}/>{lookNames[i]}
        </button>)}
      </div>
      <div className="tm-film-strength">
        <label>{en?'Intensity':'Cường độ'}
          <input type="range" min={0} max={100} disabled={settings.look==='original'}
            value={settings.look==='original'?0:settings.strength} onChange={e=>adjust({strength:Number(e.target.value)})}/>
        </label>
        <output>{settings.look==='original'?'—':settings.strength+'%'}</output>
      </div>
      <div className="tm-film-borders">
        {frames.map((frame,i)=><button key={frame} type="button" aria-pressed={frame===settings.frame} onClick={()=>adjust({frame})}>
          <i data-frame={frame}/>{borders[i]}
        </button>)}
      </div>
      {settings.frame!=='photo'&&<input type="text" maxLength={34} value={settings.line} aria-label={en?'Note on print':'Ghi chú trên ảnh'}
        onChange={e=>adjust({line:e.target.value})} placeholder={en?'Write a note on the border…':'Viết vài từ lên viền ảnh…'}/>}
      {error&&<small role="alert">{en?'This image could not be printed. The original is unchanged.':'Chưa xử lý được ảnh này. Ảnh cũ vẫn được giữ.'}</small>}
    </fieldset>
  </Modal>,document.body);
}
