import { ChevronDown, Clock3 } from 'lucide-react';
import { fitsVisit, minuteOfDay, visitPlan, type VisitPlan } from '@tripmate/api-contract';
import { useTranslate } from '@/lib/language';

export const hoursText=(visit?:VisitPlan)=>visit?.windows?.map(w=>w.open+'–'+w.close).join(' · ');
export function VisitFields({visit,time,change,locked}:{locked?:boolean;visit?:VisitPlan;time:string;change:(v:VisitPlan)=>void}){
  const t=useTranslate();
  const minutes=visit?.minutes??60;
  const windows=visit?.windows;
  const invalid=visit && !visitPlan.safeParse(visit).success;
  const conflict=!!time && !invalid && !fitsVisit(minuteOfDay(time),visit);
  return <details className="tm-visit-fields">
    <summary><Clock3 size={17}/><span>{t('Thời gian tham quan')} · {minutes || '—'} {t('phút')}
      <small>{windows===undefined?t('Chưa có giờ mở cửa'):!windows.length?t('Đóng cả ngày'):hoursText(visit)}</small></span><ChevronDown size={17}/></summary>
    <div>
      <label>{t('Tham quan (phút)')}<input disabled={locked} type="number" inputMode="numeric" min={1} max={1440} required
        value={minutes || ''} onChange={e=>change({...visit,minutes:Number(e.target.value)})}/></label>
      <label>{t('Giờ mở cửa')}<select value={windows===undefined?'unknown':windows.length?'hours':'closed'}
        onChange={e=>change(e.target.value==='unknown'?{minutes}:{minutes,windows:e.target.value==='closed'?[]:[{open:'08:00',close:'17:00'}]})}>
        <option value="unknown">{t('Chưa xác nhận')}</option><option value="hours">{t('Theo khung giờ')}</option>
        <option value="closed">{t('Đóng cả ngày')}</option>
      </select></label>
      {windows?.map((w,i)=><div key={i} className="tm-hours-row">{(['open','close'] as const).map(key=>
        <label key={key}>{t(key==='open'?'Mở cửa':'Đóng cửa')}<input required type="time" value={w[key]}
          onChange={e=>change({minutes,windows:windows.map((item,j)=>j===i?{...item,[key]:e.target.value}:item)})}/></label>)}</div>)}
      {!!windows?.length && <button type="button" className="tm-inline-action" onClick={()=>{
        if(windows.length===2)change({minutes,windows:[windows[0]]});
        else change({minutes,windows:[windows[0],{open:'',close:''}]});
      }}>{t(windows.length===2?'Bỏ khung giờ thứ hai':'+ Thêm khung giờ')}</button>}
      <small>{t('Nhập theo ngày ghé và giờ địa phương. Mặc định 60 phút nếu chưa đặt thời lượng.')}</small>
    </div>
    {invalid?<small role="alert">{t('Kiểm tra số phút và các khung giờ. Không để trống hoặc chồng giờ.')}</small>:
      conflict && <small role="status">{t('Không đủ thời gian tham quan trong giờ mở cửa.')}</small>}
  </details>;
}
