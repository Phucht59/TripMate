import {DataSuggestions} from './DataSuggestions';
import {DepartureOrigin} from './DepartureOrigin';
import {DepartureAlert} from './assistant/SmartPlanner';
import {reviewEnabled} from './dayReview';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {rainShelter} from './rainShelter';
import {daySuggestion} from './daySuggestion';
import {sameDestination} from './useTripChoices';
import {useWorkspace} from '@/state/workspace';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {ArrowUpRight,Clock3,CloudRain,Wallet,Images,NotebookPen,ChevronRight} from 'lucide-react';
import {useLanguage,useTranslate} from '@/lib/language';
import {companionEnabled} from '@/lib/companion';
import {leaveAt,todayPhase} from './todayTiming';
import {LocalOutlook} from './LocalOutlook';
import {occurrenceLabel} from './ClockChoice';
import {ShareTrip} from './TripMemories';
import {Preparation} from './Preparation';
import {money} from './expenseMoney';
import type {Stop,TripResult} from './journey';

type Plan=Exclude<TripResult,{role:'VIEWER'}>;
type Stage=ReturnType<typeof todayPhase>;

export function EmptyDayIdea({plan,places=[]}:{
  plan:{trip:Pick<Plan['trip'],'id'|'destination'>;activities:readonly Pick<Stop,'placeId'>[]};
  places?:readonly CatalogPlace[];
}){
  const t=useTranslate();
  const {trip,activities}=plan;
  const idea=daySuggestion(places,trip.destination,activities.map(stop=>stop.placeId));
  if(idea)return <Link className="tm-today-idea" to={'/places/'+idea.id} state={{viaOverview:true,groupTrip:trip.id}}>
    <span><small>{t('Gợi ý')} · {idea.destination}</small>{idea.name}</span>
    <ArrowUpRight size={18} aria-hidden/>
  </Link>;
  // A custom trip destination can contain private free text. Only apply a
  // public catalog label when the route names a single matching destination.
  const area=places.find(place=>sameDestination(place.destination,trip.destination))?.destination;
  return <Link className="tm-inline-action" to="/explore" onClick={event=>{
    if(!area || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    useWorkspace.getState().update('explore',{query:'',destination:area,filter:'Địa điểm',interest:'',guideBudget:0,filtersLeft:0,placesLeft:0,scrollTop:0});
  }}>{area?t('Khám phá')+' '+area:t('Tìm nơi muốn ghé để thêm vào chuyến đi')}</Link>;
}

function Departure({zone,stop,clock,destination,plan}:{destination?:string;zone:string;stop:Stop;clock:Date;plan?:Plan}){
  const t=useTranslate();
  const [minutes,set]=useState('');
  const [open,show]=useState(false);
  const leave=leaveAt(zone,stop,minutes);
  if(!stop.time)return <p>{t('Chưa chốt giờ đến. Kiểm tra lịch cùng nhóm.')}</p>;
  return <details className="tm-when" onToggle={event=>show(event.currentTarget.open)}>
    <summary><Clock3 size={17}/>{t('Mấy giờ nên đi?')}</summary>
    <label>{t('Di chuyển và dự phòng (phút)')}
      <input inputMode="numeric" maxLength={3} placeholder="15" value={minutes} onChange={e=>set(e.target.value)}/>
    </label>
    <p role="status">{!minutes?t('Tự ước tính thời gian từ chỗ bạn đến điểm hẹn.'):
      !leave?t('Nhập từ 0 đến 720 phút và kiểm tra giờ địa phương.'):
      <><strong>{t(leave.instant<clock.getTime()?'Đã qua giờ đi dự kiến':'Nên đi lúc')} {leave.time}
        {leave.occurrence!==undefined && ' · '+occurrenceLabel(leave.date,leave.time,leave.occurrence)}
        {stop.date!==leave.date && ' · '+leave.date.split('-').reverse().join('/')}</strong>
        {' · '}{t('để đến lúc')} {stop.time}</>}</p>
    <small>{t('Tính theo giờ của chuyến. Chỉ xem thử, lịch nhóm giữ nguyên.')}</small>
    {reviewEnabled && plan && leave && <DepartureAlert rows={plan.activities} stop={stop} zone={zone} now={clock.getTime()}
      lead={minutes} planner={'/trips/'+plan.trip.id+'/planner'} editable={plan.trip.state==='OPEN' && (plan.role==='OWNER'||plan.role==='EDITOR')}/>}
    {open && destination && <DepartureOrigin destination={destination}/>}
  </details>;
}

export function TodayFocus({plan,stage,clock,stop,budget,missing,destination,places,suggest=true,quietDays=[]}:{
  places?:CatalogPlace[];destination?:string;plan:Plan;missing:Stop[];stage:Stage;clock:Date;stop?:Stop;
  budget?:{currency:string;amount:number}|null;suggest?:boolean;quietDays?:string[];
}){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const [publish,show]=useState(false);
  const {trip}=plan;
  const root='/trips/'+trip.id;
  const planner=root+'/planner';
  const fallback=stop?.alternativeId && plan.activities.find(row=>row.id===stop.alternativeId && !row.date && !row.dayIndex);
  const indoor=stage==='active' && !fallback && places && stop ? rainShelter(places,stop) : undefined;
  const ready=stage==='week' || stage==='tomorrow';
  const open=trip.state==='OPEN';
  const scheduled=new Set(plan.activities.map(row=>row.date));
  const empty:string[]=[];
  if(ready && trip.startDate && trip.endDate){
    for(let d=Date.parse(trip.startDate);d<=Date.parse(trip.endDate) && empty.length<366;d+=86400000){
      const date=new Date(d).toISOString().slice(0,10);
      if(!scheduled.has(date) && !quietDays.includes(date))empty.push(date);
    }
  }
  const tasks=plan.teamIdeas && open && <Link to={planner+'?tasks=1'}>{t('Việc của nhóm')}</Link>;
  if(stage==='later'){
    const route=plan.activities.filter(s=>s.date).sort((a,b)=>(a.date!+(a.time??'')).localeCompare(b.date!+(b.time??'')));
    const places=[...new Map(route.filter(s=>s.placeId).map(s=>[s.placeId,s])).values()].slice(0,3);
    return <section className="tm-day-focus">
      <h2>{t('Nhớ chuyến đi này?')}</h2>
      <p>{trip.destination} · {new Set(route.map(s=>s.date)).size} {t('ngày có lịch')} · {route.length} {t('hoạt động')}</p>
      {!!places.length && <div>{places.map(s=><Link key={s.id} to={'/places/'+s.placeId}>{s.title}</Link>)}</div>}
      <div><Link to={root+'/memories'}>{t(plan.recap?'Album và tổng kết':'Album chuyến đi')}</Link>
        <Link to={root+'/expenses'}>{t('Kiểm tra số dư')}</Link>
        <Link to={'/trips/new?destination='+encodeURIComponent(trip.destination)}>{t('Lên lịch chuyến mới')}</Link>
      </div>
    </section>;
  }
  if(stage==='returned')return <section className="tm-day-focus tm-return-list">
    <h2>{t('Khép lại chuyến đi')}</h2>
    <div><Link to={root+'/expenses'}><Wallet size={19} aria-hidden/>{t('Kiểm tra số dư')}<ChevronRight size={16} aria-hidden/></Link>
      <Link to={root+'/memories'}><Images size={19} aria-hidden/>{t(plan.recap?'Album và tổng kết':'Album chuyến đi')}<ChevronRight size={16} aria-hidden/></Link>
      {plan.role==='OWNER' && <button className="tm-inline-action" onClick={()=>show(true)}><NotebookPen size={19} aria-hidden/>{t('Biến thành cẩm nang')}<ChevronRight size={16} aria-hidden/></button>}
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
    <DataSuggestions tripId={trip.id} clock={clock} revision={trip.revision}/>
    {stop && <Departure plan={plan} destination={destination} key={stop.id+stop.time} zone={trip.timezone} stop={stop} clock={clock}/>}
    <details>
      <summary><CloudRain size={17}/>{t('Nếu trời mưa')}</summary>
      {companionEnabled && <small>{en?
        'This is a rain scenario. Check shelter, travel time and opening hours before changing plans.':
        'Đây là tình huống giả định. Hãy kiểm tra mái che, thời gian di chuyển và giờ mở cửa trước khi đổi lịch.'}</small>}
      {fallback && stop?.date?<p>{t('Dự phòng')} · <strong>{fallback.title}</strong>
        {open && (plan.role==='OWNER'||plan.role==='EDITOR') &&
          <Link className="tm-rain-preview" to={planner+'?day='+stop.date+'&alternative='+stop.id}>{t('Xem trước khi đổi')}</Link>}
      </p>:(!companionEnabled || !indoor) && <p>{t('Cân nhắc quán cà phê hoặc bảo tàng trong nhà. Kiểm tra giờ mở cửa và hỏi nhóm trước khi đổi lịch.')}</p>}
      {indoor && <Link className="tm-indoor" to={'/places/'+indoor.id}>
        {t('Gần điểm hẹn')} · {indoor.name} · {t(indoor.category)}<ArrowUpRight size={16} aria-hidden="true"/>
      </Link>}
      <div>
        <Link to={planner+'?ideas=1'}>{t('Xem Ý tưởng')}</Link>
        {plan.groupRounds && open && <Link to={planner+'?round=1'}>{t('Bình chọn nhóm')}</Link>}
      </div>
      {import.meta.env.MODE==='device-review' && import.meta.env.VITE_TRIPMATE_LOCAL_OUTLOOK==='on' &&
        import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' && stop?.placeId && stop.date
        ?<LocalOutlook key={trip.id+':'+stop.id+':'+stop.date+':'+stop.placeId} place={stop.placeId} date={stop.date} clock={clock} zone={trip.timezone}/>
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
      {ready && open && suggest && (plan.role==='OWNER'||plan.role==='EDITOR') && <>
        {empty.length>0 && <Link className="tm-empty-day" to={planner+'?day='+empty[0]}>
          {empty.length} {t('ngày chưa có lịch')} · {t('Xếp ngày')} {empty[0].slice(5).split('-').reverse().join('/')}
        </Link>}
        {missing.length>0 && <Link className="tm-need-pin" to={planner+'?stop='+missing[0].id}>
          {missing.length} {t('điểm thiếu ghim')} · {missing[0].title}
        </Link>}
      </>}
      {tasks}
      {!ready && <Link to={root+'/expenses'}>{t('Xem ngân sách')}</Link>}
    </div>
  </section>;
}
