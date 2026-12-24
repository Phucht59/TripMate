import {useState} from 'react';
import type {z} from 'zod';
import type {prepTimeline} from '@tripmate/api-contract/journey';
import {useResource} from '@/lib/api';
import {usePageHidden} from '@/lib/pageVisibility';
import {useTranslate} from '@/lib/language';
import {Message} from '@/components/tripmate/Controls';
import type {Stop} from './journey';
import {states} from './BookingFields';

const stamp=(s:string)=>s.slice(0,10).split('-').reverse().join('/')+' '+s.slice(11);
export function BookingDay({tripId,rows,ordered}:{tripId:string;rows:Stop[];ordered?:Stop[]}){
  const t=useTranslate();
  const [open,show]=useState(false);
  const hidden=usePageHidden();
  const path='/v1/trips/'+tripId+'/preparation?details=timing';
  const query=useResource<z.infer<typeof prepTimeline>>(open&&!hidden?path:null,undefined,false,0,()=>path);
  const items=query.data?.items.filter(item=>rows.some(row=>item.stopIds.includes(row.id)))??[];
  return <details className="tm-booking-day" onToggle={event=>show(event.currentTarget.open)}>
    <summary>{t('Đặt chỗ và dự toán của tôi')}</summary>
    {open && !hidden && <>
      <Message error={query.error} loading={query.loading} retry={query.refresh}/>
      {query.data && (!items.length?<small>{t(ordered?'Chưa liên kết đặt chỗ với hoạt động trong ngày.':'Bạn chưa gắn đặt chỗ riêng với hoạt động này.')}</small>:<>
        {items.map(item=>{
          const linked=(ordered??rows).filter(row=>item.stopIds.includes(row.id));
          const first=linked[0];
          const counted=rows.some(row=>row.id===first.id);
          const active=['planned','booked','confirmed'].includes(item.state);
          const budget=item.estimate;
          return <div key={item.id}>
            <b>{linked.filter(stop=>rows.some(row=>row.id===stop.id)).map(stop=>stop.title).join(' · ')}</b>
            <small>{t(states[item.state])}{active && budget && (counted?' · '+new Intl.NumberFormat(document.documentElement.lang||'vi-VN',
              {style:'currency',currency:budget.currency}).format(budget.total):' · '+t('Đã tính ở ngày đầu liên kết'))}</small>
            {item.start && <small>{t('Giờ đặt cố định')} · <time>{stamp(item.start)}</time>{item.end && <> → <time>{stamp(item.end)}</time></>} · {item.zone}</small>}
          </div>;
        })}
        <small>{t(ordered?'Mỗi dự toán tính một lần ở ngày liên kết đầu tiên. Không ghi sổ chi.':'Chỉ bạn thấy đặt chỗ của mình. Bàn giao việc không chuyển đặt chỗ.')}</small>
      </>)}
    </>}
  </details>;
}
