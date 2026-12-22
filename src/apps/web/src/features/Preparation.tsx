import {useEffect,useRef,useState} from 'react';
import type {z} from 'zod';
import {tripSpan} from '@tripmate/api-contract';
import {prepDate,type PrepBook,type PrepEntry,type prepPreview} from '@tripmate/api-contract/journey';
import {ChevronRight,LockKeyhole,Printer} from 'lucide-react';
import {Modal,Message} from '@/components/tripmate/Controls';
import {usePageHidden} from '@/lib/pageVisibility';
import {useSession} from '@/lib/session';
import {useTranslate} from '@/lib/language';
import {api,operationKey,useResource,useMutation,TripMateError} from '@/lib/api';
import {localDate,type TripResult} from './journey';
import {PreparationPrint} from './PreparationPrint';

type Preview=z.infer<typeof prepPreview>;
type Entry=Preview['items'][number];
const path=(id:string)=>'/v1/trips/'+id+'/preparation';
const format=(day:string)=>day.split('-').reverse().join('/');
function due(row:Entry,start:string|null,zone:string,now:Date){
  const day=prepDate(start,row.daysBefore);
  return (!row.done && !!day && day<=localDate(zone,now)) ||
    (!!row.cancellation && !!row.zone && row.cancellation===localDate(row.zone,now));
}

export function PreparationChanges({tripId,start,next}:{tripId:string;start:string|null;next:string|null}){
  const t=useTranslate();
  const hidden=usePageHidden();
  const result=useResource<Preview>(hidden?null:path(tripId));
  const label=(day:string|null)=>day?format(day):t('Chưa chốt ngày');
  const items=result.data?.items??[];
  const changed=items.filter(item=>!item.done && start!==next);
  const bookings=items.filter(item=>item.cancellation);
  const deadlines=new Map<number,number>();
  for(const row of changed)deadlines.set(row.daysBefore,(deadlines.get(row.daysBefore)??0)+1);
  return <div className="tm-prep-impact">
    <Message error={result.error} loading={result.loading} retry={result.refresh}/>
    {!!changed.length && <strong>{t('Hạn riêng theo ngày khởi hành')} · {changed.length}</strong>}
    {Array.from(deadlines,([offset,count])=><details key={offset}>
      <summary>{label(prepDate(start,offset))} → {label(prepDate(next,offset))} · {count}</summary>
      {changed.filter(row=>row.daysBefore===offset).map(row=><p key={row.id}>{row.title}</p>)}
    </details>)}
    {!!bookings.length && <strong>{t('Hạn hủy giữ nguyên')}</strong>}
    {bookings.map(row=><p key={row.id}>{row.title} · {label(row.cancellation)} · {row.zone}</p>)}
  </div>;
}

export function Preparation({plan,clock}:{plan:TripResult;clock?:Date}){
  const t=useTranslate();
  const [show,setShow]=useState(false);
  const hidden=usePageHidden();
  const {trip}=plan;
  const preview=useResource<Preview>(clock&&!hidden&&!show?path(trip.id):null);
  const urgent=clock?preview.data?.items.filter(row=>due(row,trip.startDate,trip.timezone,clock))??[]:[];
  return <>
    <button type="button" className="tm-text-button tm-prep-open" onClick={()=>setShow(true)}>
      <LockKeyhole size={16}/>{t('Hành lý và đặt chỗ')}{!!urgent.length && <span> · {t('Cần xem')} {urgent.length}</span>}
    </button>
    {clock && <Message error={preview.error} retry={preview.refresh}/>}
    {show && !hidden && <PreparationPanel key={trip.id} plan={plan} close={()=>setShow(false)}/>}
  </>;
}

function PreparationPanel({plan,close}:{plan:TripResult;close:()=>void}){
  const t=useTranslate();
  const generation=useSession(state=>state.generation);
  const {trip}=plan;
  const endpoint=path(trip.id);
  const query=useResource<PrepBook>(endpoint+'?details=yes');
  const [expired,setExpired]=useState(false);
  const refresh=query.refresh;
  const open=trip.state==='OPEN';
  const [mode,setMode]=useState<'list'|'edit'|'pack'|'print'|'remove'>('list');
  const [selected,select]=useState<PrepEntry>();
  const [kind,setKind]=useState<PrepEntry['kind']>('booking');
  const [style,setStyle]=useState('city');
  const [weather,setWeather]=useState('');
  const [notice,announce]=useState('');
  const [initial]=useState(trip.revision);
  const [version,setVersion]=useState('');
  const book=expired?undefined:query.data;
  const intents=useRef(new Map<string,string>());
  const write=useMutation(async(change:object)=>{
    const data={...change,version:mode==='list'?book?.version:version,baseRevision:initial};
    const key=JSON.stringify(data);
    const operationId=intents.current.get(key)??operationKey();
    intents.current.set(key,operationId);
    const result=await api(endpoint,{generation,method:'POST',body:{...data,operationId}});
    intents.current.delete(key);
    return result;
  },book);
  const stale=expired || trip.revision!==initial || (write.error instanceof TripMateError && [403,404,409].includes(write.error.status));
  const disabled=write.pending||stale||!open;
  const limited=write.error instanceof TripMateError && write.error.code==='preparation-limit';
  const labels={booking:t('Đặt chỗ'),pack:t('Hành lý'),task:t('Việc riêng')};
  const edit=(item?:PrepEntry)=>{
    setVersion(book!.version);select(item);setKind(item?.kind??'booking');setMode('edit');announce('');
  };
  useEffect(()=>{
    if(!book || write.pending || stale)return;
    const controller=new AbortController();
    const verify=async()=>{
      if(document.hidden)return;
      try{
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
        const latest=await api<Preview>(endpoint,{generation,signal});
        if(!controller.signal.aborted && latest?.version!==book.version){
          if(mode==='list')refresh();else setExpired(true);
        }
      }catch{
        if(!controller.signal.aborted)setExpired(true);
      }
    };
    const timer=window.setInterval(verify,30000);
    window.addEventListener('online',verify);
    return ()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('online',verify);};
  },[mode,refresh,write.pending,stale,book,endpoint,generation]);
  const save=async(change:object)=>{
    if(disabled)return;
    if(await write.run(change)){
      select(undefined);setMode('list');announce(t('Đã lưu riêng.'));refresh();
    }
  };
  const items=book?.items??[];
  const days=trip.startDate && trip.endDate?tripSpan(trip.startDate,trip.endDate):null;
  const suggestions=[t('Giấy tờ tùy thân'),t('Sạc điện thoại'),t('Bình nước'),
    ...(days && days>1?[t('Quần áo thay'),t('Đồ vệ sinh cá nhân')]:[]),
    ...(days && days>=4?[t('Túi đựng đồ giặt')]:[]),
    ...(style==='beach'?[t('Đồ bơi'),t('Túi chống nước')]:style==='hike'?[t('Giày đi bộ'),t('Đèn pin')]:[t('Thẻ đi lại')]),
    ...(weather==='rain'?[t('Áo mưa')]:weather==='cold'?[t('Áo ấm')]:weather==='sun'?[t('Mũ che nắng')]:[])];
  const pending=suggestions.filter(title=>!items.some(item=>item.kind==='pack'&&item.title.toLowerCase()===title.toLowerCase()));
  const title=mode==='pack'?t('Gợi ý hành lý'):mode==='edit'?t('Thông tin riêng'):mode==='remove'?t('Xóa mục này?'):mode==='print'?t('Chọn nội dung PDF'):t('Hành lý và đặt chỗ');
  const now=new Date();
  return <Modal title={title} close={close} busy={write.pending} className="tm-prep-dialog">
    <div className="tm-stack tm-prep">
      <Message error={query.error} loading={query.loading} retry={refresh}/>
      {stale?<p role="alert">{t('Dữ liệu đã thay đổi. Đóng và mở lại để kiểm tra.')}</p>:
        limited?<p role="alert">{t('Tối đa 80 mục. Hãy chọn ít hơn.')}</p>:<Message error={write.error}/>}
      {!stale && book && <>
      {mode==='list' && <>
        <small>{t('Chỉ bạn xem được. Nhắc trong Hôm nay theo ngày của chuyến.')}</small>
        <div className="tm-actions tm-prep-actions">
          {open && <>
            <button type="button" className="tm-button tm-primary" disabled={disabled} onClick={()=>edit()}>{t('Thêm mục riêng')}</button>
            <button type="button" className="tm-text-button" disabled={disabled} onClick={()=>{setVersion(book.version);setMode('pack');}}>{t('Gợi ý hành lý')}</button>
          </>}
          {!!items.length && <button type="button" className="tm-text-button tm-prep-print" aria-label={t('In hoặc lưu PDF')} title={t('In hoặc lưu PDF')} disabled={write.pending} onClick={()=>setMode('print')}><Printer size={18}/><span>PDF</span></button>}
        </div>
        {notice && <small role="status">{notice}</small>}
        {!items.length && <p>{t('Chưa có mục nào. Thử gợi ý cho chuyến này hoặc thêm vé đã đặt.')}</p>}
        {(['booking','task','pack'] as const).map(group=>{
          const rows=items.filter(row=>row.kind===group);
          return !!rows.length && <section className="tm-prep-section" key={group}>
            <h3>{labels[group]} · {rows.filter(item=>item.done).length}/{rows.length}</h3>
            {rows.map(row=>{
              const day=prepDate(trip.startDate,row.daysBefore);
              const urgent=due(row,trip.startDate,trip.timezone,now);
              return <div key={row.id} data-urgent={urgent}>
                <label><input type="checkbox" disabled={disabled} checked={row.done}
                  onChange={e=>void save({action:'check',id:row.id,done:e.target.checked})}/><span>{row.title}</span></label>
                <button type="button" className="tm-text-button tm-prep-detail" disabled={write.pending} aria-label={t('Chi tiết')+' · '+row.title} onClick={()=>edit(row)}><ChevronRight size={19}/></button>
                <small>{urgent&&t('Cần xem')+' · '}{row.done?(group==='booking'?t('Đã đặt'):t('Đã xong')):day?t('Hạn')+' '+format(day):t('Trước ngày đi')+' · '+row.daysBefore}</small>
                {row.cancellation && <small>{t('Hạn hủy')} · {format(row.cancellation)} · {row.zone}</small>}
              </div>;
            })}
          </section>;
        })}
      </>}
      {mode==='pack' && <form className="tm-form" onSubmit={e=>{
        e.preventDefault();const titles=new FormData(e.currentTarget).getAll('pack');
        if(titles.length)void save({action:'pack',titles});else announce(t('Chọn ít nhất một món.'));
      }}>
        <small>{days?days+' '+t('ngày'):t('Chưa chốt ngày')} · {t('Theo lựa chọn của bạn, chưa có dự báo thời tiết.')}</small>
        <div className="tm-round-pair">
          <label>{t('Kiểu chuyến')}<select name="style" value={style} onChange={e=>setStyle(e.target.value)}>
            <option value="city">{t('Thành phố')}</option><option value="beach">{t('Biển')}</option><option value="hike">{t('Đi bộ đường dài')}</option>
          </select></label>
          <label>{t('Thời tiết dự kiến')}<select name="weather" value={weather} onChange={e=>setWeather(e.target.value)}>
            <option value="">{t('Chưa rõ')}</option><option value="rain">{t('Mưa')}</option><option value="sun">{t('Nắng')}</option><option value="cold">{t('Lạnh')}</option>
          </select></label>
        </div>
        {pending.map(title=><label key={title} className="tm-check-row"><input type="checkbox" name="pack" value={title} defaultChecked/>{title}</label>)}
        {pending.length?<button className="tm-button tm-primary" disabled={disabled}>{t('Thêm món đã chọn')}</button>:<small>{t('Danh sách đã đủ các món này.')}</small>}
        {notice===t('Chọn ít nhất một món.')&&<small role="alert">{notice}</small>}
      </form>}
      {mode==='edit' && <form className="tm-form" autoComplete="off" onSubmit={event=>{
        event.preventDefault();
        const f=new FormData(event.currentTarget);
        const read=(key:string)=>String(f.get(key)??'').trim();
        void save({action:'save',...(selected && {id:selected.id}),value:{
          kind,title:read('title'),daysBefore:Number(f.get('days')),code:read('code'),contact:read('contact'),
          note:read('note'),cancellation:read('cancel')||null,zone:read('cancel')?read('zone'):null,
        }});
      }}>
        <small>{t('Chỉ bạn xem được. Không nhập mật khẩu hoặc thông tin thanh toán.')}</small>
        {!selected && <label>{t('Loại mục')}<select disabled={disabled} name="kind" value={kind} onChange={e=>setKind(e.target.value as PrepEntry['kind'])}>
          {Object.entries(labels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
        </select></label>}
        <label>{t('Tên mục')}<input disabled={disabled} name="title" maxLength={120} defaultValue={selected?.title} required pattern=".*\S.*"/></label>
        <label>{t('Nhắc trước ngày khởi hành bao nhiêu ngày?')}<input disabled={disabled} name="days" type="number" min={0} max={365} defaultValue={selected?.daysBefore??1} required/></label>
        {kind==='booking' && <>
          <label>{t('Mã đặt chỗ hoặc vé')}<input disabled={disabled} name="code" maxLength={100} defaultValue={selected?.code}/></label>
          <label>{t('Liên hệ')}<input disabled={disabled} name="contact" maxLength={120} defaultValue={selected?.contact}/></label>
          <label>{t('Hạn hủy')}<input disabled={disabled} type="date" name="cancel" defaultValue={selected?.cancellation??''}/></label>
          <label>{t('Múi giờ của nơi đặt')}<select disabled={disabled} name="zone" defaultValue={selected?.zone??trip.timezone}>
            {[...new Set([trip.timezone,selected?.zone??trip.timezone,...Intl.supportedValuesOf('timeZone')])].map(zone=><option key={zone}>{zone}</option>)}
          </select></label>
          <small>{t('Hạn hủy giữ nguyên khi đổi lịch. Kiểm tra giờ hủy với nơi đặt.')}</small>
        </>}
        <label>{t('Ghi chú riêng')}<textarea disabled={disabled} name="note" maxLength={500} defaultValue={selected?.note}/></label>
        {open && <button className="tm-button tm-primary" disabled={disabled}>{t('Lưu riêng')}</button>}
        {open && selected && <button type="button" className="tm-text-button tm-danger-action" disabled={disabled} onClick={()=>setMode('remove')}>{t('Xóa mục')}</button>}
      </form>}
      {mode==='remove' && selected && <>
        <strong>{selected.title}</strong>
        <button className="tm-button" type="button" onClick={()=>void save({action:'remove',id:selected.id})} disabled={disabled}>{t('Xác nhận xóa')}</button>
      </>}
      {mode==='print' && <PreparationPrint plan={plan} book={book} path={endpoint}/>}
      </>}
      {mode!=='list' && !stale && <button type="button" className="tm-text-button" disabled={write.pending} onClick={()=>{
        setMode('list');select(undefined);announce('');refresh();
      }}>{t('Quay lại')}</button>}
    </div>
  </Modal>;
}
