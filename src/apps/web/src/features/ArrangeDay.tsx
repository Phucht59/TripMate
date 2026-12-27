import { canMove, motion } from '@/lib/motion';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical, LockKeyhole } from 'lucide-react';
import { fitsVisit, inspectSlot, maxTripDays, minuteOfDay, tripSpan } from '@tripmate/api-contract';
import { Modal } from '@/components/tripmate/Controls';
import { operationKey } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import type { Stop, TripMutation, TripResult } from './journey';
import { ClockNotice } from './SlotNotice';

const calendarDate=(iso:string)=>iso.split('-').reverse().join('/');
type Change=Extract<TripMutation,{action:'copy-day'|'arrange-day'}>;
export type DayDraft={copy:boolean;day:Stop[];revision:number};
export function ArrangeDay({draft,data,close,save}:{
  draft:DayDraft; data:TripResult; close:(recheck?:boolean)=>void; save:(input:Change,target?:string)=>Promise<boolean>;
}){
  const {day,copy,revision}=draft;
  const t=useTranslate();
  const {trip}=data;
  const {startDate:start,endDate:end}=trip;
  const source=start?tripSpan(start,day[0].date):day[0].dayIndex!;
  const limit=start && end && !trip.automaticEnd?Math.min(maxTripDays,tripSpan(start,end)):maxTripDays;
  const [target,setTarget]=useState(()=>String(source<limit?source+1:Math.max(1,source-1)));
  const [order,setOrder]=useState(day);
  const [operationId,renew]=useState(operationKey);
  const [saving,setSaving]=useState(false);
  const [failed,setFailed]=useState(false);
  // After an uncertain reply, dismissing cannot promise cancellation.
  const recheckOnClose=useRef(false);
  const dismiss=()=>close(recheckOnClose.current);
  const [hover,setHover]=useState<number>();
  const [feedback,announce]=useState('');
  const stale=trip.revision!==revision;
  const list=useRef<HTMLOListElement>(null);
  const commit=useRef<HTMLButtonElement>(null);
  const pendingMove=useRef<{tops:Map<string,number>;focus?:HTMLButtonElement} | null>(null);
  // React may detach the focused row when keyed siblings swap positions.
  // Measure from the current visual position so quick reversals remain smooth.
  useLayoutEffect(()=>{
    const move=pendingMove.current;
    pendingMove.current=null;
    if(!move || !list.current)return;
    const rows=Array.from(list.current.querySelectorAll<HTMLElement>('[data-stop]'));
    if(move.focus?.isConnected){
      move.focus.focus({preventScroll:true});
      move.focus.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    const reduced=!canMove();
    const animations:Animation[]=[];
    const bounds=list.current.closest('.tm-dialog-body')?.getBoundingClientRect();
    if (!reduced) {
      const offsets=rows.map(row=>{
        const prior=move.tops.get(row.dataset.stop!);
        const rect=row.getBoundingClientRect();
        if(!bounds || prior===undefined || rect.bottom<bounds.top || rect.top>bounds.bottom)return 0;
        return Math.max(-rect.height,Math.min(rect.height,prior-rect.top));
      });
      rows.forEach((row,index)=>{
        if(!offsets[index])return;
        animations.push(row.animate([{transform:'translateY('+offsets[index]+'px)'},{transform:'none'}],
          {duration:motion.standardMs,easing:motion.easing}));
      });
    }
    return ()=>animations.forEach(a=>a.cancel());
  },[order]);
  useLayoutEffect(()=>{
    if (stale) {
      commit.current?.closest('dialog')?.querySelector<HTMLElement>('.tm-dialog-header h2')?.focus({preventScroll:true});
    } else if(failed && !saving)commit.current?.focus({preventScroll:true});
  },[failed,saving,stale]);
  const invalid=copy && (!Number.isInteger(+target) || +target<1 || +target>limit || +target===source);
  const date=copy && !invalid && start?new Date(Date.parse(start)+(+target-1)*86400000).toISOString().slice(0,10):null;
  const overflow=copy && data.activities.length+day.length>250;
  const preview=order.map((row,i)=>copy?{
    id:'preview.'+i,title:row.title,date,dayIndex:date?null:+target,time:row.time,placeId:row.placeId,
    ...(row.visit && {visit:{minutes:row.visit.minutes}}),
  }:{...row,time:day[i].time});
  const keep=copy?data.activities:data.activities.filter(s=>!day.some(row=>row.id===s.id));
  const together=[...keep,...preview];
  const checks=preview.map(row=>inspectSlot(together,row,trip.timezone));
  const overlaps=checks.some(check=>check.overlaps.length);
  const blocked=stale || invalid || overflow || saving || checks.some(check=>check.clockIssue==='gap') ||
    (!copy && day.every((s,i)=>s===order[i]));
  const reset=()=>{renew(operationKey());setFailed(false);};
  const move=(from:number,to:number,focus?:HTMLButtonElement)=>{
    if(from===to || !order[to] || saving || stale)return;
    if(order.slice(Math.min(from,to),Math.max(from,to)+1).some(s=>s.timeLocked)){
      announce(t('Mở khóa giờ trên lịch chung trước khi thay đổi.'));return;
    }
    const tops=new Map<string,number>();
    list.current?.querySelectorAll<HTMLElement>('[data-stop]').forEach(row=>{
      tops.set(row.dataset.stop!,row.getBoundingClientRect().top);
    });
    pendingMove.current={tops,focus};
    const next=order.slice();
    next.splice(to,0,...next.splice(from,1));
    setOrder(next);reset();
    announce(order[from].title+' · '+t('Thứ tự')+' '+(to+1)+' / '+next.length);
  };
  const apply=async()=>{
    if(blocked)return;
    setFailed(false);setSaving(true);
    const base={baseRevision:revision,operationId};
    const result=copy?await save({...base,action:'copy-day',first:day[0].id,targetDay:+target},date || 'Ngày '+target):
      await save({...base,action:'arrange-day',stopIds:order.map(s=>s.id)});
    if(result)close();
    else{recheckOnClose.current=true;setSaving(false);setFailed(true);}
  };
  const dropIndex=(x:number,y:number)=>{
    const element=document.elementFromPoint(x,y)?.closest<HTMLElement>('.tm-day-order [data-index]');
    return element?Number(element.dataset.index):undefined;
  };
  return <Modal title={t(copy?'Sao chép ngày':'Đổi thứ tự')} busy={saving} close={dismiss} className="tm-day-order"
    footer={<>
      {failed && !stale && <small role="alert">{t('Chưa xác nhận được thay đổi. Thử lại để kiểm tra trước khi gửi lại.')}</small>}
      <button type="button" className="tm-button" onClick={dismiss} disabled={saving}>{t(failed && !stale?'Đóng':'Hủy')}</button>
      <button type="button" ref={commit} className="tm-button tm-primary" onClick={()=>void apply()} disabled={blocked}>
        {t(saving?'Đang lưu…':failed?'Thử lại':overlaps?'Vẫn lưu lịch trùng':copy?'Sao chép ngày':'Áp dụng')}
      </button>
    </>}>
    {stale?<p role="alert">{t('Lịch trình đã thay đổi. Đóng và mở lại để kiểm tra.')}</p>:<>
      <strong>{t('Ngày')} {source}{day[0].date && ' · '+calendarDate(day[0].date)} · {day.length} {t('hoạt động')}</strong>
      {copy?<div className="tm-form">
        <label>{t('Sao chép sang ngày thứ')}<input type="number" inputMode="numeric" min={1} max={limit}
          value={target} disabled={saving} onChange={e=>{setTarget(e.target.value);reset();}}/></label>
        {invalid?<small role="alert">{t('Chọn một ngày khác trong chuyến.')} (1–{limit})</small>:
          <strong>{t('Ngày')} {target}{date && ' · '+calendarDate(date)}</strong>}
        {overflow && <small role="alert">{t('Chuyến đi có tối đa 250 hoạt động.')}</small>}
        <small>{t('Thêm vào lịch chung, giữ hoạt động đã có. Không sao chép khóa giờ, giờ mở cửa, ảnh, ghi chú hoặc lượt ghé.')}</small>
      </div>:<p>{t('Kéo hoặc dùng mũi tên để đổi vị trí. Giờ và phương tiện ở lại từng khung. Kiểm tra lại thời gian di chuyển.')}</p>}
      {!copy && <span role="status">{feedback || t('Chưa thay đổi lịch chung.')}</span>}
      {!invalid && <ol ref={list}>{order.map((row,i)=>{
        const time=preview[i].time;
        const closed=time && !copy && row.visit?.windows && !fitsVisit(minuteOfDay(time),row.visit);
        return <li key={row.id} data-stop={row.id} data-index={i} data-hover={hover===i}>
          {!copy && (row.timeLocked?<span className="tm-grip"><LockKeyhole size={17} aria-label={t('Đã cố định giờ')}/></span>:
            <span className="tm-grip" aria-hidden="true" onPointerDown={e=>{
              if(e.button!==0 || !e.isPrimary || saving)return;
              e.currentTarget.setPointerCapture(e.pointerId);
            }} onPointerMove={e=>{
              if(e.currentTarget.hasPointerCapture(e.pointerId))setHover(dropIndex(e.clientX,e.clientY));
            }} onPointerUp={e=>{
              if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
              const to=dropIndex(e.clientX,e.clientY);
              setHover(undefined);
              if(to!==undefined)move(i,to);
            }} onLostPointerCapture={()=>setHover(undefined)}><GripVertical size={19}/></span>)}
          <div>
            <strong>{row.title}</strong>
            <small>{row.time!==time && <><del>{row.time || t('Chưa xếp giờ')}</del> → </>}{time || t('Chưa xếp giờ')} · {row.visit?.minutes??60} {t('phút')}</small>
            {closed && <small className="tm-overlap">{t('Không đủ thời gian tham quan trong giờ mở cửa.')}</small>}
            <ClockNotice issue={checks[i].clockIssue}/>
            {checks[i].overlaps.map(({item,minutes})=><small className="tm-overlap" key={item.id}>
              {t('Trùng giờ')} · {minutes} {t('phút')} · {item.title}</small>)}
          </div>
          {!copy && !row.timeLocked && <div className="tm-day-arrows">{[-1,1].map(step=>{
            const Icon=step<0?ChevronUp:ChevronDown;
            return <button key={step} type="button" className="tm-icon-button" aria-label={t(step<0?'Đưa lên':'Đưa xuống')+' · '+row.title}
              aria-disabled={!order[i+step] || !!order[i+step]?.timeLocked || saving} onClick={event=>move(i,i+step,event.currentTarget)}><Icon size={19}/></button>;
          })}</div>}
        </li>;
      })}</ol>}
    </>}
  </Modal>;
}
