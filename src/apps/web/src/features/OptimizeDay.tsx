import { useEffect, useState } from 'react';
import { Clock3, ChevronDown, LockKeyhole } from 'lucide-react';
import { ClockNotice } from './SlotNotice';
import { localClockIssue } from '@tripmate/api-contract';
import { Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { operationKey } from '@/lib/api';
import { modeName, travelTime } from './driving';
import { optimizeDay, type TimedVisit } from './optimize';
import { hoursText } from './VisitFields';
import { clock, stay } from './visitTiming';

type Result=Awaited<ReturnType<typeof optimizeDay>>;
export function OptimizeDay({day,next,close,save,stale,editPin}:{
  editPin:(id:string)=>void;
  day:TimedVisit[];next?:TimedVisit;close:()=>void;stale:boolean;
  save:(ids:string[],times:string[],key:string)=>Promise<boolean>;
}){
  const t=useTranslate();
  const [result,setResult]=useState<Result>();
  const [attempt,retry]=useState(0);
  const [failed,setFailed]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState(false);
  const [key,resetKey]=useState(operationKey);
  const [locked,setLocked]=useState(()=>new Set(day.filter(row=>row.timeLocked).map(row=>row.stopId)));
  const [choices,setChoices]=useState(locked);
  const dirty=locked!==choices;
  const unpinned=day.filter(row=>!hasCoordinates(row.place?.coordinates));
  const missing=unpinned.length>0;
  const exit=hasCoordinates(next?.place?.coordinates)?next:undefined;
  const unknown=day.filter(row=>!row.visit?.windows).length;
  const modes=day.map((row,i)=>i && row.arrival?.from===day[i-1].stopId?row.arrival.mode:'auto');
  useEffect(()=>{
    if(missing || stale)return;
    const controller=new AbortController();
    const signal=controller.signal;
    const timer=setTimeout(()=>{
      void optimizeDay(day,exit,()=>!signal.aborted,locked)
        .then(plan=>{if(!signal.aborted)setResult(plan);}).catch(()=>{if(!signal.aborted)setFailed(true);});
    },0);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[day,exit,attempt,missing,stale,locked]);
  const duration=(s:number)=>s?travelTime(s,document.documentElement.lang):'0 '+t('phút');
  const issue=(stop:TimedVisit)=>stop.timezone?localClockIssue(stop.timezone,stop.date,stop.time):undefined;
  const gap=result?.stops.some(row=>issue(row)==='gap');
  const apply=async()=>{
    if(gap || !result?.improved || stale || dirty)return;
    setSaving(true);
    if(await save(result.stops.map(stop=>stop.stopId),result.stops.map(stop=>stop.time!),key))close();
    else {setSaveError(true);setSaving(false);}
  };
  const changed=result?.stops.filter(row=>row.time!==day.find(s=>s.stopId===row.stopId)?.time).length ?? 0;
  const delta=result?Math.round(result.before/60)-Math.round(result.after/60):0;
  const conflict=result && result.failed>=0?result.stops[result.failed]:undefined;
  return <Modal className="tm-optimize" title={t('Tối ưu lịch trình')} busy={saving} close={close}
    footer={<>
      {!!changed && result?.improved && !dirty && !stale && <span className="tm-rescheduled">{changed} {t('hoạt động đổi giờ',changed)}</span>}
      <button type="button" className="tm-button" disabled={saving} onClick={close}>{t('Đóng')}</button>
      {(dirty || failed) && !stale && <button type="button" className="tm-button tm-primary" onClick={()=>{
        setResult(undefined);setLocked(choices);resetKey(operationKey());setSaveError(false);setFailed(false);retry(attempt+1);
      }}>{t(failed?'Thử lại':'Tính lại')}</button>}
      {!gap && !dirty && result?.improved && !stale && <button className="tm-button tm-primary" type="button" disabled={saving} onClick={()=>void apply()}>{t(saving?'Đang lưu…':'Áp dụng lịch')}</button>}
    </>}>
    <strong>{day[0]?.day} · {day.length} {t('điểm đến')}</strong>
    {stale?<p role="alert">{t('Lịch trình đã thay đổi. Mở lại để tính lại tuyến.')}</p>:
     missing?<section className="tm-stack tm-pin-fixes">
       <p role="status">{t('Chưa tính được các chặng qua điểm thiếu ghim. Có thể đóng để giữ lịch thủ công.')}</p>
       {unpinned.map(stop=>{
         const i=day.indexOf(stop);
         return <div key={stop.stopId}>
           <div><strong>{stop.time || '—'} · {stop.title}</strong>
           <small>{[day[i-1]?.title,stop.title,day[i+1]?.title ?? exit?.title].filter(Boolean).join(' → ')}</small></div>
           <button type="button" className="tm-button" onClick={()=>editPin(stop.stopId)}>{t('Sửa ghim')}</button>
         </div>;
       })}
     </section>:
     failed?<p role="alert">{t('Không tính được đủ các chặng. Lịch trình vẫn được giữ nguyên.')}</p>:
     !result?<p role="status">{t('Đang so sánh thời gian di chuyển…')}</p>:<>
      {!dirty && <div className="tm-order-gain" data-conflict={!!conflict} role="status"><Clock3 size={19}/><div>
        <strong>{conflict?conflict.title+' · '+t(conflict.visit?.windows?.length===0?'Đóng cả ngày':'Chưa xếp được giờ phù hợp'):
          delta>0?t('Tiết kiệm khoảng')+' '+duration(delta*60):t(result.improved?'Đề xuất giờ ghé phù hợp':'Chưa tìm thấy tuyến nhanh hơn.')}</strong>
        {conflict?<span>{t('Kiểm tra giờ mở cửa, thời lượng và các giờ đã khóa.')}</span>:<>
          <span>{t('Di chuyển')} · {duration(result.before)}{delta!==0?' → '+duration(result.after):''}</span>
          {exit && <span>{t('Đã tính cả chặng đến')} {exit.title} · {exit.day}</span>}
          <span>{t('Tham quan')} · {duration(day.reduce((n,s)=>n+stay(s),0)*60)}
            {result.wait>0?' · '+t('Chờ mở cửa')+' '+duration(result.wait*60):''}</span>
        </>}
      </div></div>}
      <div className="tm-order-options">
        <details className="tm-locks">
          <summary><LockKeyhole size={16}/>{t('Cố định lịch hẹn')}{choices.size?' · '+choices.size:''}<ChevronDown size={18}/></summary>
          <small>{t('Lựa chọn ở đây chỉ áp dụng lần này. Mở khóa giờ chung tại lịch trình.')}</small>
          {day.map(row=><label key={row.stopId}>
            <input type="checkbox" checked={choices.has(row.stopId)} disabled={saving || row.timeLocked || !row.time} onChange={e=>{
              const fixed=new Set(choices);
              if(e.target.checked)fixed.add(row.stopId);
              else fixed.delete(row.stopId);
              setChoices(fixed);
            }}/>{row.time || '—'} · {row.title}{row.timeLocked && <LockKeyhole size={15} aria-label={t('Đã cố định giờ')}/>}
          </label>)}
        </details>
      </div>
      {!dirty && !conflict && <ol>{result.stops.map((row,i)=>{
        const prior=day.find(s=>s.stopId===row.stopId)!;
        const item=result.items[i];
        return <li key={row.stopId}><b>{i+1}</b>
          <div><strong>{row.title}</strong>
            <ClockNotice issue={issue(row)}/>
            {day.indexOf(prior)!==i && <small>{t('Thứ tự')} · {day.indexOf(prior)+1} → {i+1}</small>}
            {row.timeLocked && <small>{t('Đã cố định giờ')}</small>}
            <small>{i?t(modeName[modes[i]])+' · '+duration(result.legs[i-1]):t('Điểm xuất phát')}</small>
            <small>{stay(row)} {t('phút')}{hoursText(row.visit)?' · '+hoursText(row.visit):''}</small>
            {item.wait>0 && <small>{t('Chờ mở cửa')} · {duration(item.wait*60)}</small>}</div>
          <div><strong>{row.time}–{clock(item.end)}</strong>{prior.time!==row.time && prior.time && <small>{t('Giờ cũ')} {prior.time}</small>}</div>
        </li>;
      })}</ol>}
    </>}
    {unknown>0 && <small>{t('Chưa kiểm tra giờ mở cửa tại')} {unknown} {t('điểm đến')}. {t('Hãy kiểm tra trước khi đi.')}</small>}
    <small>{t('Giữ điểm đầu và phương tiện theo chặng. Giờ chưa khóa có thể thay đổi.')}
      {day.some(s=>!s.visit)?' '+t('Mặc định 60 phút mỗi điểm chưa đặt thời lượng.'):''}</small>
    {saveError && <p role="alert">{t('Chưa lưu được thứ tự. Hãy tải lại lịch trình.')}</p>}
  </Modal>;
}
