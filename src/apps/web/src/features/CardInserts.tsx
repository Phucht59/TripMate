import {useState} from 'react';
import type {CardLayer,CardMemory} from '@tripmate/api-contract/journey';
import {AlignCenter,AlignLeft,AlignRight,ChevronRight,PenTool} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {usePaged} from '@/lib/api';
import {Message,More} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {memoryKey} from './postcardPress';

export function PickMemory({pick}:{pick:(memory:CardMemory)=>void}){
  const en=useLanguage(s=>s.language==='en');
  const [kind,set]=useState<'post'|'story'>('post');
  const list=usePaged<CardMemory>('/v1/postcard-memories?kind='+kind);
  return <div className="tm-print-block">
    <div className="tm-print-row tm-choices">{(['post','story'] as const).map((value,i)=>
      <button type="button" key={value} aria-pressed={kind===value} onClick={()=>set(value)}>
        {(en?['My posts','My moments']:['Bài đã đăng','Khoảnh khắc'])[i]}</button>)}</div>
    <p>{en?'Readers can open a post only if they can already see the original. Deleting it removes it from the card.':'Chỉ người có quyền xem bản gốc mới thấy nội dung này. Xóa bản gốc sẽ gỡ nội dung khỏi thiếp.'}</p>
    <Message loading={list.loading} error={list.error??list.more.error} retry={list.refresh}/>
    {!list.loading && !list.error && list.items.length===0 && <p>{en?'Nothing here yet. Try adding a photo instead.':'Chưa có nội dung ở đây. Bạn có thể chọn ảnh từ máy.'}</p>}
    <div className="tm-clippings">{list.items.map(m=><div key={memoryKey(m)}>
      {m.image?<PrivatePhoto path={m.image} alt=""/>:<PenTool size={17}/>}
      <button type="button" onClick={()=>pick(m)}><span><small>{new Date(m.createdAt).toLocaleDateString(en?'en-GB':'vi-VN')}</small>
        <strong>{m.text||(en?'Photo':'Ảnh')}</strong></span><ChevronRight/>
      </button>
    </div>)}</div>
    <More cursor={list.cursor} pending={list.more.pending} onMore={()=>void list.more.run(undefined)}/>
  </div>;
}
type Patch=(patch:Partial<CardLayer>)=>void;
export function TextStyling({item,patch}:{item:Extract<CardLayer,{kind:'text'}>;patch:Patch}){
  const en=useLanguage(s=>s.language==='en');
  return <>
    <textarea rows={2} maxLength={140} aria-label={en?'Postcard text':'Chữ trên bưu thiếp'} value={item.text}
      onFocus={e=>e.currentTarget.select()} onChange={e=>patch({text:e.target.value.split('\n').slice(0,6).join('\n')})}/>
    <div className="tm-print-row tm-letter-styles">{(['pen','book','bold','type','poster'] as const).map((font,i)=>
      <button type="button" key={font} aria-pressed={item.font===font} onClick={()=>patch({font})} data-type={font}
        aria-label={(en?['Italic','Serif','Bold','Typewriter','Poster']:['Nghiêng','Có chân','Đậm','Máy chữ','Áp phích'])[i]}>Aa</button>)}
    </div>
    <div className="tm-print-row tm-letter-styles">{([AlignLeft,AlignCenter,AlignRight]).map((Icon,i)=>{
      const align=(['left','center','right'] as const)[i];
      return <button type="button" key={align} aria-pressed={(item.align??'center')===align} onClick={()=>patch({align})}
        aria-label={(en?['Left','Center','Right']:['Căn trái','Căn giữa','Căn phải'])[i]}><Icon/></button>;
    })}<button type="button" aria-pressed={item.label} onClick={()=>patch({label:!item.label})}>{en?'Label':'Nền chữ'}</button></div>
  </>;
}
type ImageLayer=Extract<CardLayer,{kind:'photo'|'memory'}>;
export function FrameControls({item,patch,hasPhoto}:{item:ImageLayer;patch:Patch;hasPhoto:boolean}){
  const en=useLanguage(s=>s.language==='en');
  const crop=item.crop??{zoom:1,x:0,y:0};
  return <>
    <div className="tm-print-row tm-frame-samples">
      {(['instant','tape','ink','round','bare'] as const).map((frame,i)=><button type="button" key={frame} aria-pressed={item.frame===frame}
        aria-label={(en?['Instant','Tape','Ink','Rounded','No frame']:['Viền ảnh','Băng dính','Viền mực','Bo góc','Không viền'])[i]}
        onClick={()=>patch({frame})}><i data-frame={frame}/>{(en?['Print','Tape','Ink','Round','Bare']:['Trắng','Dán','Mực','Tròn','Gốc'])[i]}</button>)}
    </div>
    {hasPhoto && <details className="tm-crop" key={item.kind}>
      <summary>{en?'Crop and pan':'Phóng và dịch ảnh'}<span>{Math.round(crop.zoom*100)}%</span></summary>
      <div className="tm-print-block">{(['zoom','x','y'] as const).map((axis,i)=>
        <label key={axis}>{(en?['Zoom','Pan X','Pan Y']:['Zoom','Ngang','Dọc'])[i]}
          <input type="range" min={i?-100:100} max={i?100:400} value={Math.round(crop[axis]*100)} onChange={e=>patch({crop:{...crop,[axis]:+e.target.value/100}})}/>
          <output>{Math.round(crop[axis]*100)}%</output>
        </label>)}
        <button type="button" onClick={()=>patch({crop:undefined})}>{en?'Reset crop':'Đặt lại ảnh'}</button>
      </div>
    </details>}
  </>;
}
export function Swatches({color,apply}:{color:string;apply:(c:string)=>void}){
  const en=useLanguage(s=>s.language==='en');
  return <div className="tm-print-row tm-inks">{['#172839','#ffffff','#a43c29','#155563','#5c3067','#ffe388'].map((value,i)=>
    <button type="button" key={value} aria-pressed={color===value} aria-label={(en?['Ink','White','Brick','Teal','Purple','Butter']:['Mực','Trắng','Đỏ gạch','Xanh','Tím','Vàng'])[i]}
      onClick={()=>apply(value)}><i style={{background:value}}/></button>)}
    <input type="color" aria-label={en?'Custom color':'Màu tự chọn'} value={color} onChange={e=>apply(e.target.value)}/>
  </div>;
}
