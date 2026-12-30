import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Download,ChevronRight,MapPinned} from 'lucide-react';
import './tripOperations.css';
import {Modal} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {api,TripMateError} from '@/lib/api';
import {dataSize,getPack,prepareShell,race,roadPath,setPack,storeFailure,type Pack} from '@/lib/roadStore';
import type {TripResult} from './journey';

type Plan=Exclude<TripResult,{role:'VIEWER'}>;
export function RoadDownload({plan}:{plan:Plan}){
  const t=useTranslate();
  const [open,show]=useState(false);
  const user=useSession(s=>s.user);
  const [local,remember]=useState<Pick<Pack,'trip'|'grant'|'downloaded'|'until'> & {owner:string}>();
  useEffect(()=>{
    if(!user || open)return;
    let ignore=false;
    let expiry:number|undefined;
    void getPack(user.uid).then(value=>{
      if(ignore)return;
      if(!value){remember(undefined);return;}
      const {trip,grant,downloaded,until}=value.pack;
      if(until<=Date.now() || value.pack.login!==(user.metadata.lastSignInTime??'')){remember(undefined);return}
      expiry=window.setTimeout(()=>remember(undefined),Math.max(0,until-Date.now()));
      remember({trip,grant,downloaded,until,owner:user.uid});
    }).catch(()=>{if(!ignore)remember(undefined)});
    return ()=>{ignore=true;window.clearTimeout(expiry)};
  },[user,open]);
  const valid=user && local && local.owner===user.uid && local.trip===plan.trip.id &&
    local.grant===plan.offlineGrant && !open;
  return <>
    {valid && <div className="tm-road-shortcut">
      <a className="tm-button" href={roadPath}><MapPinned size={18} aria-hidden="true"/>{t('Mở bản đã tải')}<ChevronRight size={16} aria-hidden="true"/></a>
      <DownloadTime pack={local}/>
    </div>}
    <button type="button" className="tm-text-button tm-prep-open tm-road-open" onClick={()=>show(true)}>
      <Download size={18} aria-hidden="true"/>{t('Mang theo khi mất mạng')}<ChevronRight size={16} aria-hidden="true"/>
    </button>
    {open && <DownloadForm plan={plan} close={()=>show(false)}/>}
  </>;
}

function DownloadTime({pack}:{pack:Pick<Pack,'downloaded'|'until'>}){
  const en=document.documentElement.lang==='en';
  const date=new Intl.DateTimeFormat(en?'en-GB':'vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'});
  return <small className="tm-road-dates">{en?'Selected stops':'Điểm đã chọn'}
    <span><time dateTime={new Date(pack.downloaded).toISOString()}>{date.format(pack.downloaded)}</time> → <time dateTime={new Date(pack.until).toISOString()}>{date.format(pack.until)}</time></span>
  </small>;
}

function DownloadForm({plan,close}:{plan:Plan;close:()=>void}){
  const t=useTranslate();
  const {user,generation}=useSession();
  const [selected,pick]=useState<string[]>([]);
  const [address,includeAddress]=useState(false);
  const [notes,includeNotes]=useState(false);
  const [contact,changeContact]=useState('');
  const [phase,setPhase]=useState<'prepare'|'check'|'save'>();
  const task=useRef<AbortController|null>(null);
  const submit=useRef<HTMLButtonElement>(null);
  const saved=useRef<HTMLAnchorElement>(null);
  const busy=!!phase;
  const writing=phase==='save';
  const progress=phase==='prepare'?t('Đang chuẩn bị trang ngoại tuyến…'):
    phase==='check'?t('Đang kiểm tra quyền và lịch trình…'):t('Đang lưu trên thiết bị…');
  useLayoutEffect(()=>()=>task.current?.abort(),[]);
  function cancel(){
    if(writing)return;
    task.current?.abort();
    task.current=null;
    setPhase(undefined);
    submit.current?.focus({preventScroll:true});
  }
  const [message,setMessage]=useState('');
  const [done,setDone]=useState<Pick<Pack,'downloaded'|'until'>>();
  useLayoutEffect(()=>{if(done)saved.current?.focus()},[done]);
  const stops=plan.activities.filter(stop=>stop.date).sort((a,b)=>(a.date!+(a.time??'~')).localeCompare(b.date!+(b.time??'~')));
  const selectedStops=stops.filter(stop=>selected.includes(stop.id)).map(stop=>({
    title:stop.title,date:stop.date!,time:stop.time??undefined,
    location:address?stop.location:undefined,note:notes?stop.sharedNote:undefined,
  }));
  const content={stops:selectedStops,contact:contact.trim()||undefined};
  async function save(downloaded:number){
    if(!user || task.current || !selected.length)return;
    const job=new AbortController();
    task.current=job;
    const {signal}=job;
    setPhase('prepare');setMessage('');
    try{
      try{await prepareShell()}catch(error){
        if(signal.aborted)return;
        setMessage(error instanceof Error && (['unsupported','unavailable'].includes(error.message) || ['QuotaExceededError','SecurityError'].includes(error.name))
          ?storeFailure:'Chưa tải được trang ngoại tuyến. Kiểm tra kết nối và thử lại.');
        return;
      }
      if(signal.aborted)return;
      const old=await getPack(user.uid);
      if(signal.aborted)return;
      if(old && (old.pack.trip!==plan.trip.id || old.pack.grant!==plan.offlineGrant || old.pack.costs.length)){
        setMessage('Đã có chuyến khác hoặc khoản đang chờ. Mở bản tải để xử lý trước.');return;
      }
      setPhase('check');
      const fresh=await api<TripResult>('/v1/trips/'+plan.trip.id,{generation,signal});
      if(signal.aborted)return;
      if(fresh.role==='VIEWER' || !fresh.offlineGrant || fresh.offlineGrant!==plan.offlineGrant || fresh.trip.revision!==plan.trip.revision){
        setMessage('Lịch hoặc quyền vừa thay đổi. Tải lại Hôm nay.');return;
      }
      const pack:Pack={trip:fresh.trip.id,zone:fresh.trip.timezone,grant:fresh.offlineGrant,revision:fresh.trip.revision,
        title:fresh.trip.title,downloaded,until:Math.min(fresh.offlineUntil??Infinity,downloaded+86400000),login:user.metadata.lastSignInTime??'',
        costs:[],...content};
      // The local replacement is atomic. Cancellation ends at this
      // boundary, never report success until the transaction completes.
      setPhase('save');
      await setPack(user.uid,old?.stamp,pack);
      setDone({downloaded,until:pack.until});
    }catch(error){
      if(!signal.aborted)setMessage(error instanceof TripMateError?error.message:error instanceof Error && error.message===race?race:storeFailure);
    }finally{
      if(task.current===job){
        task.current=null;
        if(!signal.aborted)setPhase(undefined);
      }
    }
  }
  return <Modal title={t('Mang theo khi mất mạng')} close={close} dismissInPlace={busy} busy={writing} className="tm-road-dialog">
    <div className="tm-stack">
      <strong>{plan.trip.title}</strong>
      {done?<div role="status"><p>{t('Đã tải. Mở và đánh dấu trang này để dùng khi mất mạng.')}</p><DownloadTime pack={done}/></div>:
        <form className="tm-stack" onSubmit={e=>{e.preventDefault();void save(new Date().getTime())}}>
          <p>{t('Chọn điểm để lưu tên, ngày và giờ trên thiết bị cá nhân tối đa 24 giờ. Bản tải cũ của chuyến này sẽ được thay thế.')}</p>
          {stops.length?<fieldset disabled={busy}>
            <legend>{t('Lịch mang theo')}</legend>
            {stops.map(stop=><label key={stop.id}>
              <input type="checkbox" name="stop" checked={selected.includes(stop.id)}
                onChange={e=>{
                  const next=e.target.checked?[...selected,stop.id]:selected.filter(id=>id!==stop.id);
                  if(!stops.some(row=>row.location && next.includes(row.id)))includeAddress(false);
                  if(!stops.some(row=>row.sharedNote && next.includes(row.id)))includeNotes(false);
                  pick(next);
                }}/>
              <span><small>{stop.date?.split('-').reverse().join('/')} · {stop.time??t('Chưa có giờ')}</small>{stop.title}</span>
            </label>)}
          </fieldset>:<p>{t('Chốt ngày cho ít nhất một điểm trước khi tải.')}</p>}
          {stops.some(stop=>stop.location && selected.includes(stop.id)) && <label><input type="checkbox" name="address" checked={address} onChange={event=>includeAddress(event.target.checked)} disabled={busy}/>{t('Kèm địa chỉ đã nhập')}</label>}
          {stops.some(stop=>stop.sharedNote && selected.includes(stop.id)) && <label><input type="checkbox" name="notes" checked={notes} onChange={event=>includeNotes(event.target.checked)} disabled={busy}/>{t('Kèm ghi chú chung của điểm đã chọn')}</label>}
          <label className="tm-stack">{t('Liên hệ cần thiết (tùy chọn)')}<input type="text" autoComplete="off" maxLength={100} name="contact" value={contact} onChange={event=>changeContact(event.target.value)} disabled={busy}/></label>
          {!!selectedStops.length && <small className="tm-road-size" aria-live="polite">
            {selectedStops.length} {t('điểm')} · {dataSize(content).toLocaleString(document.documentElement.lang||'vi')} {t('byte nội dung đã chọn, chưa tính ứng dụng và dữ liệu hệ thống.')}
          </small>}
          <small>{t('Chỉ lưu nội dung được phép. Bỏ qua điểm hoặc ghi chú có thông tin nhạy cảm. Không lưu vé, ảnh hay bản đồ. Khi mất mạng, máy chưa nhận được thông báo thu hồi quyền.')}</small>
          {message && <p role="alert">{t(message)}</p>}
          <div className="tm-road-submit">
            <div role="status">{busy && <>
              <span>{progress}</span>
              <progress aria-label={progress} max={3} value={phase==='prepare'?0:phase==='check'?1:2}/>
            </>}</div>
            <div className="tm-actions">
              <button ref={submit} className="tm-button tm-primary" disabled={!selected.length} aria-disabled={busy || undefined}>
                {busy?t('Đang tải…'):t('Tải điểm đã chọn')}
              </button>
              {busy && !writing && <button type="button" className="tm-button" onClick={cancel}>{t('Hủy tải')}</button>}
            </div>
          </div>
        </form>}
      {!busy && <a ref={saved} className={done?'tm-button tm-primary':'tm-inline-action'} href={roadPath}>{t('Mở bản đã tải')}</a>}
    </div>
  </Modal>;
}
