import {BookingDay} from './BookingDay';
import {ChevronDown,Clock3} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useTranslate} from '@/lib/language';
import type {Stop} from './journey';
import {budgetStatus,reviewDay} from './dayReview';
import {money} from './Expenses';

export function DayReview({rows,missingPins,roads,zone,edit,budget,tripId,ordered}:{
  rows:Stop[];missingPins:Stop[];roads:Map<string,number>;zone:string;edit:(s:Stop,location?:boolean)=>void;
  budget:ReturnType<typeof budgetStatus>;tripId:string;ordered?:Stop[];
}){
  const t=useTranslate();
  const {certain,estimates,active,drive,defaults,unknown,untimed,dense,tight,heavy,missingWindows,buffer,longestBreak,measuredGaps}=reviewDay(rows,zone,roads);
  const time=(n:number)=>n<60?n+' '+t('phút'):Math.floor(n/60)+' '+t('giờ')+(n%60?' '+n%60+' '+t('phút'):'');
  const alert=certain.length?certain.length+' '+t('hoạt động ngoài khung giờ'):
    estimates.length?t('Có thể trễ hẹn'):dense?t('Ngày khá dày'):undefined;
  return <details className="tm-day-review" data-warning={!!alert || missingPins.length>0}>
    <summary>
      <span><Clock3 size={17} aria-hidden="true"/>
        <span><span className="sr-only">{t('Xem lại ngày này')} · </span>
          {defaults>0 && t('Khoảng')+' '}{time(active)} <span className="sr-only">{t('hoạt động')}</span>
        </span>
        <ChevronDown size={17} aria-hidden="true"/>
      </span>
      {alert && <small>{alert}</small>}
    </summary>
    <div>
      <p>{rows.length} {t('điểm')} · {defaults>0 && t('Khoảng')+' '}{time(active)} {t('hoạt động')}{drive?' · '+time(drive)+' '+t('di chuyển dự kiến'):''}
        {unknown?' · '+unknown+' '+t('chặng chưa tính'):''}</p>
      {tight && <p>{longestBreak<30?t('Từ 8 điểm, chưa thấy khoảng nghỉ 30 phút sau khi trừ các chặng đã biết.'):t('Từ 8 điểm, còn thiếu giờ hoặc thời gian di chuyển.')} {t('Chừa thêm thời gian hoặc chuyển bớt điểm sang ngày khác.')}</p>}
      {heavy && <p>{t('Dự tính từ 10 giờ hoạt động và di chuyển. Cân nhắc chừa giờ ăn, nghỉ hoặc chuyển bớt sang ngày khác.')}</p>}
      {missingPins.length>0 && <small>{missingPins.length} {t('điểm thiếu ghim')}</small>}
      {missingPins.filter(item=>!certain.some(issue=>issue.item===item) && !estimates.some(issue=>issue.item===item)).map(item=>{
        const i=rows.indexOf(item);
        return <button key={item.id} type="button" aria-label={t('Bổ sung ghim')+' · '+item.title} onClick={()=>edit(item,true)}>
          <b>{item.title} · {t('Bổ sung ghim')}</b>
          <span>{[rows[i-1],item,rows[i+1]].filter(Boolean).map(s=>s.title).join(' → ')}</span>
        </button>;
      })}
      {certain.map(({item,label})=><button key={item.id} type="button" onClick={()=>edit(item)}>
        <b>{item.time || '—'} · {item.title}</b><span>{t(label)}{missingPins.includes(item)?' · '+t('Thiếu ghim'):''} · {t('Sửa')}</span>
      </button>)}
      {estimates.map(({item,short})=><button key={item.id} type="button" onClick={()=>edit(item)}>
        <b>{item.time} · {item.title}</b><span>{t('Có thể trễ khoảng')} {time(short)} · {t('Sửa')}</span>
      </button>)}
      {measuredGaps>0 && <p>{t('Thời gian trống dự kiến')} · {time(buffer)} · {t('Dài nhất')} {time(longestBreak)}</p>}
      <details className="tm-day-estimates">
        <summary>{t('Cách tính thời gian')}<ChevronDown size={16} aria-hidden="true"/></summary>
        {defaults>0 && <small>{defaults} {t('hoạt động tạm tính 60 phút mỗi mục.')}</small>}
        {untimed>0 && <small>{untimed} {t('hoạt động chưa hẹn giờ.')}</small>}
        {missingWindows>0 && <small>{missingWindows} {t('điểm chưa có khung giờ mở cửa.')}</small>}
        {unknown>0 && <small>{t('Chặng chưa rõ thời gian được loại khỏi phép tính khoảng nghỉ.')}</small>}
        <small>{t('Tổng thời lượng gồm cả các mục trùng giờ. Khoảng trống có thể dùng để chờ hoặc nghỉ.')}</small>
      </details>
      {ordered && <BookingDay tripId={tripId} rows={rows} ordered={ordered}/>}
      {budget && <Link to={'/trips/'+tripId+'/expenses'}>{t('Ngân sách chung cả chuyến')} · {t(budget.remaining>=0?'Còn':'Vượt')} {money(Math.abs(budget.remaining),budget.currency,true)}
        {budget.other && <small>{t('Chưa tính các đồng tiền khác.')}</small>}</Link>}
    </div>
  </details>;
}
