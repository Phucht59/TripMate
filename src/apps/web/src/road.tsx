import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,CalendarDays,Clock3,CloudOff,Trash2,Wifi} from 'lucide-react';
import {expenseCategories} from '@tripmate/api-contract/journey';
import {money,parseMinor} from './features/expenseMoney';
import type {TripResult} from './features/journey';
import {useSession} from './lib/session';
import {useTranslate,useLanguage} from './lib/language';
import {api,operationKey,TripMateError} from './lib/api';
import {useTripGrantSignal} from './lib/chatSignal';
import {useDisconnected,usePageHidden} from './lib/pageVisibility';
import {currentPack as valid,dataSize,getPack,race,roadEvent,setPack,storeFailure,type LocalPack,type Pack,type PendingCost} from './lib/roadStore';
import './road.css';

const denied='Bản tải đã bị khóa. Không có khoản nào được gửi tự động.';
const stale='Lịch đã đổi. Kiểm tra chuyến trước khi xác nhận khoản riêng.';
const expired='Bản tải đã hết hạn. Kết nối mạng để xử lý khoản chờ và tải lại lịch.';
const again='Chưa kiểm tra được quyền. Kết nối mạng và thử lại.';
const stamp=(value:number,timeZone:string)=>new Date(value).toLocaleString(useLanguage.getState().language==='vi'?'vi-VN':'en-GB',{timeZone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
type View={local?:LocalPack;error?:string;role?:string;revision?:number};

// Some restored documents report navigator.onLine even when no requests
// can leave the browser. Probe a public, uncached resource, never a denial.
async function reachable(){
  try{
    await fetch('/road-worker.js',{method:'HEAD',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(3500)});
    return true;
  }catch{return false}
}

function Road(){
  const {user,verified,ready,generation}=useSession();
  const t=useTranslate();
  const [unreachable,setUnreachable]=useState(false);
  const disconnected=useDisconnected(()=>setUnreachable(false));
  const offline=disconnected || unreachable;
  useEffect(()=>{
    if(!unreachable || disconnected)return;
    const probe=async()=>{if(await reachable())setUnreachable(false)};
    const timer=window.setInterval(probe,5000);
    window.addEventListener('focus',probe);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',probe)};
  },[unreachable,disconnected]);
  const hidden=usePageHidden();
  return <main>
    <header>{offline?<b>TripMate</b>:<a href="/today"><ArrowLeft size={18}/>TripMate</a>}<span>{offline?<CloudOff size={18}/>:<Wifi size={18}/>}{t(offline?'Mất kết nối':'Có mạng')}</span></header>
    {hidden || !ready ? <p>{t('Đang kiểm tra…')}</p>:!user || !verified?<p>{t('Đăng nhập lại để mở bản đã tải.')}</p>:
      <Reader onDown={setUnreachable} key={generation+'-'+offline} uid={user.uid} login={user.metadata.lastSignInTime??''} offline={offline} generation={generation}/>}
  </main>;
}

function Reader({uid,login,offline,generation,onDown}:{onDown:(value:boolean)=>void;uid:string;login:string;offline:boolean;generation:number}){
  const t=useTranslate();
  const [view,show]=useState<View>();
  const [attempt,retry]=useState(0);
  const [busy,lock]=useState(false);
  const [message,inform]=useState('');
  const [confirm,ask]=useState(false);
  const [reviews,reviewPayment]=useState<Record<string,number>>({});
  const [amount,change]=useState('');
  const [category,choose]=useState<string>('Ăn uống');
  const refresh=()=>{show(undefined);retry(x=>x+1)};
  const local=view?.local;
  const pack=local?.pack;
  const onlineRole=offline?undefined:view?.role;
  useTripGrantSignal(onlineRole?pack?.trip:undefined,onlineRole,uid,refresh);
  useEffect(()=>{
    let stopped=false;
    const signal=new AbortController();
    const channel='BroadcastChannel' in window?new BroadcastChannel(roadEvent):undefined;
    if(channel)channel.onmessage=refresh;
    async function read():Promise<View>{
      const local=await getPack(uid);
      if(!local)return {error:'Chưa có bản tải cho tài khoản này. Chọn một chuyến ở Hôm nay để bắt đầu.'};
      const {pack}=local;
      if(!pack.login)return {local,error:denied};
      if(offline){
        if(!login || login!==pack.login)return {local,error:again};
        return valid(pack)?{local}:{local,error:expired};
      }
      try{
        const fresh=await api<TripResult>('/v1/trips/'+pack.trip,{generation,signal:signal.signal});
        if(fresh.role==='VIEWER' || !fresh.offlineGrant || fresh.offlineGrant!==pack.grant)return {local,error:denied};
        return {local,role:fresh.role,revision:fresh.trip.revision};
      }catch(error){
        if(!stopped && error instanceof TripMateError && error.status===503 && !await reachable() && !stopped)onDown(true);
        return {local,error:error instanceof TripMateError && [401,403,404,410].includes(error.status)?denied:again};
      }
    }
    void read().then(result=>{if(!stopped)show(result)},()=>{if(!stopped)show({error:storeFailure})});
    return ()=>{stopped=true;signal.abort();channel?.close()};
  },[attempt,uid,login,offline,generation,onDown]);
  useEffect(()=>{
    if(!pack || view?.error || !valid(pack))return;
    const check=window.setInterval(()=>{
      if(!valid(pack))refresh();
    },1500);
    return ()=>clearInterval(check);
  },[pack,view?.error]);
  if(!view)return <p role="status">{t('Đang kiểm tra…')}</p>;

  async function write(next:Pack|undefined,success:string){
    if(!local)return;
    const stamp=await setPack(uid,local.stamp,next);
    reviewPayment(current=>Object.fromEntries(Object.entries(current).filter(([id])=>next?.costs.some(cost=>cost.operationId===id))));
    if(next)show({...view,local:{pack:next,stamp}});
    else{ask(false);refresh()}
    inform(success);
  }
  async function run(action:()=>Promise<void>){
    if(busy)return;
    lock(true);inform('');
    try{await action()}
    catch(error){
      if(error instanceof TripMateError){
        if([401,403,404,410].includes(error.status)){show({local,error:denied});return}
        if(error.code==='conflict'){refresh();inform(stale);return}
        inform(error.status===503?'Chưa nhận biên nhận. Thử lại cùng khoản này.':error.message);
      }else inform(error instanceof Error && error.message===race?race:storeFailure);
    }finally{lock(false)}
  }

  const remove=local && <footer>
    {confirm?<><p>{t('Xóa lịch và mọi khoản chưa gửi trên thiết bị? Khoản đã ghi trên máy chủ sẽ được giữ nguyên.')}</p>
      <button disabled={busy} onClick={()=>ask(false)}>{t('Giữ lại')}</button>
      <button disabled={busy} onClick={()=>void run(()=>write(undefined,'Đã xóa bản tải.'))}>{t('Xác nhận xóa')}</button></>:
      <button disabled={busy} onClick={()=>ask(true)}><Trash2 size={17}/>{t('Xóa bản tải')}</button>}
  </footer>;
  const status=message && <p role="status">{t(message)}</p>;
  if(!local || !pack || view.error)return <section>
    <h1>{t('Lịch mang theo')}</h1><p role="alert">{t(view.error??again)}</p>{status}
    <button onClick={refresh}>{t('Thử lại')}</button>
    {!offline && <a href="/today">{t('Hôm nay')}</a>}{remove}
  </section>;
  const path='/v1/trips/'+pack.trip;
  const expiredNow=!valid(pack);
  const changed=view.revision!==undefined && view.revision!==pack.revision;
  const needsReview=changed || pack.costs.some(row=>reviews[row.operationId]!==undefined || (view.revision!==undefined && row.revision!==view.revision));
  const state=expiredNow?'Hết hạn':needsReview?'Cần xử lý':pack.costs.length?'Đang chờ':offline?'Bản trên máy':'Đã đồng bộ';
  async function sync(row:PendingCost,current:Pack,revision:number,separate=false){
    if(separate && reviews[row.operationId]!==revision)return;
    const result=await api<{operationId:string}>(path+'/expenses',{method:'POST',generation,body:{
      operationId:row.operationId,baseRevision:revision,offlineGrant:current.grant,
      originalAmount:row.amount,currency:'VND',category:row.category,note:'',splitWith:[],
      independentPrivate:true,visibility:'private',...(separate && {separatePayment:true}),
    }}).catch(error=>{
      if(error instanceof TripMateError && error.code==='possible-booking-payment'){
        reviewPayment(previous=>({...previous,[row.operationId]:revision}));return;
      }
      throw error;
    });
    if(!result)return;
    if(result.operationId!==row.operationId)throw new TripMateError(503,'authority-unavailable');
    await write({...current,costs:current.costs.filter(item=>item.operationId!==row.operationId)},'Đã ghi vào chi phí riêng.');
  }
  const value=parseMinor(amount,0,useLanguage.getState().language);
  const zoneName=new Intl.DateTimeFormat(useLanguage.getState().language==='vi'?'vi-VN':'en-GB',{
    timeZone:pack.zone,timeZoneName:'longGeneric',
  }).formatToParts(pack.downloaded).find(part=>part.type==='timeZoneName')?.value ?? pack.zone;
  return <>
    <section className="road-pass" data-expired={expiredNow}>
    <p className="label"><CalendarDays size={17}/>{t('Lịch mang theo')}</p>
    <h1>{expiredNow?t('Bản tải hết hạn'):pack.title}</h1>
    <div className="road-state" aria-live="polite">
      <strong>{t(state)}</strong>
      {pack.costs.length>0 && <span> · {pack.costs.length} {t('khoản riêng chưa xác nhận')}</span>}
    </div>
    <small className="stamps"><span>{t('Đã tải lúc')} · {stamp(pack.downloaded,pack.zone)}</span><span>{t('Hết hạn')} · {stamp(pack.until,pack.zone)}</span></small>
    <small className="road-zone" title={pack.zone}><Clock3 size={14} aria-hidden="true"/>{zoneName}</small>
    </section>
    {changed && <p role="alert">{t(stale)} <a href={'/trips/'+pack.trip+'/planner'}>{t('Xem lịch mới')}</a></p>}
    <div className="columns">
      <section>
        {expiredNow?<p>{t('Lịch mang theo đã hết hạn. Bạn có thể kiểm tra từng khoản chờ khi đã kết nối và tải lịch mới sau khi xử lý xong.')}</p>:<>
          <h2>{t('Điểm đã chọn')}</h2>
          <ol>{pack.stops.map((stop,i)=><li key={i}>
            <time>{stop.date.slice(5).split('-').reverse().join('/')}<b>{stop.time??'—'}</b></time>
            <div><strong>{stop.title}</strong>{stop.location && <p>{stop.location}</p>}{stop.note && <p>{stop.note}</p>}</div>
          </li>)}</ol>
          {pack.contact && <p><b>{t('Liên hệ')}</b> · {pack.contact}</p>}
          <small>{t('Chỉ có các mục bạn đã tải. Khi mất mạng, lịch và quyền có thể đã thay đổi.')}</small>
        </>}
      </section>
      <section>
        <h2>{t('Chi phí riêng')}</h2>
        {message!==stale && status}
        <h3>{t('Chờ gửi')} · {pack.costs.length}</h3>
        {pack.costs.map(row=><article key={row.operationId}>
          <strong>{money(row.amount,'VND')}</strong> · {t(row.category)}
          {!offline && view.revision && (reviews[row.operationId]===view.revision?<div role="alert">
            <p>{t('Bạn đã ghi một đặt chỗ cùng số tiền và loại tiền. Kiểm tra sổ riêng trước khi ghi thêm.')}</p>
            <button disabled={busy} onClick={()=>void run(()=>sync(row,pack,view.revision!,true))}>
              {t('Đây là khoản khác, tôi muốn ghi thêm.')}</button>
            <button disabled={busy} onClick={()=>void run(()=>write({...pack,costs:pack.costs.filter(entry=>entry.operationId!==row.operationId)},'Đã bỏ khoản chờ trên máy.'))}>
              {t('Đã ghi rồi, bỏ khoản chờ này')}</button>
          </div>:<button disabled={busy} onClick={()=>void run(()=>sync(row,pack,view.revision!))}>
            {t(expiredNow?'Xác nhận lại khoản riêng':row.revision===view.revision?'Gửi vào sổ riêng':'Xác nhận theo lịch mới')}
          </button>)}
        </article>)}
        <small>{t('Khi có mạng, bạn chọn gửi từng khoản sau khi TripMate kiểm tra quyền.')}</small>
        {!expiredNow && <form onSubmit={e=>{e.preventDefault();if(!value || !valid(pack))return;
          void run(async()=>{
            const cost={amount:value,operationId:operationKey(),revision:pack.revision,category};
            await write({...pack,costs:[...pack.costs,cost]},'Đã lưu trên máy. Chưa ghi vào sổ.');
            change('');
          })}}>
          <label>{t('Số tiền (VND)')}<input inputMode="numeric" autoComplete="off" name="amount" placeholder={useLanguage.getState().language==='vi'?'125.000':'125,000'} value={amount} maxLength={16} onChange={e=>change(e.target.value)}/></label>
          {!!amount && !value && <small role="alert">{t('Nhập số nguyên dương, tối đa 1.000.000.000 ₫.')}</small>}
          <label>{t('Hạng mục')}<select value={category} onChange={e=>choose(e.target.value)}>{expenseCategories.map(item=><option value={item} key={item}>{t(item)}</option>)}</select></label>
          <button className="primary" disabled={!value || busy}>{t('Lưu trên máy')}</button>
        </form>}
      </section>
    </div>
    <small className="road-size">{dataSize(pack).toLocaleString(document.documentElement.lang||'vi')} {t('byte dữ liệu trước mã hóa')}</small>
    {remove}
  </>;
}
createRoot(document.getElementById('road')!).render(<Road/>);
