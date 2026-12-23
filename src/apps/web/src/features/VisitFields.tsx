import { useState } from 'react';
import { appointment,reviewEnabled,templates,type Template } from './dayReview';
import { ChevronDown, Clock3 } from 'lucide-react';
import { fitsVisit, minuteOfDay, visitPlan, type VisitPlan } from '@tripmate/api-contract';
import { useTranslate } from '@/lib/language';

export const hoursText=(visit?:VisitPlan)=>visit?.windows?.map(w=>w.open+'–'+w.close).join(' · ');
export function VisitFields({visit,time,change,locked,applyWindow}:{applyWindow?:(v:VisitPlan,time?:string)=>void;locked?:boolean;visit?:VisitPlan;time:string;change:(v:VisitPlan)=>void}){
  const t=useTranslate();
  const minutes=visit?.minutes??60;
  const windows=visit?.windows;
  const invalid=visit && !visitPlan.safeParse(visit).success;
  const conflict=!!time && !invalid && !fitsVisit(minuteOfDay(time),visit);
  return <details className="tm-visit-fields">
    <summary><Clock3 size={17}/><span>{t('Thời gian tham quan')} · {minutes || '—'} {t('phút')}
      <small>{windows===undefined?t(reviewEnabled?'Chưa có khung giờ':'Chưa có giờ mở cửa'):!windows.length?t('Đóng cả ngày'):hoursText(visit)}</small></span><ChevronDown size={17}/></summary>
    <div>
      <label>{t('Tham quan (phút)')}<input disabled={locked} type="number" inputMode="numeric" min={1} max={1440} required
        value={minutes || ''} onChange={e=>change({...visit,minutes:Number(e.target.value)})}/></label>
      <label>{t(reviewEnabled?'Giờ trong ngày':'Giờ mở cửa')}<select value={windows===undefined?'unknown':windows.length?'hours':'closed'}
        onChange={e=>change(e.target.value==='unknown'?{minutes}:{minutes,windows:e.target.value==='closed'?[]:[{open:'08:00',close:'17:00'}]})}>
        <option value="unknown">{t('Chưa xác nhận')}</option><option value="hours">{t('Theo khung giờ')}</option>
        <option value="closed">{t('Đóng cả ngày')}</option>
      </select></label>
      {windows?.map((w,i)=><div key={i} className="tm-hours-row">{(['open','close'] as const).map(key=>
        <label key={key}>{t(reviewEnabled?(key==='open'?'Từ':'Đến'):(key==='open'?'Mở cửa':'Đóng cửa'))}<input required type="time" value={w[key]}
          onChange={e=>change({minutes,windows:windows.map((item,j)=>j===i?{...item,[key]:e.target.value}:item)})}/></label>)}</div>)}
      {!!windows?.length && <button type="button" className="tm-inline-action" onClick={()=>{
        if(windows.length===2)change({minutes,windows:[windows[0]]});
        else change({minutes,windows:[windows[0],{open:'',close:''}]});
      }}>{t(windows.length===2?'Bỏ khung giờ thứ hai':'+ Thêm khung giờ')}</button>}
      {reviewEnabled && !locked && applyWindow && <WindowBuilder minutes={minutes} replacing={!!windows} apply={applyWindow}/>}
      <small>{t('Nhập theo ngày ghé và giờ địa phương. Mặc định 60 phút nếu chưa đặt thời lượng.')}</small>
    </div>
    {invalid?<small role="alert">{t('Kiểm tra số phút và các khung giờ. Không để trống hoặc chồng giờ.')}</small>:
      conflict && <small role="status">{t(reviewEnabled?'Giờ bắt đầu hoặc kết thúc nằm ngoài khung giờ đã nhập.':'Không đủ thời gian tham quan trong giờ mở cửa.')}</small>}
  </details>;
}

function WindowBuilder({minutes,replacing,apply}:{minutes:number;replacing:boolean;apply:(v:VisitPlan,time?:string)=>void}){
  const t=useTranslate();
  const [kind,choose]=useState<Template>();
  const [at,start]=useState('');
  const [until,finish]=useState('');
  const [lead,advance]=useState('');
  const window=kind && appointment(kind,at,until,lead,minutes);
  const exact=kind==='ticket' || kind==='departure';
  return <section className="tm-window-builder">
    <label>{t('Tạo khung giờ theo hoạt động')}
      <select value={kind??''} onChange={e=>{
        choose(e.target.value as Template || undefined);start('');finish('');advance('');
      }}><option value="">{t('Chọn loại lịch hẹn')}</option>
        {Object.entries(templates).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select>
    </label>
    {kind && <>
      <div className="tm-hours-row">
        <label>{t(kind==='departure'?'Giờ khởi hành':kind==='checkout'?'Xong trước hoặc lúc':kind==='ticket'?'Giờ trên vé':'Bắt đầu từ')}
          <input type="time" value={at} onChange={e=>start(e.target.value)}/></label>
        {kind==='departure' && <label>{t('Đến sớm (phút)')}<input inputMode="numeric" maxLength={4} value={lead} onChange={e=>advance(e.target.value)}/></label>}
        {(kind==='meal' || kind==='rest') && <label>{t('Kết thúc trước hoặc lúc')}<input type="time" value={until} onChange={e=>finish(e.target.value)}/></label>}
      </div>
      {kind==='departure' && <small>{t('Tính cả số phút đến sớm trong thời lượng hoạt động.')}</small>}
      {window?<small role="status">{window.open}–{window.close} · {t(exact?'Đổi cả giờ bắt đầu trong bản nháp. Có thể khóa giờ sau khi lưu.':'Kiểm tra giờ bắt đầu sau khi chọn.')}</small>:
        <small>{t('Điền đủ giờ trong cùng ngày và chừa đủ thời lượng đến 23:59.')}</small>}
      <button type="button" disabled={!window} className="tm-button" onClick={()=>{
        if(!window)return;
        apply({minutes,windows:[window]},exact?window.open:undefined);
        choose(undefined);
      }}>{t(replacing?'Thay khung giờ trong nháp':'Dùng khung giờ trong nháp')}</button>
    </>}
  </section>;
}
