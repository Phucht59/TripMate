import {BookingPhoto,type ConfirmationChange} from './BookingPhoto';
import './tripOperations.css';
import {BookingFields,readReservation,states} from './BookingFields';
import {useEffect,useId,useRef,useState} from 'react';
import type {z} from 'zod';
import {tripSpan} from '@tripmate/api-contract';
import {expenseCategories,prepDate,type PrepBook,type PrepEntry,type prepPreview} from '@tripmate/api-contract/journey';
import {ChevronRight,BriefcaseBusiness,Printer} from 'lucide-react';
import {Modal,Message} from '@/components/tripmate/Controls';
import {usePageHidden} from '@/lib/pageVisibility';
import {useSession} from '@/lib/session';
import {useLanguage,useTranslate} from '@/lib/language';
import {companionEnabled} from '@/lib/companion';
import {missingPackingItems} from './assistant/packing';
import {api,operationKey,useResource,useMutation,TripMateError} from '@/lib/api';
import {localDate,type TripResult} from './journey';
import {PreparationPrint} from './PreparationPrint';

type Preview=z.infer<typeof prepPreview>;
type Entry=Preview['items'][number];
const path=(id:string)=>'/v1/trips/'+id+'/preparation';
const format=(day:string)=>day.split('-').reverse().join('/');
function due(row:Entry|PrepEntry,start:string|null,zone:string,now:Date){
  if('fixed' in row && row.fixed?.due.includes(localDate(row.fixed.zone,now)))return true;
  if('reservation' in row && row.reservation){
    const r=row.reservation;
    if(!['planned','booked','confirmed'].includes(r.state))return false;
    if(r.amounts?.installments.some(item=>item.due===localDate(r.zone,now)))return true;
  }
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
  const fixed=items.filter(item=>item.fixed?.start || item.fixed?.due.length);
  const stamp=(raw:string)=>format(raw.slice(0,10))+' '+raw.slice(11);
  const deadlines=new Map<number,number>();
  for(const row of changed)deadlines.set(row.daysBefore,(deadlines.get(row.daysBefore)??0)+1);
  return <div className="tm-prep-impact">
    <Message error={result.error} loading={result.loading} retry={result.refresh}/>
    {!!changed.length && <strong>{t('Hạn riêng theo ngày khởi hành')} · {changed.length}</strong>}
    {Array.from(deadlines,([offset,count])=><details key={offset}>
      <summary>{label(prepDate(start,offset))} → {label(prepDate(next,offset))} · {count}</summary>
      {changed.filter(row=>row.daysBefore===offset).map(row=><p key={row.id}>{row.title}</p>)}
    </details>)}
    {!!fixed.length && <strong>{t('Giờ đặt và lịch thanh toán giữ nguyên')}</strong>}
    {fixed.map(({id,fixed:f,title})=>f && <p key={id}>{title}
      {f.start && ' · '+stamp(f.start)}{f.end && ' → '+stamp(f.end)} · {f.zone}
      {!!f.due.length && <small> · {t('Đợt thanh toán')} {f.due.map(format).join(', ')}</small>}
    </p>)}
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
  const urgent=clock?preview.data?.items.filter(row=>!row.done && due(row,trip.startDate,trip.timezone,clock))
    .sort((a,b)=>(b.daysBefore??0)-(a.daysBefore??0))??[]:[];
  const first=urgent[0];
  const dueId=useId();
  return <>
    <button aria-label={t('Chuẩn bị')+' · '+t('Hành lý và đặt chỗ')+(urgent.length?' · '+t('Cần xem')+' '+urgent.length:'')}
      aria-describedby={first?dueId:undefined} data-preview={!!clock} type="button" className="tm-text-button tm-prep-open" onClick={()=>setShow(true)}>
      <BriefcaseBusiness size={16} aria-hidden="true"/><span className="tm-tool-name">{t('Hành lý và đặt chỗ')}</span><span className="tm-tool-compact" aria-hidden="true">{t('Chuẩn bị')}</span>
      {first && <span id={dueId} className="tm-prep-first">
        <b>{t('Cần xem')} {urgent.length}</b><span>{first.title}</span>
      </span>}
      {clock && <ChevronRight size={16} aria-hidden="true"/>}
    </button>
    {clock && <Message error={preview.error} retry={preview.refresh}/>}
    {show && !hidden && <PreparationPanel key={trip.id} plan={plan} close={()=>setShow(false)}/>}
  </>;
}

function PreparationPanel({plan,close}:{plan:TripResult;close:()=>void}){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const generation=useSession(state=>state.generation);
  const {trip}=plan;
  const endpoint=path(trip.id);
  const query=useResource<PrepBook>(endpoint+'?details=yes');
  const [expired,setExpired]=useState(false);
  const refresh=query.refresh;
  const open=trip.state==='OPEN';
  const [mode,setMode]=useState<'list'|'edit'|'pack'|'print'|'remove'|'file'|'record'>('list');
  const [selected,select]=useState<PrepEntry>();
  const [kind,setKind]=useState<PrepEntry['kind']>('booking');
  const [invalidDays,setInvalidDays]=useState(false);
  const [style,setStyle]=useState('city');
  const [weather,setWeather]=useState('');
  const [notice,announce]=useState('');
  const [advanced,showReservation]=useState(false);
  const [formIssue,setIssue]=useState('');
  const [initial]=useState(trip.revision);
  const [version,setVersion]=useState('');
  const book=expired?undefined:query.data;
  const intents=useRef(new Map<string,string>());
  const write=useMutation(async(change:object)=>{
    if('action' in change && change.action==='confirmation'){
      const {id,source}=change as ConfirmationChange;
      const mediaId=source?await (await import('@/lib/media')).uploadConfirmation(source.file,trip.id,source.intent,generation):null;
      change={action:'confirmation',id,mediaId};
    }
    const data={...change,version:mode==='list'?book?.version:version,baseRevision:initial};
    const key=JSON.stringify(data);
    const operationId=intents.current.get(key)??operationKey();
    intents.current.set(key,operationId);
    const record=mode==='record';
    const result=await api(record?'/v1/trips/'+trip.id+'/expenses':endpoint,{generation,method:'POST',body:record?
      {...change,baseRevision:initial,operationId}:{...data,operationId}});
    intents.current.delete(key);
    return result;
  },book);
  const duplicate=mode==='record' && write.error instanceof TripMateError && write.error.code==='possible-booking-payment';
  const stale=expired || trip.revision!==initial || (!duplicate && write.error instanceof TripMateError && [403,404,409].includes(write.error.status));
  const disabled=write.pending||stale||!open;
  const limited=write.error instanceof TripMateError && write.error.code==='preparation-limit';
  const labels={booking:t('Đặt chỗ'),pack:t('Hành lý'),task:t('Việc riêng')};
  const edit=(item?:PrepEntry)=>{
    setIssue('');showReservation(!!item?.reservation);
    setInvalidDays(false);setVersion(book!.version);select(item);setKind(item?.kind??'booking');setMode('edit');announce('');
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
      select(undefined);setMode('list');announce(t(mode==='record'?'Đã ghi vào chi phí riêng.':'Đã lưu riêng.'));refresh();
    }
  };
  const items=book?.items??[];
  const days=trip.startDate && trip.endDate?tripSpan(trip.startDate,trip.endDate):null;
  const suggestions=[t('Giấy tờ tùy thân'),t('Sạc điện thoại'),t('Bình nước'),
    ...(days && days>1?[t('Quần áo thay'),t('Đồ vệ sinh cá nhân')]:[]),
    ...(days && days>=4?[t('Túi đựng đồ giặt')]:[]),
    ...(style==='beach'?[t('Đồ bơi'),t('Túi chống nước')]:style==='hike'?[t('Giày đi bộ'),t('Đèn pin')]:[t('Thẻ đi lại')]),
    ...(weather==='rain'?[t('Áo mưa')]:weather==='cold'?[t('Áo ấm')]:weather==='sun'?[t('Mũ che nắng')]:[])];
  const pending=companionEnabled ? missingPackingItems(suggestions,items) :
    suggestions.filter(title=>!items.some(item=>item.kind==='pack'&&item.title.toLowerCase()===title.toLowerCase()));
  const title=mode==='record'?t('Ghi vào chi phí riêng'):mode==='file'?t('Ảnh xác nhận riêng'):mode==='pack'?t('Gợi ý hành lý'):mode==='edit'?t('Thông tin riêng'):mode==='remove'?t('Xóa mục này?'):mode==='print'?t('Chọn nội dung PDF'):t('Hành lý và đặt chỗ');
  const now=new Date();
  const back=<button type="button" className="tm-text-button" disabled={write.pending} onClick={()=>{
    setMode('list');select(undefined);announce('');refresh();
  }}>{t('Quay lại')}</button>;
  return <Modal title={title} close={close} busy={write.pending} className="tm-prep-dialog" sheet={mode==='pack'}
    footer={mode==='pack' && !stale && book ? <>
      {back}
      {!!pending.length && <button form="tm-pack-choices" className="tm-button tm-primary" disabled={disabled}>{t('Thêm món đã chọn')}</button>}
    </> : undefined}>
    <div className="tm-stack tm-prep">
      <Message error={query.error} loading={query.loading} retry={refresh}/>
      {stale?<p role="alert">{t('Dữ liệu đã thay đổi. Đóng và mở lại để kiểm tra.')}</p>:
        limited?<p role="alert">{t('Tối đa 80 mục. Hãy chọn ít hơn.')}</p>:!duplicate && <Message error={write.error}/>}
      {!stale && book && <>
      {mode==='record' && selected?.reservation?.amounts && <form className="tm-form" onSubmit={event=>{
        event.preventDefault();
        const f=new FormData(event.currentTarget);
        const amounts=selected.reservation!.amounts!;
        void save({visibility:'private',independentPrivate:true,originalAmount:amounts.total,currency:amounts.currency,
          category:String(f.get('category')),note:'',splitWith:[],booking:{id:selected.id,version},...(f.has('separatePayment') && {separatePayment:true})});
      }}>
        <strong>{selected.title}</strong>
        <h3>{new Intl.NumberFormat(document.documentElement.lang||'vi-VN',
          {style:'currency',currency:selected.reservation.amounts.currency}).format(selected.reservation.amounts.total)}</h3>
        <small>{t('Tổng đã gồm tiền cọc. Chỉ ghi nếu bạn đã trả đủ và chưa ghi cọc hoặc khoản này ở nơi khác.')}</small>
        <label>{t('Danh mục chi phí')}<select name="category" disabled={disabled} defaultValue={
          ({hotel:'Lưu trú',flight:'Di chuyển',transport:'Di chuyển',restaurant:'Ăn uống',admission:'Vé tham quan',other:'Khác'})[selected.reservation.kind]}>
          {expenseCategories.map(cat=><option key={cat} value={cat}>{t(cat)}</option>)}
        </select></label>
        <small>{t('Chỉ lưu số tiền và danh mục vào sổ riêng. Sửa đặt chỗ sau này không tự sửa số đã ghi.')}</small>
        <label className="tm-check-row"><input name="paidOnce" type="checkbox" required disabled={disabled}/>{t('Tôi đã trả đủ và chưa ghi khoản này.')}</label>
        {duplicate && <div role="alert">
          <p>{t('Sổ riêng đã có một khoản cùng số tiền và loại tiền. Hãy kiểm tra lại trước khi ghi thêm.')}</p>
          <label className="tm-check-row"><input name="separatePayment" type="checkbox" required disabled={disabled}/>{t('Đây là khoản khác, tôi muốn ghi thêm.')}</label>
        </div>}
        <button className="tm-button tm-primary" disabled={disabled}>{t('Xác nhận ghi riêng')}</button>
      </form>}
      {mode==='file' && selected && <>
        {write.pending && <small role="status">{t('Đang cập nhật ảnh…')}</small>}
        {write.error && <small role="alert">{t('Chưa xác nhận được thay đổi ảnh. Thông tin đặt chỗ vẫn được giữ.')}</small>}
        <BookingPhoto entry={selected} endpoint={endpoint} generation={generation} disabled={disabled} save={save}/>
      </>}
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
                {row.reservation?<button type="button" className="tm-text-button tm-booking-title" disabled={write.pending} onClick={()=>edit(row)}>{row.title}</button>:<label><input type="checkbox" disabled={disabled} checked={row.done}
                  onChange={e=>void save({action:'check',id:row.id,done:e.target.checked})}/><span>{row.title}</span></label>}
                <button type="button" className="tm-text-button tm-prep-detail" disabled={write.pending} aria-label={t('Chi tiết')+' · '+row.title} onClick={()=>edit(row)}><ChevronRight size={19}/></button>
                <small>{urgent&&t('Cần xem')+' · '}{row.reservation?t(states[row.reservation.state]):row.done?(group==='booking'?t('Đã đặt'):t('Đã xong')):day?t('Hạn')+' '+format(day):t('Trước ngày đi')+' · '+row.daysBefore}</small>
                {row.reservation && <small>{row.reservation.stopIds.length} {t('hoạt động đã liên kết')}
                  {row.reservation.amounts && ' · '+t('Dự kiến')+' '+new Intl.NumberFormat(document.documentElement.lang||'vi-VN',
                    {style:'currency',currency:row.reservation.amounts.currency}).format(row.reservation.amounts.total)}</small>}
                {row.recordedExpense?<small>{t('Đã chuyển dự toán sang chi phí riêng.')}</small>:
                  open && row.reservation?.amounts && ['booked','confirmed'].includes(row.reservation.state) &&
                  <button type="button" disabled={write.pending} className="tm-text-button tm-record-booking"
                    onClick={()=>{select(row);setVersion(book.version);setMode('record')}}>{t('Ghi vào chi phí riêng')}</button>}
                {row.kind==='booking' && (row.confirmationId||open) && <button type="button" disabled={write.pending}
                  className="tm-text-button tm-confirmation-open" onClick={()=>{select(row);setVersion(book.version);setMode('file')}}>
                  {t(row.confirmationId?'Xem ảnh xác nhận':'Thêm ảnh xác nhận')}
                </button>}
                {row.reservation?.amounts && ['planned','booked','confirmed'].includes(row.reservation.state) &&
                  row.reservation.amounts.installments.filter(item=>item.due===localDate(row.reservation!.zone,now))
                    .map((item,index)=><small key={index}>{t('Đến hạn thanh toán hôm nay')} · {format(item.due)} · {row.reservation!.zone}</small>)}
                {row.cancellation && <small>{t('Hạn hủy')} · {format(row.cancellation)} · {row.zone}</small>}
              </div>;
            })}
          </section>;
        })}
      </>}
      {mode==='pack' && <form id="tm-pack-choices" className="tm-form tm-pack-list" onSubmit={e=>{
        e.preventDefault();const titles=new FormData(e.currentTarget).getAll('pack');
        if(titles.length)void save({action:'pack',titles});else announce(t('Chọn ít nhất một món.'));
      }}>
        <small className="tm-pack-note" role="status">
          <b>{days?days+' '+t('ngày'):t('Chưa chốt ngày')}</b>
          {companionEnabled && weather==='rain' ? (en?'Rain is your scenario only.':'Mưa là giả định bạn chọn.') :
            (en?'No forecast yet':'Chưa có dự báo thời tiết')}
        </small>
        <div className="tm-round-pair">
          <label>{t('Kiểu chuyến')}<select name="style" value={style} onChange={e=>setStyle(e.target.value)}>
            <option value="city">{t('Thành phố')}</option><option value="beach">{t('Biển')}</option><option value="hike">{t('Đi bộ đường dài')}</option>
          </select></label>
          <label>{companionEnabled?(en?'Weather to prepare for':'Tình huống dự phòng'):t('Thời tiết dự kiến')}<select name="weather" value={weather} onChange={e=>setWeather(e.target.value)}>
            <option value="">{t('Chưa rõ')}</option><option value="rain">{t('Mưa')}</option><option value="sun">{t('Nắng')}</option><option value="cold">{t('Lạnh')}</option>
          </select></label>
        </div>
        {companionEnabled && suggestions.length>pending.length && <small role="status">
          {(en?'Already on your list':'Đã có trong hành lý')+' · '+(suggestions.length-pending.length)}
        </small>}
        {pending.map(title=><label key={title} className="tm-check-row"><input type="checkbox" name="pack" value={title} defaultChecked/>{title}</label>)}
        {!pending.length && <small>{t('Danh sách đã đủ các món này.')}</small>}
        {notice===t('Chọn ít nhất một món.')&&<small role="alert">{notice}</small>}
      </form>}
      {mode==='edit' && <form className="tm-form" autoComplete="off" onSubmit={event=>{
        event.preventDefault();
        const f=new FormData(event.currentTarget);
        const read=(key:string)=>String(f.get(key)??'').trim();
        const details=advanced && kind==='booking'?readReservation(f):undefined;
        if(details && !details.success){
          const field=details.error.issues[0].path[0];
          setIssue(t(field==='amounts'?'Kiểm tra loại tiền, số lẻ, số cọc và tổng các đợt thanh toán theo thứ tự ngày.':
            'Kiểm tra lại ngày giờ, hoạt động và số tiền đã hoàn theo trạng thái đặt chỗ.'));
          return;
        }
        setIssue('');
        void save({action:'save',...(selected && {id:selected.id}),value:{
          ...(details && {reservation:details.data}),kind,title:read('title'),daysBefore:Number(f.get('days')),code:read('code'),contact:read('contact'),
          note:read('note'),cancellation:read('cancel')||null,zone:read('cancel')?read('zone'):null,
        }});
      }}>
        <small>{t('Chỉ bạn xem được. Không nhập mật khẩu hoặc thông tin thanh toán.')}</small>
        {!selected && <label>{t('Loại mục')}<select disabled={disabled} name="kind" value={kind} onChange={e=>{setIssue('');setKind(e.target.value as PrepEntry['kind']);}}>
          {Object.entries(labels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
        </select></label>}
        <label>{t('Tên mục')}<input disabled={disabled} name="title" maxLength={120} defaultValue={selected?.title} required pattern=".*\S.*"/></label>
        <label>{t('Nhắc trước ngày khởi hành bao nhiêu ngày?')}<input disabled={disabled} name="days" type="number" min={0} max={365} defaultValue={selected?.daysBefore??1} required
          aria-invalid={invalidDays} aria-describedby={invalidDays?'tm-prep-days-error':undefined}
          onChange={event=>setInvalidDays(!event.currentTarget.validity.valid)}/></label>
        {invalidDays && <small id="tm-prep-days-error" role="alert">{en?'Enter a whole number from 0 to 365.':'Nhập số nguyên từ 0 đến 365 ngày.'}</small>}
        <fieldset className="tm-prep-reservation" disabled={kind!=='booking'} hidden={kind!=='booking'}>
          <label>{t('Mã đặt chỗ hoặc vé')}<input disabled={disabled} name="code" maxLength={100} defaultValue={selected?.code}/></label>
          <label>{t('Liên hệ')}<input disabled={disabled} name="contact" maxLength={120} defaultValue={selected?.contact}/></label>
          <label>{t('Hạn hủy')}<input disabled={disabled} type="date" name="cancel" defaultValue={selected?.cancellation??''}/></label>
          <label>{t('Múi giờ của nơi đặt')}<select disabled={disabled} name="zone" defaultValue={selected?.reservation?.zone??selected?.zone??trip.timezone}>
            {[...new Set([trip.timezone,selected?.reservation?.zone??selected?.zone??trip.timezone,...Intl.supportedValuesOf('timeZone')])].map(zone=><option key={zone}>{zone}</option>)}
          </select></label>
          <small>{t('Hạn hủy giữ nguyên khi đổi lịch. Kiểm tra giờ hủy với nơi đặt.')}</small>
          {!advanced && open && <button type="button" className="tm-inline-action tm-booking-enable" onClick={()=>showReservation(true)}>{t('Thêm trạng thái, hoạt động và dự toán')}</button>}
          {advanced && <BookingFields plan={plan} value={selected?.reservation} disabled={disabled}/>}
        </fieldset>
        <label>{t('Ghi chú riêng')}<textarea disabled={disabled} name="note" maxLength={500} defaultValue={selected?.note}/></label>
        {formIssue && <p role="alert">{formIssue}</p>}
        {open && <button className="tm-button tm-primary" disabled={disabled||invalidDays}>{t('Lưu riêng')}</button>}
        {open && selected && <button type="button" className="tm-text-button tm-danger-action" disabled={disabled} onClick={()=>setMode('remove')}>{t('Xóa mục')}</button>}
      </form>}
      {mode==='remove' && selected && <>
        <strong>{selected.title}</strong>
        {selected.confirmationId && <small>{t('Ảnh xác nhận riêng cũng sẽ bị gỡ.')}</small>}
        <button className="tm-button" type="button" onClick={()=>void save({action:'remove',id:selected.id})} disabled={disabled}>{t('Xác nhận xóa')}</button>
      </>}
      {mode==='print' && <PreparationPrint plan={plan} book={book} path={endpoint}/>}
      </>}
      {mode!=='list' && !stale && (mode!=='pack' || !book) && back}
    </div>
  </Modal>;
}
