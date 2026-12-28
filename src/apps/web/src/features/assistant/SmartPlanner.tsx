import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronDown,Clock3,Coffee,Utensils} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import type {Stop} from '../journey';
import {rainShelter} from '../rainShelter';
import {clock} from '../visitTiming';
import {dayAdvice,delayNotice,type PauseDraft} from './itineraryAdvice';
import {delayIdeas,type DelayPlan,type Change} from './delayIdeas';
import './smartPlanner.css';

type ReviewProps={
  rows:Stop[];zone:string;now:number;roads:ReadonlyMap<string,number>;places?:readonly CatalogPlace[];
  busy:boolean;edit:(stop:Stop)=>void;add:(pause:PauseDraft)=>void;
  backup?:(stopId:string)=>void;optimize?:()=>void;
};

export function DayAssistant({rows,zone,now,roads,places,busy,edit,add,backup,optimize}:ReviewProps){
  const en=useLanguage(s=>s.language==='en');
  const [value,set]=useState('');
  const allowance=/^\d{1,4}$/.test(value) && Number(value)<=1440?Number(value):undefined;
  const {slots,packed,review,manual,overlap,clockProblem,finished}=dayAdvice(rows,zone,now,roads,allowance);
  const {certain,unknown,heavy,tight,estimates,drive,active,defaults,untimed}=review;
  const unavailable=certain[0]?.item;
  const alternative=unavailable && places && rainShelter(places.filter(p=>!rows.some(r=>r.placeId===p.id)),unavailable);
  const names=en?{lunch:'Lunch',dinner:'Dinner',rest:'Take a break'}:{lunch:'Ăn trưa',dinner:'Ăn tối',rest:'Nghỉ chân'};
  const min=en?'min':'phút';
  const load=heavy||tight||!!overlap||!!estimates.length;
  if(finished || !rows.length || (!load && !unavailable && !slots.length && !packed.length && !clockProblem &&
    (!(unknown+manual) || active<180)))return null;
  const headline=clockProblem?(en?'Check local times':'Kiểm tra giờ địa phương'):
    unavailable?(en?'Check opening hours':'Kiểm tra giờ mở cửa'):
    load?(en?'A tight schedule':'Lịch khá sát nhau'):
    slots.length?names[slots[0].kind]+' · '+clock(slots[0].from):
    packed.length?(en?'Make room for a break':'Chừa thêm giờ ăn nghỉ'):(en?'Find a break':'Tìm giờ ăn nghỉ');
  return <details className="tm-smart-day" data-tight={load||!!unavailable}>
    <summary>
      {load || unavailable?<Clock3 size={17}/>:<Coffee size={17}/>}
      <span>{headline}</span><ChevronDown size={16} aria-hidden="true"/>
    </summary>
    <div className="tm-smart-body">
      {clockProblem && <p>{en?'Some local times are ambiguous. Check the trip time zone before adding a break.':
        'Có giờ địa phương chưa xác định. Kiểm tra múi giờ trước khi xếp thêm giờ nghỉ.'}</p>}
      {unavailable && <div>
        <bdi>{unavailable.title}</bdi>
        <p>{unavailable.visit?.windows?.length===0?(en?'Marked closed all day in your plan.':'Lịch đã ghi nơi này đóng cả ngày.'):
          (en?'Outside the opening hours in your plan.':'Nằm ngoài giờ mở cửa đã nhập.')}</p>
        <button type="button" disabled={busy} onClick={()=>edit(unavailable)}>{en?'Review time':'Kiểm tra giờ'}</button>
        {backup && unavailable.time && <button type="button" disabled={busy} onClick={()=>backup(unavailable.id)}>
          {en?'Preview a backup':'Xem phương án dự phòng'}
        </button>}
        {alternative && <p><Link to={'/places/'+alternative.id}>{en?'Nearby':'Gần đó'} · {alternative.name}</Link>
          <small>{en?'Check opening hours first.':'Cần kiểm tra giờ mở cửa trước.'}</small></p>}
      </div>}
      {load && <div>
        {overlap && <p><bdi>{overlap.item.title}</bdi> · {en?'Starts before the previous visit ends.':'Bắt đầu khi hoạt động trước chưa kết thúc.'}</p>}
        {estimates.slice(0,2).map(({item,short})=><p key={item.id}><bdi>{item.title}</bdi> · {en?'Allow another':'Cần thêm'} {short} {min}</p>)}
        {(heavy||tight) && <p>{en?'Visits and known travel':'Hoạt động và chặng đã tính'} · {active+drive} {min}</p>}
        {optimize && <button type="button" disabled={busy} onClick={optimize}>{en?'Compare routes':'So sánh tuyến đường'}</button>}
        {(overlap || estimates.length>0) && <button type="button" disabled={busy} onClick={()=>edit(overlap?.item??estimates[0].item)}>
          {en?'Review appointment':'Xem lại giờ hẹn'}
        </button>}
      </div>}
      {(!!unknown || !!manual) && <label>
        <span>{en?'Minutes per unmeasured leg':'Số phút mỗi chặng chưa tính'} ({unknown+manual})</span>
        <input inputMode="numeric" maxLength={4} placeholder="15" aria-invalid={!!value && allowance===undefined}
          value={value} disabled={busy} onChange={e=>set(e.target.value)}/>
        {value && allowance===undefined && <small>{en?'Enter 0 to 1,440 minutes.':'Nhập từ 0 đến 1.440 phút.'}</small>}
      </label>}
      {slots.map(slot=><div key={slot.kind} className="tm-smart-pause">
        {slot.kind==='rest'?<Coffee size={18}/>:<Utensils size={18}/>}
        <div><strong>{names[slot.kind]} · {clock(slot.from)}–{clock(slot.from+slot.minutes)}</strong>
          <p>{en?'After':'Sau'} <bdi>{slot.after}</bdi>{!!slot.travel &&
            <> · {en?'Allow':'Chừa'} {slot.travel} {min} {en?'to':'đến'} <bdi>{slot.before}</bdi></>}</p>
        </div>
        <button type="button" disabled={busy} onClick={()=>add({title:names[slot.kind],time:clock(slot.from),visit:{minutes:slot.minutes}})}>
          {en?'Preview':'Xem trước'}
        </button>
      </div>)}
      {packed.map(kind=><p key={kind}>{names[kind]} · {en?'No continuous gap of':'Chưa có khoảng trống liền'} {kind==='rest'?15:45} {min}.</p>)}
      {!!slots.length && <small>{en?'Assumes a pause at the previous stop. Check travel time if you add a detour.':
        'Tạm tính nghỉ tại điểm trước. Kiểm tra lại giờ di chuyển nếu ghé nơi khác.'}</small>}
      {!!defaults && <small>{defaults} {en?'visits estimated at 60 minutes each.':'hoạt động tạm tính 60 phút mỗi điểm.'}</small>}
      {!!untimed && <small>{untimed} {en?'untimed visits excluded from break suggestions.':'điểm chưa hẹn giờ, chưa tính vào gợi ý nghỉ.'}</small>}
    </div>
  </details>;
}

export function DelayOptions({pick,...plan}:DelayPlan & {pick:(change:Change)=>void}){
  const en=useLanguage(s=>s.language==='en');
  const [ideas,show]=useState<ReturnType<typeof delayIdeas>>();
  if(plan.rows.length>40 || plan.rows.length<2)return null;
  return <div className="tm-smart-delay">
    <button type="button" className="tm-inline-action" onClick={()=>show(delayIdeas(plan))}>
      {en?'Find a way to keep this appointment':'Tìm cách giữ giờ hẹn'}
    </button>
    {ideas && <small role="status">{!ideas.length?
      (en?'No suitable single change found. Review travel or delay times.':'Chưa tìm được cách chỉ chỉnh một điểm. Kiểm tra lại thời gian trễ và di chuyển.'):
      (en?'Choose a preview. The group schedule only changes after confirmation.':'Chọn để xem trước. Lịch nhóm chỉ thay đổi khi bạn xác nhận.')}</small>}
    {ideas?.map(({activity,change,next,after,changed})=>{
      const action=change.kind==='shorten'?(en?'Shorten to ':'Rút còn ')+change.minutes+(en?' min':' phút'):
        change.kind==='swap'?(en?'Swap with ':'Đổi chỗ với ')+next?.title:
        change.kind==='later'?(en?'Move to the next day':'Chuyển sang ngày sau'):(en?'Return to Ideas':'Đưa về Ý tưởng');
      return <button className="tm-smart-choice" key={change.kind} type="button" onClick={()=>pick(change)}>
        <strong><bdi>{activity.title}</bdi>{after && after!==activity.time?' · '+after:''}</strong>
        <span>{action}</span>
        <small>{changed} {en?'activities affected':'hoạt động thay đổi'}</small>
      </button>;
    })}
  </div>;
}

export function DepartureAlert({rows,stop,zone,now,lead,planner,editable}:{
  rows:Stop[];stop:Stop;zone:string;now:number;lead:string;planner:string;editable:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  const notice=delayNotice(rows,stop,zone,now,lead);
  if(!notice)return null;
  const {delay,booked,issue}=notice;
  const possible=editable && issue!=='fixed' && issue!=='past' && issue!=='clock';
  return <div className="tm-smart-departure">
    <strong>{en?'Leaving now, you may arrive ':'Đi ngay có thể đến trễ '}{delay} {en?'min late.':'phút.'}</strong>
    {issue==='fixed' && <span>{en?'This appointment is fixed. Contact the group before changing plans.':
      'Điểm này có giờ cố định. Báo cho nhóm trước khi thay đổi.'}</span>}
    {issue==='hours' && <span>{en?'Check opening hours.':'Kiểm tra giờ mở cửa.'}</span>}
    {booked && <span>{en?'Next fixed time':'Giờ cố định tiếp theo'} · {booked.time} <bdi>{booked.title}</bdi></span>}
    <Link to={planner+'?day='+stop.date+(possible?'&delay='+delay+'&delayFrom='+encodeURIComponent(stop.id):'')}>
      {possible?(en?'Preview adjusted times':'Xem lịch điều chỉnh'):(en?'Check itinerary':'Kiểm tra lịch trình')}
    </Link>
  </div>;
}
