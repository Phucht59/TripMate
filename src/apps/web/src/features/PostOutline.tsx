import {useRef,useState} from 'react';
import {BookOpenText,ChevronDown} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {composeOutline,fieldBudget,outlines,sections,type Outline,type OutlineName} from './postOutlineModel';
import './post-outline.css';

type Props={
  body:string;
  change:(body:string)=>void;
  finish:()=>void;
  attachPhotos?:()=>void;
  attachGuide?:()=>void;
  addPlaces?:()=>void;
  addEstimate:()=>void;
  startQuestion?:()=>void;
};

export function PostOutline({body,change,finish,attachPhotos,attachGuide,addPlaces,addEstimate,startQuestion}:Props){
  const en=useLanguage(state=>state.language==='en');
  const [model,select]=useState<Outline>();
  const [open,show]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  // Direct edits always win. A template change starts after the latest text,
  // never replacing a hand-written caption or a previous section.
  const active=model && composeOutline(model)===body?model:undefined;
  const choose=(name:OutlineName)=>{
    select({name,base:body,parts:[],language:en?'en':'vi'});
    requestAnimationFrame(()=>root.current?.querySelector('textarea')?.focus());
  };
  function act(action:()=>void){
    show(false);
    action();
  }
  return <div className="tm-outline" ref={root}>
    <button type="button" className="tm-outline-toggle" aria-expanded={open} onClick={()=>show(!open)}>
      <BookOpenText size={19} aria-hidden="true"/>{en?'Writing prompts':'Gợi ý cách viết'}
      {active && <small>{outlines[active.name][active.language][0]}</small>}
      <ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && (active?<div className="tm-outline-editor">
      {sections(active).map(([label,hint],i)=>{
        const limit=fieldBudget(active,i);
        return <label key={label}>
          <span>{label}</span>
          <textarea value={active.parts[i]??''} rows={2} placeholder={hint} maxLength={limit}
            onChange={event=>{
              const parts=active.parts.slice();
              parts[i]=event.target.value;
              const next={...active,parts};
              const text=composeOutline(next);
              if(text.length<=4000){select(next);change(text)}
            }}/>
          {!limit && <small role="status">{en?'Shorten your caption to add this section.':'Rút ngắn nội dung để thêm đoạn này.'}</small>}
        </label>;
      })}
      <div className="tm-outline-actions">
        {active.name==='cost' && <button type="button" onClick={()=>act(addEstimate)}>{en?'Add a cost range':'Thêm khoảng chi phí'}</button>}
        {active.name==='weekend' && attachGuide && <button type="button" onClick={()=>act(attachGuide)}>{en?'Attach a published guide':'Gắn cẩm nang đã đăng'}</button>}
        {active.name==='day' && addPlaces && <button type="button" onClick={()=>act(addPlaces)}>{en?'Map my day':'Gắn các điểm dừng'}</button>}
        {active.name==='question' && startQuestion && <button type="button" onClick={()=>act(startQuestion)}>{en?'Invite recommendations':'Mở nhận gợi ý địa điểm'}</button>}
        {active.name!=='question' && attachPhotos && <button type="button" onClick={()=>act(attachPhotos)}>{en?'Add photos':'Thêm ảnh'}</button>}
      </div>
      <div className="tm-outline-finish">
        <button type="button" onClick={()=>select(undefined)}>{en?'Other prompts':'Gợi ý khác'}</button>
        <button type="button" onClick={()=>act(finish)}>{en?'Edit caption':'Chỉnh nội dung'}</button>
      </div>
    </div>:<div className="tm-outline-options">
      <small>{en?'Only sections you fill will be added after your text.':'Chỉ các đoạn bạn viết mới được thêm vào cuối bài.'}</small>
      {(Object.keys(outlines) as OutlineName[]).map(name=><button key={name} type="button"
        onClick={()=>choose(name)}>{outlines[name][en?'en':'vi'][0]}</button>)}
    </div>)}
  </div>;
}
