import {LockKeyhole} from 'lucide-react';
import {useLanguage} from '@/lib/language';

type ReasonMap=Record<string,string>;
type Stop={id:string;name:string};
export type ReasonProps={values:ReasonMap;change:(notes:ReasonMap)=>void};

export function notesFor(ids:string[],values:ReasonMap){
  const rows=ids.flatMap(placeId=>{
    const text=Object.hasOwn(values,placeId)?values[placeId].trim():'';
    return text?[{placeId,text}]:[];
  });
  return rows.length?{privateNotes:rows}:{};
}

export function PrivateReasons({places,values,change,disabled}:ReasonProps & {places:Stop[];disabled:boolean}){
  const en=useLanguage(s=>s.language==='en');
  if(!places.length)return null;
  return <details className="tm-journey-settings tm-stop-reasons">
    <summary><LockKeyhole aria-hidden size={16}/>{en?'Private notes':'Ghi chú riêng'}</summary>
    <small>{en?'Saved with each stop when you confirm. Only you can read these notes.':
      'Lưu cùng điểm dừng khi xác nhận. Chỉ bạn đọc được.'}</small>
    {places.map(({id,name})=><label key={id}>{name}
      <textarea rows={2} maxLength={500} disabled={disabled} aria-label={(en?'Private note':'Ghi chú riêng')+' · '+name}
        placeholder={en?'Why go here?':'Điều bạn muốn làm ở đây'}
        value={Object.hasOwn(values,id)?values[id]:''} onChange={e=>change({...values,[id]:e.target.value})}/>
    </label>)}
  </details>;
}
