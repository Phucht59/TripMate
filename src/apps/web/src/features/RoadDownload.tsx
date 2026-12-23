import {useState} from 'react';
import {Download} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {api,TripMateError} from '@/lib/api';
import {getPack,prepareShell,race,setPack,storeFailure,type Pack} from '@/lib/roadStore';
import type {TripResult} from './journey';

type Plan=Exclude<TripResult,{role:'VIEWER'}>;
export function RoadDownload({plan}:{plan:Plan}){
  const t=useTranslate();
  const [open,show]=useState(false);
  return <>
    <button type="button" className="tm-text-button tm-prep-open" onClick={()=>show(true)}>
      <Download size={18}/>{t('Mang theo khi mất mạng')}
    </button>
    {open && <DownloadForm plan={plan} close={()=>show(false)}/>}
  </>;
}

function DownloadForm({plan,close}:{plan:Plan;close:()=>void}){
  const t=useTranslate();
  const {user,generation}=useSession();
  const [selected,pick]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [done,setDone]=useState(false);
  const stops=plan.activities.filter(stop=>stop.date).sort((a,b)=>(a.date!+(a.time??'~')).localeCompare(b.date!+(b.time??'~')));
  async function save(form:FormData,downloaded:number){
    if(!user || busy || !selected.length)return;
    setBusy(true);setMessage('');
    try{
      try{await prepareShell()}catch(error){
        setMessage(error instanceof Error && (['unsupported','unavailable'].includes(error.message) || ['QuotaExceededError','SecurityError'].includes(error.name))
          ?storeFailure:'Chưa tải được trang ngoại tuyến. Kiểm tra kết nối và thử lại.');
        return;
      }
      const old=await getPack(user.uid);
      if(old && (old.pack.trip!==plan.trip.id || old.pack.grant!==plan.offlineGrant || old.pack.costs.length)){
        setMessage('Đã có chuyến khác hoặc khoản đang chờ. Mở bản tải để xử lý trước.');return;
      }
      const fresh=await api<TripResult>('/v1/trips/'+plan.trip.id,{generation});
      if(fresh.role==='VIEWER' || !fresh.offlineGrant || fresh.offlineGrant!==plan.offlineGrant || fresh.trip.revision!==plan.trip.revision){
        setMessage('Lịch hoặc quyền vừa thay đổi. Tải lại Hôm nay.');return;
      }
      const pack:Pack={trip:fresh.trip.id,zone:fresh.trip.timezone,grant:fresh.offlineGrant,revision:fresh.trip.revision,
        title:fresh.trip.title,downloaded,until:Math.min(fresh.offlineUntil??Infinity,downloaded+86400000),login:user.metadata.lastSignInTime??'',
        costs:[],contact:String(form.get('contact')??'').trim()||undefined,
        stops:stops.filter(stop=>selected.includes(stop.id)).map(stop=>({
          title:stop.title,date:stop.date!,time:stop.time??undefined,
          location:form.has('address')?stop.location:undefined,note:form.has('notes')?stop.sharedNote:undefined,
        }))};
      await setPack(user.uid,old?.stamp,pack);
      setDone(true);
    }catch(error){setMessage(error instanceof TripMateError?error.message:error instanceof Error && error.message===race?race:storeFailure)}
    finally{setBusy(false)}
  }
  return <Modal title={t('Mang theo khi mất mạng')} close={close} busy={busy} className="tm-road-dialog">
    <div className="tm-stack">
      <strong>{plan.trip.title}</strong>
      {done?<p role="status">{t('Đã tải. Mở và đánh dấu trang này để dùng khi mất mạng.')}</p>:
        <form className="tm-stack" onSubmit={e=>{e.preventDefault();void save(new FormData(e.currentTarget),new Date().getTime())}}>
          <p>{t('Chọn điểm để lưu tên, ngày và giờ trên thiết bị cá nhân tối đa 24 giờ. Bản tải cũ của chuyến này sẽ được thay thế.')}</p>
          {stops.length?<fieldset disabled={busy}>
            <legend>{t('Lịch mang theo')}</legend>
            {stops.map(stop=><label key={stop.id}>
              <input type="checkbox" name="stop" checked={selected.includes(stop.id)}
                onChange={e=>pick(e.target.checked?[...selected,stop.id]:selected.filter(id=>id!==stop.id))}/>
              <span><small>{stop.date?.split('-').reverse().join('/')} · {stop.time??t('Chưa có giờ')}</small>{stop.title}</span>
            </label>)}
          </fieldset>:<p>{t('Chốt ngày cho ít nhất một điểm trước khi tải.')}</p>}
          {stops.some(stop=>stop.location && selected.includes(stop.id)) && <label><input type="checkbox" name="address"/>{t('Kèm địa chỉ đã nhập')}</label>}
          {stops.some(stop=>stop.sharedNote && selected.includes(stop.id)) && <label><input type="checkbox" name="notes"/>{t('Kèm ghi chú chung của điểm đã chọn')}</label>}
          <label className="tm-stack">{t('Liên hệ cần thiết (tùy chọn)')}<input type="text" autoComplete="off" maxLength={100} name="contact"/></label>
          <small>{t('Chỉ lưu nội dung được phép. Bỏ qua điểm hoặc ghi chú có thông tin nhạy cảm. Không lưu vé, ảnh hay bản đồ. Khi mất mạng, máy chưa nhận được thông báo thu hồi quyền.')}</small>
          {message && <p role="alert">{t(message)}</p>}
          <button className="tm-button tm-primary" disabled={!selected.length || busy}>{busy?t('Đang tải…'):t('Tải điểm đã chọn')}</button>
        </form>}
      <a className={done?'tm-button tm-primary':'tm-inline-action'} href="/road.html">{t('Mở bản đã tải')}</a>
    </div>
  </Modal>;
}
