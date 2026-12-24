import {useState} from 'react';
import {reservation,type Reservation,currencyDigits} from '@tripmate/api-contract/journey';
import {useTranslate} from '@/lib/language';
import type {TripResult} from './journey';

const kinds={hotel:'Khách sạn',flight:'Máy bay',transport:'Xe, tàu',restaurant:'Nhà hàng',admission:'Vé tham quan',other:'Khác'};
export const states={
  planned:'Dự kiến',booked:'Đã đặt',confirmed:'Đã xác nhận',cancelled:'Đã hủy',
  refundPending:'Chờ hoàn',partialRefund:'Hoàn một phần',refunded:'Đã hoàn cọc',
};
export function readReservation(form:FormData){
  const read=(key:string)=>String(form.get(key)??'').trim();
  const currency=read('bookingCurrency');
  const amount=(key:string)=>{
    const raw=read(key);
    if(!raw)return 0;
    const parts=/^\d+(?:[.,](\d+))?$/.exec(raw);
    if(!parts || !Intl.supportedValuesOf('currency').includes(currency) ||
       (parts[1]?.length??0)>currencyDigits(currency))return NaN;
    return Number(raw.replace(',','.'));
  };
  const installments=form.getAll('installment').map(id=>({due:read('due-'+id),amount:amount('sum-'+id)}));
  const amounts=read('total')||read('deposit')||read('refunded')||installments.length?
    {total:amount('total'),deposit:amount('deposit'),refunded:amount('refunded'),currency,installments}:undefined;
  return reservation.safeParse({
    kind:read('bookingKind'),state:read('bookingState'),zone:read('zone'),manager:read('bookingManager'),
    start:read('bookingStart')||undefined,end:read('bookingEnd')||undefined,stopIds:form.getAll('linkedStop'),amounts,
  });
}
export function BookingFields({plan,value,disabled}:{plan:TripResult;value?:Reservation;disabled:boolean}){
  const t=useTranslate();
  const [kind,choose]=useState(value?.kind??'hotel');
  const [items,change]=useState(()=>value?.amounts?.installments.map((_,i)=>i)??[]);
  const [next,setNext]=useState(items.length);
  const [currency,setCurrency]=useState(value?.amounts?.currency??'VND');
  const removed=value?.stopIds.filter(id=>!plan.activities.some(stop=>stop.id===id)).length;
  return <fieldset disabled={disabled} className="tm-booking-fields">
    <legend>{t('Kế hoạch đặt chỗ')}</legend>
    <label>{t('Dịch vụ')}<select name="bookingKind" value={kind} onChange={event=>choose(event.target.value as Reservation['kind'])}>
      {Object.entries(kinds).map(([k,title])=><option key={k} value={k}>{t(title)}</option>)}
    </select></label>
    <label>{t('Trạng thái')}<select name="bookingState" defaultValue={value?.state??'planned'}>
      {Object.entries(states).map(([k,title])=><option key={k} value={k}>{t(title)}</option>)}
    </select></label>
    <label>{t('Người phụ trách')}<input name="bookingManager" maxLength={80} defaultValue={value?.manager}/></label>
    <small>{t('Ghi chú riêng, không gửi yêu cầu cho người này.')}</small>
    <label>{t(kind==='hotel'?'Nhận phòng':'Bắt đầu')}<input type="datetime-local" name="bookingStart" defaultValue={value?.start}/></label>
    <label>{t(kind==='hotel'?'Trả phòng':'Kết thúc')}<input type="datetime-local" name="bookingEnd" defaultValue={value?.end}/></label>
    <small>{t('Theo múi giờ của nơi đặt. Thay đổi lịch chuyến đi không tự đổi giờ đặt.')}</small>
    {!!plan.activities.length && <details className="tm-booking-stops">
      <summary>{t('Liên kết hoạt động')}</summary>
      {plan.activities.map(stop=><label className="tm-check-row" key={stop.id}>
        <input type="checkbox" name="linkedStop" value={stop.id} defaultChecked={value?.stopIds.includes(stop.id)}/>
        <span>{stop.date?.split('-').reverse().join('/')??(stop.dayIndex?t('Ngày')+' '+stop.dayIndex:t('Ý tưởng'))} · {stop.title}</span>
      </label>)}
    </details>}
    {!!removed && <small role="status">{removed} {t('điểm đã bị gỡ, liên kết sẽ được bỏ khi lưu.')}</small>}
    <details className="tm-booking-money">
      <summary>{t('Dự toán, cọc và lịch thanh toán')}</summary>
      <small>{t('Ghi lại kế hoạch riêng. Không thanh toán hoặc ghi sổ chi.')}</small>
      <label>{t('Loại tiền')}<select name="bookingCurrency" value={currency} onChange={event=>setCurrency(event.target.value)}>
        {Intl.supportedValuesOf('currency').map(code=><option key={code}>{code}</option>)}
      </select></label>
      <div key={currency} className="tm-booking-numbers">
        {(['total','deposit','refunded'] as const).map(key=><label key={key}>
          {t(({total:'Tổng dự kiến',deposit:'Đã cọc',refunded:'Tiền cọc đã hoàn'})[key])}
          <input name={key} inputMode="decimal" maxLength={18} defaultValue={currency===value?.amounts?.currency?value.amounts[key]:undefined}/>
        </label>)}
        {items.map((id,i)=><div key={id} className="tm-booking-payment">
          <input type="hidden" name="installment" value={id}/>
          <label>{t('Ngày trả đợt')} {i+1}<input name={'due-'+id} type="date" defaultValue={value?.amounts?.installments[id]?.due}/></label>
          <label>{t('Số tiền')}<input name={'sum-'+id} inputMode="decimal" maxLength={18} defaultValue={currency===value?.amounts?.currency?value.amounts.installments[id]?.amount:undefined}/></label>
          <button type="button" className="tm-text-button" onClick={()=>change(items.filter(key=>key!==id))}>{t('Bỏ đợt')} {i+1}</button>
        </div>)}
      </div>
      <button type="button" className="tm-inline-action" disabled={items.length>=12} onClick={()=>{change([...items,next]);setNext(next+1)}}>{t('Thêm đợt thanh toán')}</button>
    </details>
    <small>{t('Bạn có thể thêm ảnh xác nhận từ danh sách sau khi lưu.')}</small>
  </fieldset>;
}
