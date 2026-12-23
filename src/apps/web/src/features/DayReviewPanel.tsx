import {ChevronDown,Clock3} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useTranslate} from '@/lib/language';
import type {Stop} from './journey';
import {budgetStatus,reviewDay} from './dayReview';
import {money} from './Expenses';

export function DayReview({rows,roads,zone,edit,budget,tripId}:{
  rows:Stop[];roads:Map<string,number>;zone:string;edit:(s:Stop)=>void;
  budget:ReturnType<typeof budgetStatus>;tripId:string;
}){
  const t=useTranslate();
  const {certain,estimates,active,drive,defaults,unknown,untimed,dense}=reviewDay(rows,zone,roads);
  const time=(n:number)=>n<60?n+' '+t('phút'):Math.floor(n/60)+' '+t('giờ')+(n%60?' '+n%60+' '+t('phút'):'');
  const warning=certain.length>0 || estimates.length>0 || dense;
  return <details className="tm-day-review" data-warning={warning}>
    <summary><Clock3 size={17}/><span>{certain.length?certain.length+' '+t('hoạt động ngoài khung giờ'):
      estimates.length?t('Có thể trễ hẹn'):dense?t('Ngày khá dày'):t('Xem lại ngày này')}
      <small>{time(active)} {t('hoạt động')}{drive?' + '+time(drive)+' '+t('di chuyển dự kiến'):''}
        {unknown?' · '+unknown+' '+t('chặng chưa tính'):''}</small></span><ChevronDown size={17}/></summary>
    <div>
      {certain.map(({item,label})=><button key={item.id} type="button" onClick={()=>edit(item)}>
        <b>{item.time || '—'} · {item.title}</b><span>{t(label)} · {t('Sửa')}</span>
      </button>)}
      {estimates.map(({item,short})=><button key={item.id} type="button" onClick={()=>edit(item)}>
        <b>{item.time} · {item.title}</b><span>{t('Có thể trễ khoảng')} {time(short)} · {t('Sửa')}</span>
      </button>)}
      {dense && <p>{t('Dự tính từ 10 giờ hoạt động và di chuyển. Cân nhắc chừa giờ ăn, nghỉ hoặc chuyển bớt sang ngày khác.')}</p>}
      <small>{t('Cộng thời lượng từng mục, kể cả khi trùng giờ. Chưa tính thời gian chờ.')}</small>
      {defaults>0 && <small>{defaults} {t('hoạt động tạm tính 60 phút mỗi mục.')}</small>}
      {untimed>0 && <small>{untimed} {t('hoạt động chưa hẹn giờ.')}</small>}
      <small>{t('Chưa có dự báo thời tiết đã xác minh. Chuẩn bị phương án khi mưa.')}</small>
      {budget && <Link to={'/trips/'+tripId+'/expenses'}>{t('Ngân sách chung cả chuyến')} · {t(budget.remaining>=0?'Còn':'Vượt')} {money(Math.abs(budget.remaining),budget.currency,true)}
        {budget.other && <small>{t('Chưa tính các đồng tiền khác.')}</small>}</Link>}
    </div>
  </details>;
}
