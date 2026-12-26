import {useEffect,useRef,useState} from 'react';
import {useTranslate} from '@/lib/language';

// Optional, public demo bulletin. Match on the device. No coordinates,
// date, trip or account information is sent as part of this request.
type Bulletin={placeId:string;date:string;issuedAt:number;expiresAt:number;rainPercent:number};

function matches(value:unknown,place:string,date:string,now:number):value is Bulletin{
  if(!value || typeof value!=='object')return false;
  const item=value as Partial<Bulletin>;
  return item.placeId===place && item.date===date &&
    typeof item.rainPercent==='number' && Number.isInteger(item.rainPercent) &&
    item.rainPercent>=0 && item.rainPercent<=100 &&
    typeof item.issuedAt==='number' && typeof item.expiresAt==='number' &&
    item.issuedAt<=now && now<item.expiresAt && item.expiresAt-item.issuedAt<=86400000;
}

export function LocalOutlook({place,date,clock,zone}:{place:string;date:string;clock:Date;zone:string}){
  const t=useTranslate();
  const [state,set]=useState<'idle'|'pending'|'failed'|'missing'|Bulletin>('idle');
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null},[]);
  async function check(){
    if(active.current)return;
    const controller=new AbortController();
    active.current=controller;
    set('pending');
    const timer=setTimeout(()=>controller.abort(),4000);
    try{
      const result=await fetch('/assets/catalog/outlook.json',{
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
      });
      if(!result.ok || !result.headers.get('content-type')?.startsWith('application/json'))throw Error();
      const items:unknown=await result.json();
      if(!Array.isArray(items) || items.length>100)throw Error();
      const rows=items.filter(item=>matches(item,place,date,Date.now()));
      if(active.current===controller)set(rows.length===1?rows[0]:'missing');
    }catch{
      if(active.current===controller)set('failed');
    }finally{
      clearTimeout(timer);
      if(active.current===controller)active.current=null;
    }
  }
  const valid=matches(state,place,date,clock.getTime());
  return <>
    <small role="status">{state==='pending'?t('Đang tải…'):
      state==='failed'?t('Chưa tải được bản tin. Bạn vẫn có thể chọn phương án khi mưa.'):
      valid?<>{t('Bản tin mô phỏng · Khả năng mưa')} {state.rainPercent}% · {t('Cập nhật lúc')}{' '}
        <time dateTime={new Date(state.issuedAt).toISOString()}>
          {new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(state.issuedAt)}
        </time> · {zone}</>:
      t('Chưa có dự báo thời tiết cho điểm này.')}</small>
    <button className="tm-inline-action" type="button" disabled={state==='pending'} onClick={check}>
      {state==='failed'?t('Thử lại'):t('Kiểm tra bản tin mô phỏng')}
    </button>
  </>;
}
