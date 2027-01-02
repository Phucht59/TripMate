import type {ReactNode} from 'react';
import {ArrowDown,ArrowUp,ChevronDown} from 'lucide-react';
import type {z} from 'zod';
import {postSequence} from '@tripmate/api-contract/social';
import {useTranslate} from '@/lib/language';
import {maxTripDays} from '@tripmate/api-contract';

type Sequence=z.infer<typeof postSequence>;
const titles={list:'Danh sách địa điểm',diary:'Nhật ký chuyến đi',itinerary:'Lịch trình từng ngày'};
export function alignSequence(kind:Sequence['kind'],ids:string[],prior?:Sequence):Sequence{
  const stops=ids.map((placeId,index)=>{
    const saved=prior?.stops.find(item=>item.placeId===placeId);
    return {placeId,note:saved?.note??'',...(kind==='itinerary' && {day:saved?.day??prior?.stops[index-1]?.day??1})};
  });
  return {kind,stops};
}
type Props={ids:string[];names:(string|undefined)[];value?:Sequence;change:(value?:Sequence,ids?:string[])=>void;fixed?:boolean};
export function SequenceFields({ids,names,value,change,fixed}:Props){
  const t=useTranslate();
  if(ids.length<2 && !value)return null;
  const move=(index:number,offset:number)=>{
    if(!value)return;
    const next=ids.slice();
    next.splice(index+offset,0,...next.splice(index,1));
    change(alignSequence(value.kind,next,value),next);
  };
  return <div className="tm-sequence-fields">
    <label>{t('Cách trình bày các điểm')}
      <select name="sequenceKind" value={value?.kind??''} onChange={event=>{
        const kind=event.target.value as Sequence['kind']|'';
        change(kind?alignSequence(kind,ids,value):undefined);
      }}>
        <option value="">{t('Chỉ gắn địa điểm')}</option>
        {Object.entries(titles).map(([key,title])=><option value={key} key={key}>{t(title)}</option>)}
      </select>
    </label>
    {value && <>
      <small>{t('Chuyến mới dùng thứ tự và ngày đã chọn. Ghi chú và ảnh ở lại trong bài.')}</small>
      {value.stops.map(({placeId,note,day},index)=>{
        const name=names[index]??t('Điểm')+' '+(index+1);
        function update(patch:{note?:string;day?:number}){
          if(value)change({...value,stops:value.stops.map((stop,i)=>i===index?{...stop,...patch}:stop)});
        }
        return <div key={placeId} className="tm-sequence-entry">
          <header><strong>{index+1}. {name}</strong>
            {!fixed && <>
              <button type="button" className="tm-icon-button" disabled={!index} aria-label={t('Đưa lên')+' · '+name} onClick={()=>move(index,-1)}><ArrowUp size={18}/></button>
              <button type="button" className="tm-icon-button" disabled={index===ids.length-1} aria-label={t('Đưa xuống')+' · '+name} onClick={()=>move(index,1)}><ArrowDown size={18}/></button>
            </>}
          </header>
          {value.kind==='itinerary' && <label>{t('Ngày thứ')}
            <input type="number" min={1} max={maxTripDays} value={day??''} onChange={e=>update({day:e.target.value?Number(e.target.value):undefined})}/>
          </label>}
          <textarea rows={2} maxLength={240} aria-label={t('Ghi chú')+' · '+name} placeholder={t('Ghi chú cho điểm này')} value={note} onChange={e=>update({note:e.target.value})}/>
        </div>;
      })}
      {!postSequence.safeParse(value).success && <small role="alert">{t(ids.length<2?'Gắn ít nhất hai điểm hoặc chọn chỉ gắn địa điểm.':'Kiểm tra lại số ngày và thứ tự các điểm.')}</small>}
    </>}
  </div>;
}
export function SequenceSummary({value,names,row,compact}:{value:Sequence;names:(string|undefined)[];
  row?:(placeId:string,label:string)=>ReactNode;compact?:boolean}){
  const t=useTranslate();
  const stops=<ol>{value.stops.map(({placeId,note,day},index)=>{
      const label=(day?t('Ngày')+' '+day+' · ':'')+(names[index]??t('Điểm')+' '+(index+1));
      return <li key={placeId}>
        {row?.(placeId,label)??label}
        {note && <p>{note}</p>}
      </li>;
    })}</ol>;
  if(compact)return <details className="tm-sequence-summary tm-route-fold">
    <summary>
      <strong>{value.kind!=='list' && t(titles[value.kind])+' · '}{value.stops.length} {t('điểm')}</strong>
      <span>{names.slice(0,2).filter(Boolean).join(' → ')}{names.length>2?' …':''}</span>
      <ChevronDown size={16} aria-hidden/>
    </summary>
    {stops}
  </details>;
  return <section className="tm-sequence-summary">
    <strong>{t(titles[value.kind])}</strong>
    {stops}
  </section>;
}
