import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Clock3,CloudRain} from 'lucide-react';
import {useTranslate} from '@/lib/language';
import {leaveAt,todayPhase} from './todayTiming';
import {LocalOutlook} from './LocalOutlook';
import {ShareTrip} from './TripMemories';
import {Preparation} from './Preparation';
import {money} from './expenseMoney';
import type {Stop,TripResult} from './journey';

type Plan=Exclude<TripResult,{role:'VIEWER'}>;
type Stage=ReturnType<typeof todayPhase>;

function Departure({zone,stop,clock}:{zone:string;stop:Stop;clock:Date}){
  const t=useTranslate();
  const [minutes,set]=useState('');
  const leave=leaveAt(zone,stop,minutes);
  if(!stop.time)return <p>{t('Chưa chốt giờ đến. Kiểm tra lịch cùng nhóm.')}</p>;
  return <details className="tm-when">
    <summary><Clock3 size={17}/>{t('Mấy giờ nên đi?')}</summary>
    <label>{t('Di chuyển và dự phòng (phút)')}
      <input inputMode="numeric" maxLength={3} placeholder="15" value={minutes} onChange={e=>set(e.target.value)}/>
    </label>
    <p role="status">{!minutes?t('Tự ước tính thời gian từ chỗ bạn đến điểm hẹn.'):
      !leave?t('Nhập từ 0 đến 720 phút và kiểm tra giờ địa phương.'):
      <><strong>{t(leave.instant<clock.getTime()?'Đã qua giờ đi dự kiến':'Nên đi lúc')} {leave.time}
        {stop.date!==leave.date && ' · '+leave.date.split('-').reverse().join('/')}</strong>
        {' · '}{t('để đến lúc')} {stop.time}</>}</p>
    <small>{t('Tính theo giờ của chuyến. Chỉ xem thử, lịch nhóm giữ nguyên.')}</small>
  </details>;
}

export function TodayFocus({plan,stage,clock,stop,budget}:{plan:Plan;stage:Stage;clock:Date;stop?:Stop;budget?:{currency:string;amount:number}|null}){
  const t=useTranslate();
  const [publish,show]=useState(false);
  const {trip}=plan;
  const root='/trips/'+trip.id;
  const planner=root+'/planner';
  const ready=stage==='week' || stage==='tomorrow';
  const open=trip.state==='OPEN';
  const tasks=plan.teamIdeas && open && <Link to={planner+'?tasks=1'}>{t('Việc của nhóm')}</Link>;
  if(stage==='later')return <section className="tm-day-focus">
    <h2>{t('Nhớ chuyến đi này?')}</h2>
    <p>{t('Mở album để xem lại những khoảnh khắc nhóm còn chia sẻ.')}</p>
  </section>;
  if(stage==='returned')return <section className="tm-day-focus">
    <h2>{t('Khép lại chuyến đi')}</h2>
    <div><Link to={root+'/expenses'}>{t('Kiểm tra số dư')}</Link>
      <Link to={root+'/memories'}>{t(plan.recap?'Album và tổng kết':'Album chuyến đi')}</Link>
      {plan.role==='OWNER' && <button className="tm-inline-action" onClick={()=>show(true)}>{t('Biến thành cẩm nang')}</button>}
      {publish && plan.role==='OWNER' && <ShareTrip data={plan} close={()=>show(false)} initialTab="guide"/>}
    </div>
  </section>;
  if(stage==='planning')return <section className="tm-day-focus">
    <h2>{t('Khi nào cả nhóm rảnh?')}</h2>
    <div>
      {plan.groupRounds && open && <Link to={planner+'?round=1'}>{t('Ngày rảnh và bình chọn')}</Link>}
      <Link to={planner+'?ideas=1'}>{t('Xem Ý tưởng')}</Link>
    </div>
  </section>;
  if(stage==='active')return <section className="tm-day-focus tm-day-tools">
    {stop && <Departure key={stop.id+stop.time} zone={trip.timezone} stop={stop} clock={clock}/>}
    <details>
      <summary><CloudRain size={17}/>{t('Nếu trời mưa')}</summary>
      <p>{t('Cân nhắc quán cà phê hoặc bảo tàng trong nhà. Kiểm tra giờ mở cửa và hỏi nhóm trước khi đổi lịch.')}</p>
      <div>
        <Link to={planner+'?ideas=1'}>{t('Xem Ý tưởng')}</Link>
        {plan.groupRounds && open && <Link to={planner+'?round=1'}>{t('Bình chọn nhóm')}</Link>}
      </div>
      {import.meta.env.MODE==='device-review' && import.meta.env.VITE_TRIPMATE_LOCAL_OUTLOOK==='on' &&
        import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' && stop?.placeId && stop.date
        ?<LocalOutlook key={trip.id+':'+stop.id+':'+stop.date+':'+stop.placeId} place={stop.placeId} date={stop.date} clock={clock}/>
        :<small>{t('Chưa có dự báo thời tiết cho điểm này.')}</small>}
    </details>
  </section>;
  return <section className="tm-day-focus">
    <h2>{t(stage==='tomorrow'?'Sẵn sàng lên đường':ready?'Kiểm tra trước khi đi':'Chuẩn bị cùng nhóm')}</h2>
    {stage==='tomorrow' && stop && <>
      <p><strong>{stop.time}</strong> · {stop.title}</p>
      <Departure key={stop.id+stop.time} zone={trip.timezone} stop={stop} clock={clock}/>
    </>}
    {ready?<p>{t(stage==='tomorrow'?'Kiểm tra vé, giấy tờ và điểm hẹn của bạn.':'Soạn hành lý và kiểm tra xác nhận đặt chỗ. Chưa có dự báo thời tiết.')}</p>
      :budget!==undefined && <p>{budget?t('Ngân sách chung')+' · '+money(budget.amount,budget.currency):t('Chưa đặt ngân sách chung.')}</p>}
    <div>
      {ready && plan.preparation && <Preparation plan={plan} clock={clock}/>}
      {tasks}
      {!ready && <Link to={root+'/expenses'}>{t('Xem ngân sách')}</Link>}
    </div>
  </section>;
}
