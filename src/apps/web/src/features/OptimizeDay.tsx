import {cafeListing,ListedVisit} from './CafeFacts';
import {quoteRoute,type RouteQuote} from './delayRoads';
import { useEffect, useId, useState } from 'react';
import { Clock3, ChevronDown, LockKeyhole } from 'lucide-react';
import { ClockNotice } from './SlotNotice';
import { localClockIssue,localClockValue,visitStarted } from '@tripmate/api-contract';
import { Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';
import { companionEnabled } from '@/lib/companion';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { operationKey } from '@/lib/api';
import { modeName, travelTime } from './driving';
import { MissingRoad, routeGuard, optimizeDay, type TimedVisit } from './optimize';
import { hoursText } from './VisitFields';
import { clock, stay } from './visitTiming';

type Result=Awaited<ReturnType<typeof optimizeDay>>;
export function OptimizeDay({day,prior,next,close,save,stale:changedPlan,editPin,quoteKey,onQuote,previewAt}:{
  previewAt:number;
  quoteKey:string;onQuote:(quote:RouteQuote|undefined)=>void;
  editPin:(id:string)=>void;
  day:TimedVisit[];prior:TimedVisit[];next?:TimedVisit;close:()=>void;stale:boolean;
  save:(ids:string[],times:string[],key:string,travelMinutes?:number[])=>Promise<boolean>;
}){
  const t=useTranslate();
  const [result,setResult]=useState<Result>();
  const [expired,expire]=useState(false);
  const [opened]=useState(()=>performance.now());
  const stale=changedPlan || expired;
  useEffect(()=>{
    const times=[...day,...(result?.stops??[])].map(row=>
      localClockValue(row.timezone??'Asia/Ho_Chi_Minh',row.date,row.time,row.occurrence));
    const first=Math.min(...times.filter((v):v is number=>typeof v==='number' && v>previewAt));
    if(!Number.isFinite(first))return;
    let timer:number;
    const tick=()=>{
      window.clearTimeout(timer);
      const remaining=first-previewAt-(performance.now()-opened);
      if(remaining<=0)expire(true);
      else timer=window.setTimeout(tick,Math.min(remaining,2147483647));
    };
    tick();
    document.addEventListener('visibilitychange',tick);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',tick);};
  },[day,result,opened,previewAt]);
  const [attempt,retry]=useState(0);
  const [failed,setFailed]=useState(false);
  const [failedLeg,atLeg]=useState(0);
  const [manual,setManual]=useState(new Map<number,number>());
  const [estimate,changeEstimate]=useState('');
  const estimateHint=useId();
  const validEstimate=/^[1-9]\d{0,3}$/.test(estimate) && Number(estimate)<=1440;
  const previewEstimate=()=>{
    if(stale || !failed || !failedLeg || !validEstimate)return;
    setManual(new Map(manual).set(failedLeg,Number(estimate)));
    setFailed(false);changeEstimate('');resetKey(operationKey());
  };
  const rows=next?[...day,next]:day;
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState(false);
  const [key,resetKey]=useState(operationKey);
  const [fixedVisits]=useState(()=>new Set(day.filter(row=>visitStarted(row,row.timezone??'Asia/Ho_Chi_Minh',previewAt)).map(row=>row.stopId)));
  const [locked,setLocked]=useState(()=>new Set(day.filter(row=>row.timeLocked || fixedVisits.has(row.stopId)).map(row=>row.stopId)));
  const [choices,setChoices]=useState(locked);
  const dirty=locked!==choices;
  const unpinned=day.filter(row=>!hasCoordinates(row.place?.coordinates));
  const missing=unpinned.length>0;
  const enteringMinutes=companionEnabled && !missing && !stale && failed && !!failedLeg && !!estimate;
  const exit=hasCoordinates(next?.place?.coordinates)?next:undefined;
  const unknown=day.filter(row=>!row.visit?.windows).length;
  const modes=day.map((row,i)=>i && row.arrival?.from===day[i-1].stopId?row.arrival.mode:'auto');
  useEffect(()=>{
    if(missing || stale)return;
    const controller=new AbortController();
    const signal=controller.signal;
    const timer=setTimeout(()=>{
      void optimizeDay(day,exit,()=>!signal.aborted,locked,manual,prior,previewAt)
        .then(plan=>{
          if(signal.aborted)return;
          setResult(plan);
          // The user has not yet approved any reordering. Quote only the
          // original sequence, excluding the onward leg to the next day.
          onQuote(quoteRoute(quoteKey,day,plan.originalLegs,Date.now()));
        }).catch(error=>{
          if(!signal.aborted){
            atLeg(routeGuard && error instanceof MissingRoad?error.index:0);
            setFailed(true);
          }
        });
    },0);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[day,exit,attempt,missing,stale,locked,manual,prior,quoteKey,onQuote,previewAt]);
  const duration=(s:number)=>s?travelTime(s,document.documentElement.lang):'0 '+t('phút');
  const estimateDuration=(s:number)=>(companionEnabled?'≈ ':'')+duration(s);
  const issue=(stop:TimedVisit)=>stop.timezone?localClockIssue(stop.timezone,stop.date,stop.time):undefined;
  const gap=result?.stops.some(row=>issue(row)==='gap');
  const apply=async()=>{
    if(gap || !result?.improved || stale || dirty)return;
    setSaving(true);
    if(await save(result.stops.map(stop=>stop.stopId),result.stops.map(stop=>stop.time!),key,result.travelMinutes))close();
    else {setSaveError(true);setSaving(false);}
  };
  const changed=result?.stops.filter(row=>row.time!==day.find(s=>s.stopId===row.stopId)?.time).length ?? 0;
  const delta=result?Math.round(result.before/60)-Math.round(result.after/60):0;
  const conflict=result && result.failed>=0?result.stops[result.failed]:undefined;
  const fixedPair=companionEnabled && day.length===2 && result && !result.improved && !conflict && !result.issue;
  const en=document.documentElement.lang==='en';
  return <Modal sheet className="tm-optimize" title={t('Tối ưu lịch trình')} busy={saving} close={close}
    footer={<>
      {!!changed && result?.improved && !dirty && !stale && <span className="tm-rescheduled">{changed} {t('hoạt động đổi giờ',changed)}</span>}
      <button type="button" className="tm-button" disabled={saving} onClick={close}>{t('Đóng')}</button>
      {enteringMinutes ? <button type="button" className="tm-button tm-primary" disabled={!validEstimate}
        onClick={previewEstimate}>{t('Xem trước')}</button> : (dirty || failed) && !stale && <button type="button" className="tm-button tm-primary" onClick={()=>{
        if(failed){setManual(new Map());changeEstimate('');}
        setResult(undefined);setLocked(choices);resetKey(operationKey());setSaveError(false);setFailed(false);retry(attempt+1);
      }}>{t(failed?'Thử lại':'Tính lại')}</button>}
      {!gap && !dirty && result?.improved && !stale && <button className="tm-button tm-primary" type="button" disabled={saving} onClick={()=>void apply()}>{t(saving?'Đang lưu…':'Áp dụng lịch')}</button>}
    </>}>
    <strong>{day[0]?.day} · {day.length} {t('điểm đến')}</strong>
    {stale?<p role="alert">{expired?(en?'A stop has started. Reopen to calculate a new route.':'Đã đến giờ một hoạt động. Mở lại để tính tuyến mới.'):t('Lịch trình đã thay đổi. Mở lại để tính lại tuyến.')}</p>:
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
     failed && failedLeg?<section className="tm-stack tm-route-estimate">
       <div role="alert">
         <strong>{rows[failedLeg-1].title} → {rows[failedLeg].title}</strong>
         <p>{t('Chưa tải được tuyến.')}</p>
       </div>
       <label>{t('Thời gian tự nhập')}<span className="tm-minute-input">
         <input inputMode="numeric" value={estimate} placeholder="—" maxLength={4}
         aria-invalid={!!estimate && !validEstimate} aria-describedby={estimate ? estimateHint : undefined}
         onChange={e=>changeEstimate(e.target.value)} onKeyDown={e=>{
           if(e.key==='Enter' && !e.nativeEvent.isComposing){e.preventDefault();previewEstimate()}
         }}/><span>{t('phút')}</span></span></label>
       {estimate && <small id={estimateHint} role="status">{t(validEstimate?'Chỉ xem trước, giữ nguyên thứ tự.':'Nhập từ 1 đến 1.440 phút.')}</small>}
       {estimate && !companionEnabled && <button type="button" className="tm-button" disabled={!validEstimate}
         onClick={previewEstimate}>{t('Xem theo thời gian tự nhập')}</button>}
     </section>:
     failed?<p role="alert">{t('Không tính được đủ các chặng. Lịch trình vẫn được giữ nguyên.')}</p>:
     !result?<p role="status">{t('Đang so sánh thời gian di chuyển…')}</p>:<>
      {(fixedVisits.size>0 || result.blocked) && <small>{en?'Past and completed visits stay in place. Only future times can change.':'Giữ nguyên các điểm đã qua hoặc đã đến. Chỉ đổi giờ sắp tới.'}</small>}
      {!!manual.size && <div className="tm-route-manual">{t('Ước tính riêng. Giữ thứ tự hiện tại.')}
        <button type="button" className="tm-inline-action" disabled={saving} onClick={()=>{
          setManual(new Map());setResult(undefined);resetKey(operationKey());setSaveError(false);
        }}>{t('Bỏ ước tính và tải lại tuyến')}</button>
      </div>}
      {result.matrixFailed && <p className="tm-route-manual">{t('Chưa so sánh được tuyến khác. Chỉ tính giờ theo thứ tự hiện tại.')}</p>}
      {!dirty && result.issue && <p role="alert" className="tm-route-manual">
        <strong>{rows[result.issue.index]?.title}</strong> · {t(result.issue.reason==='overnight'?'Hoạt động hôm trước chưa kết thúc. Kiểm tra giờ bắt đầu ngày này.':result.issue.reason==='clock'?'Giờ địa phương không rõ hoặc có đổi giờ trong lúc ghé. Hãy chọn lại giờ.':'Không đủ thời gian di chuyển trước điểm hẹn. Kiểm tra cả lịch ngày kế tiếp.')}
      </p>}
      {!dirty && !result.issue && <div className="tm-order-gain" data-conflict={!!conflict} role="status"><Clock3 size={19}/><div>
        <strong>{conflict?conflict.title+' · '+t(conflict.visit?.windows?.length===0?'Đóng cả ngày':'Chưa xếp được giờ phù hợp'):
          fixedPair || result.matrixFailed || manual.size?t(result.improved?'Đề xuất giờ ghé phù hợp':'Giữ lịch hiện tại'):delta>0?t('Tiết kiệm khoảng')+' '+duration(delta*60):t(result.improved?'Đề xuất giờ ghé phù hợp':'Chưa tìm thấy tuyến nhanh hơn.')}</strong>
        {conflict?<span>{t('Kiểm tra giờ mở cửa, thời lượng và các giờ đã khóa.')}</span>:<>
          {fixedPair && <span>{day.every(stop=>locked.has(stop.stopId))
            ? (en?'Both appointments are locked, so the two stops cannot be swapped.':'Không thể đảo hai điểm vì cả hai giờ hẹn đã khóa.')
            : (en?'Swapping the two stops would reverse the start and destination.':'Đảo hai điểm sẽ đổi cả điểm đi và điểm đến.')}</span>}
          <span>{t('Di chuyển')} · {estimateDuration(result.before)}{delta!==0?' → '+estimateDuration(result.after):''}</span>
          {exit && <span>{t('Đã tính cả chặng đến')} {exit.title} · {exit.day} · {estimateDuration(result.legs[day.length-1])}{manual.has(day.length)?' · '+t('Thời gian tự nhập'):''}</span>}
          <span>{t('Tham quan')} · {duration(day.reduce((n,s)=>n+stay(s),0)*60)}
            {result.wait>0?' · '+t('Chờ mở cửa')+' '+duration(result.wait*60):''}</span>
        </>}
      </div></div>}
      <div className="tm-order-options">
        <details className="tm-locks">
          <summary><LockKeyhole size={16}/>{t('Cố định lịch hẹn')}{choices.size?' · '+choices.size:''}<ChevronDown size={18}/></summary>
          <small>{t('Lựa chọn ở đây chỉ áp dụng lần này. Mở khóa giờ chung tại lịch trình.')}</small>
          {day.map(row=><label key={row.stopId}>
            <input type="checkbox" checked={choices.has(row.stopId)} disabled={saving || row.timeLocked || fixedVisits.has(row.stopId) || !row.time} onChange={e=>{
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
            {row.priority && <small>{t('Giữ vị trí ưu tiên')}</small>}
            {i===day.length-1 && <small>{t('Giữ điểm cuối')}</small>}
            {manual.has(i) && <small>{t('Thời gian tự nhập')}</small>}
            {row.timeLocked && <small>{t('Đã cố định giờ')}</small>}
            <small>{i?t(modeName[modes[i]])+' · '+estimateDuration(result.legs[i-1]):t('Điểm xuất phát')}</small>
            <small>{row.visit?stay(row)+' '+t('phút'):t('Tạm tính 60 phút')}</small>
            {row.visit?.windows ?
              <small>{t('Khung giờ')} · {hoursText(row.visit) || t('Đóng cả ngày')}</small> :
              row.place && cafeListing(row.place.id)?
                <ListedVisit id={row.place.id} time={row.time} date={row.date} minutes={stay(row)} zone={row.timezone??''}/> :
                <small>{t('Chưa rõ giờ mở cửa')}</small>}
            {item.wait>0 && <small>{t('Chờ mở cửa')} · {duration(item.wait*60)}</small>}</div>
          <div><strong>{row.time}–{clock(item.end)}</strong>{prior.time!==row.time && prior.time && <small>{t('Giờ cũ')} {prior.time}</small>}</div>
        </li>;
      })}</ol>}
    </>}
    {next && !exit && <small>{t('Chưa tính chặng sang ngày sau do thiếu ghim.')}</small>}
    {exit && !exit.time && <small>{t('Chưa biết giờ hẹn tiếp theo để kiểm tra thời gian đến.')}</small>}
    {!!result && !failed && !stale && !missing && <>
    {unknown>0 && <small>{document.documentElement.lang.startsWith('en')?'Hours not confirmed for this date':'Chưa xác nhận giờ theo ngày ghé'} · {unknown} {t('điểm đến')}.</small>}
    <small>{t('Giữ điểm đầu, điểm cuối, vị trí ưu tiên và phương tiện theo chặng. Giờ chưa khóa có thể thay đổi.')}
      {day.some(s=>!s.visit)?' '+t('Mặc định 60 phút mỗi điểm chưa đặt thời lượng.'):''}</small>
    </>}
    {saveError && !stale && <p role="alert">{t('Chưa lưu được thứ tự. Hãy tải lại lịch trình.')}</p>}
  </Modal>;
}
