import {useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {travelText} from '@tripmate/api-contract/search';
import {localClockValue} from '@tripmate/api-contract';
import {currencyDigits,draftIssue,sharedSpending} from '@tripmate/api-contract/journey';
import {Modal,Message} from '@/components/tripmate/Controls';
import type {CatalogPlace,PlaceNote} from '@/components/tripmate/PlacePicker';
import {api,operationKey,useCatalog,useResource,useMutation,TripMateError} from '@/lib/api';
import {useSession} from '@/lib/session';
import {useWorkspace} from '@/state/workspace';
import {useTranslate} from '@/lib/language';
import {localDate,type TripResult,type Stop} from './journey';
import {useDiscoveryChoices} from './DiscoveryChoices';
import {money} from './expenseMoney';
import {evidence,overages,sketch,understand} from './suggestionRules';
import {demoRanker} from './suggestionModel';
import type {WeekendInput} from './weekendPlan';

import type {SuggestionProps as Props} from './DataSuggestions';
type Intent=ReturnType<typeof understand>;
const examples=['Đà Lạt 3 ngày 2 đêm, thích cà phê, dưới 2 triệu một người','Sáng gần hồ ăn gì?',
  'Mưa rồi, đổi lịch chiều nay','Nhóm trễ 45 phút nhưng đã mua vé','Vì sao vượt ngân sách, có thể tiết kiệm ở đâu?'];
export default function Panel(props:Props & {close:()=>void}){
  const t=useTranslate();
  const [text,type]=useState(props.query??'');
  const [question,ask]=useState('');
  const account=useSession(s=>s.verified && !!s.user);
  const choices=useDiscoveryChoices(account && !props.tripId);
  const places=useCatalog<CatalogPlace>(!props.tripId && !!question);
  const eligible=(places.data?.items??[]).filter(p=>!choices.evaluate(p.name+' '+p.category).hidden);
  const hiddenSubjects=choices.value?.hidden??[];
  const request=understand(question,eligible);
  const prompts=props.tripId?examples.slice(2):props.place?[examples[1],examples[0]]:examples.slice(0,2);
  const [rank]=useState(()=>demoRanker());
  const denied=request.topic==='denied';
  return <Modal title={t('Gợi ý theo dữ liệu')} close={props.close} className="tm-suggestion-dialog">
    <div className="tm-stack tm-suggestion">
      <form className="tm-form" onSubmit={event=>{event.preventDefault();ask(text.trim())}}>
        <label>{t('Bạn muốn tìm hiểu gì?')}
          <textarea rows={2} maxLength={240} required value={text} name="request" onChange={event=>{type(event.target.value);ask('')}}/>
        </label>
        <small>{t('Xử lý trên thiết bị. Không nhập mã vé, địa chỉ riêng hay thông tin tài khoản.')}</small>
        <div className="tm-actions">
          <button className="tm-button tm-primary" disabled={!text.trim()}>{t('Xem gợi ý')}</button>
          {!!text && <button type="button" className="tm-text-button" onClick={()=>{type('');ask('')}}>{t('Xóa câu hỏi')}</button>}
        </div>
      </form>
      {!question?<div className="tm-stack">{prompts.map(sample=><button type="button" className="tm-chip" key={sample}
          onClick={()=>{type(sample);ask(sample)}}>{sample}</button>)}</div>:
        <section aria-live="polite" className="tm-stack tm-suggestion-result" key={question}>
          {denied?<p>{t('Không hỗ trợ truy cập dữ liệu riêng hoặc thay đổi quyền.')}</p>:
            ['late','rain','budget'].includes(request.topic)?props.tripId?
              <DuringTrip {...props} id={props.tripId} request={request}/>:<Link to="/trips">{t('Chọn chuyến rồi mở gợi ý trong lịch trình hoặc chi phí')}</Link>:
            props.tripId?<Link to="/explore">{t('Tìm nơi và lên lịch nháp trong Khám phá')}</Link>:
            <><Message loading={places.loading||choices.query.loading} error={places.error??choices.query.error}
              retry={()=>{places.refresh();choices.query.refresh()}}/>
              {places.data && !choices.query.loading && !choices.query.error && (request.coffee && hiddenSubjects.includes('Cà phê') || request.topic==='breakfast' && hiddenSubjects.includes('Ẩm thực'))?
                <p>{t('Chủ đề này đã được ẩn. Bạn có thể đổi tùy chọn trong bộ lọc Khám phá.')}</p>:
                !places.data || !!places.error || choices.query.loading || !!choices.query.error?null:<Destinations request={request} places={eligible}
                place={props.place} preferred={choices.value?.personalized?choices.value.prefer:[]} rank={rank}/>}</>}
        </section>}
      <small>{t('Chỉ dùng dữ liệu đang có. Đóng để quay lại, câu hỏi không lưu vào lịch sử.')}</small>
    </div>
  </Modal>;
}

function SourceNote({place,kind}:{place:CatalogPlace;kind:'ca-phe'|'an-sang'}){
  const t=useTranslate();
  const detail=useResource<{notes?:PlaceNote[]}>('/v1/places/'+place.id);
  const note=detail.data?.notes?.find(row=>row.id===kind);
  const ref=evidence(note);
  if(detail.loading)return <Message loading/>;
  if(!ref || !note || detail.error)return <p>{t('Chưa có nguồn phù hợp tại điểm này. Kiểm tra lại trước khi đi.')}</p>;
  return <aside className="tm-stack">
    <strong>{note.idea??note.subject}</strong>
    <p>{note.text}</p>
    <small>{t('Gợi ý trong khu vực. Chưa xác minh địa chỉ quán, khoảng cách, giá hay giờ mở cửa.')}</small>
    <a href={ref.source} target="_blank" rel="noopener noreferrer">{new URL(ref.source).hostname} · {ref.checked} ↗</a>
    {ref.stale && <small>{t('Nguồn quá 180 ngày. Kiểm tra lại với nơi cung cấp.')}</small>}
    <Link to={'/places/'+place.id}>{t('Xem nguồn và lưu ý tưởng')}</Link>
  </aside>;
}

function Destinations({places,place,request,preferred,rank}:{places:CatalogPlace[];place?:CatalogPlace;request:Intent;preferred:string[];rank:ReturnType<typeof demoRanker>}){
  const t=useTranslate();
  const [lake,select]=useState('');
  const {topic,intent}=request;
  const targets=intent.locations;
  const lakes=places.filter(p=>/^ho /.test(travelText(p.name)) && (!targets.length||targets.includes(p.destination)));
  const current=lakes.find(p=>p.id===(lake||request.lakeId||place?.id));
  if(topic==='breakfast')return current?<>
    <strong>{current.name} · {current.destination}</strong>
    <SourceNote place={current} kind="an-sang"/>
  </>:<>
    <strong>{t('Bạn đang nói đến hồ nào?')}</strong>
    {lakes.map(p=><button type="button" className="tm-button" key={p.id} onClick={()=>select(p.id)}>{p.name} · {p.destination}</button>)}
    {!lakes.length && <small>{t('Chưa tìm được hồ phù hợp trong danh mục.')}</small>}
  </>;
  if(topic!=='plan' || targets.length!==1 || !intent.days || intent.days>12 ||
    (intent.nights!==undefined && intent.nights!==intent.days-1))
    return <p>{t('Nhập một điểm đến có trong danh mục và từ 1 đến 12 ngày. Kiểm tra lại số đêm nếu có.')}</p>;
  return <Itinerary places={places} days={intent.days} destination={targets[0]} preferred={preferred} request={request} rank={rank}/>;
}

function Itinerary({places,days,destination,preferred,request,rank}:{places:CatalogPlace[];days:number;destination:string;preferred:string[];request:Intent;rank:ReturnType<typeof demoRanker>}){
  const t=useTranslate();
  const [start,setDate]=useState('');
  const [people,setPeople]=useState(String(request.people??''));
  const [budget,setBudget]=useState(String(request.intent.max??''));
  const [personal,allow]=useState(true);
  const [example,tag]=useState(false);
  const generation=useSession(s=>s.generation);
  const user=useSession(s=>s.user?.uid);
  const navigate=useNavigate();
  const {perPerson}=request.intent;
  const limit=Number(budget)*(perPerson?Number(people):1);
  const rows=sketch(places,destination,days,request.coffee,personal?preferred:[]);
  const stops=rows.flatMap(row=>row.place?[row.place]:[]);
  const first=stops[0];
  const end=start && Number.isFinite(Date.parse(start))?new Date(Date.parse(start)+(days-1)*86400000).toISOString().slice(0,10):'';
  const slots=stops.map((place,i)=>({day:i+1,time:'09:00',minutes:60,...(i && {title:place.name,placeId:place.id})}));
  const zone='Asia/Ho_Chi_Minh';
  const issue=!first || !start || !end || !/^[1-9]\d?$/.test(people) || !Number.isSafeInteger(limit) ||
    limit<=0 || limit>1000000000 || draftIssue(slots,start,end,zone);
  const form=useRef<HTMLFormElement>(null);
  const prepare=useMutation(async()=>{
    if(issue || !user || !first)return;
    const ranked=await rank({task:'rank',days,sourceIds:stops.map(item=>item.id)});
    if(!form.current?.isConnected || document.hidden || generation!==useSession.getState().generation)return;
    if(ranked && !example){tag(true);return}
    const query:WeekendInput={from:'',start,end,people,budget,perPerson,taste:'',mode:t('Chưa chọn phương tiện'),radius:'',fare:'',room:'',meals:''};
    const selection=operationKey(),cache=useWorkspace.getState().weekends;
    if(cache.size>=10)cache.delete(cache.keys().next().value!);
    cache.set(selection,{place:first,query,days,limit,min:0,max:0,missing:['Di chuyển','Lưu trú','Ăn uống','Vé tham quan','Phát sinh'],
      suggested:{slots,extra:'',earliest:''}});
    navigate('/trips/new',{state:{weekend:selection}});
  });
  if(!first)return <p>{t('Chưa có điểm phù hợp. Thử đổi khu vực hoặc chủ đề.')}</p>;
  return <>
    <h3>{destination} · {days} {t('ngày')} {days-1} {t('đêm')}</h3>
    <small>{t('Mỗi ngày một điểm trong cùng khu vực. Giờ tạm tính 9 giờ, mỗi điểm 60 phút. Chưa kiểm tra giờ mở cửa, chặng đi hay phương tiện.')}</small>
    {!!preferred.length && <label className="tm-check-row"><input type="checkbox" checked={personal}
      onChange={e=>allow(e.target.checked)}/>{t('Ưu tiên theo sở thích')} · {preferred.join(', ')}</label>}
    {request.coffee && <SourceNote place={first} kind="ca-phe"/>}
    <ol>{rows.map(({day,place})=><li key={day}><small>{t('Ngày')} {day}</small>
      {place?<Link to={'/places/'+place.id}>{place.name}</Link>:t('Để trống · thiếu dữ liệu')}</li>)}</ol>
    <form ref={form} className="tm-form" onSubmit={e=>{e.preventDefault();void prepare.run(undefined)}}>
      <label>{t('Số người đi')}<input required type="number" name="people" min={1} max={99} value={people} onChange={e=>setPeople(e.target.value)}/></label>
      <label>{t(perPerson?'Tối đa mỗi người (₫)':'Tối đa cả chuyến (₫)')}<input required type="number" name="budget" min={1} max={1000000000} value={budget} onChange={e=>setBudget(e.target.value)}/></label>
      {limit>0 && !!people && <strong>{t('Trần chi cho nhóm')} · {money(limit,'VND')}</strong>}
      <small className="tm-unknown-cost">{t('Chưa đủ giá ăn, ở, vé và di chuyển để kết luận vừa ngân sách. Dự tính chỉ giữ trên máy.')}</small>
      <label>{t('Ngày khởi hành')}<input required type="date" min="1900-01-01" max="9998-12-01" name="start" value={start} onChange={e=>setDate(e.target.value)}/></label>
      {example && <small>{t('Bản thử bằng dữ liệu giả. Thứ tự giữ theo danh mục.')}</small>}
      {user?<button className="tm-button tm-primary" disabled={!!issue||prepare.pending}>{t('Kiểm tra lịch nháp')}</button>:<Link to="/auth">{t('Đăng nhập để tạo chuyến')}</Link>}
      {limit>1000000000 && <small>{t('Trần chi cả nhóm tối đa 1 tỷ đồng cho bản nháp.')}</small>}
    </form>
  </>;
}

function DuringTrip(props:Props & {id:string;request:Intent;close:()=>void}){
  const {id,request,day,clock,revision,onReview,close}=props;
  const t=useTranslate();
  const base='/v1/trips/'+id;
  const budget=request.topic==='budget';
  const current=useResource<TripResult>(budget?null:base);
  const finance=useResource<unknown>(budget?base+'/expenses/shared-summary':null);
  const generation=useSession(s=>s.generation);
  const plan=current.data;
  const navigate=useNavigate();
  const mounted=useRef<HTMLDivElement>(null);
  const verify=useMutation(async({kind,target,date}:{kind:'late'|'rain';target:string;date:string})=>{
    const fresh=await api<TripResult>(base,{generation});
    if(!plan || fresh.grantVersion!==plan.grantVersion || fresh.role!==plan.role || !['EDITOR','OWNER'].includes(fresh.role) || fresh.trip.state!=='OPEN' ||
      fresh.trip.revision!==plan.trip.revision || (revision!==undefined && fresh.trip.revision!==revision) ||
      !mounted.current?.isConnected || document.hidden || generation!==useSession.getState().generation)
      throw new TripMateError(409,'conflict');
    close();
    if(onReview)return onReview(kind,target,request.minutes);
    navigate('/trips/'+id+'/planner?day='+date+'&'+(kind==='late'?'delay='+(request.minutes??45):'alternative='+target));
  });
  if(budget){
    if(finance.loading)return <Message loading/>;
    const checked=sharedSpending.safeParse(finance.data);
    if(!checked.success || finance.error)return <p role="alert">{t('Chưa thể đọc tổng chi chung. Kiểm tra quyền và tải lại.')}</p>;
    const {sharedActual,budget:limit,plan:categories}=checked.data;
    const over=overages(categories);
    const spent=limit?sharedActual[limit.currency]??0:0;
    const delta=limit?spent-Math.round(limit.amount*10**currencyDigits(limit.currency)):0;
    return <>
      <strong>{t('Sổ chung · không tính khoản riêng')}</strong>
      {Object.entries(sharedActual).map(([code,amount])=><div key={code}>{t('Đã chi')} · {money(amount,code,true)} ({code})</div>)}
      {limit?<p>{t('Ngân sách')} · {money(limit.amount,limit.currency)} · {t(delta>0?'Vượt':'Còn')} {money(Math.abs(delta),limit.currency,true)}</p>:
        <small>{t('Chưa đặt trần chi chung. Chỉ so sánh hạng mục có dự toán cùng loại tiền.')}</small>}
      {!categories.totals?<small>{t('Thiếu dữ liệu lịch sử để phân tích theo hạng mục.')}</small>:
        over.length?over.map(row=><aside key={row.category}>
          <strong>{row.category} · {t('vượt')} {money(row.over,row.currency,true)}</strong>
          <p>{t('Thực chi')} {money(row.actual,row.currency,true)} / {t('dự toán')} {money(row.limit,row.currency,true)}</p>
          <small>{t(row.category==='Di chuyển'?'Xem các chặng chưa mua vé để ghép xe hoặc giảm lượt đi lại.':'So sánh giá cho các khoản chưa cam kết trong hạng mục này.')}</small>
        </aside>):<p>{t('Chưa thấy hạng mục vượt hạn mức đã đặt.')}</p>}
      <Link to={'/trips/'+id+'/expenses'} onClick={close}>{t('Kiểm tra sổ chi')}</Link>
    </>;
  }
  const reload=props.refreshPlan && <button className="tm-button" type="button"
    onClick={()=>{close();props.refreshPlan?.()}}>{t('Tải lại lịch')}</button>;
  if(current.loading)return <Message loading/>;
  if(!plan || current.error || plan.role==='VIEWER' || (revision!==undefined && revision!==plan.trip.revision))
    return <p role="alert">{t('Lịch hoặc quyền đã thay đổi. Mở lại chuyến để kiểm tra.')}{reload}</p>;
  const {trip}=plan;
  const now=clock??new Date();
  const date=request.afternoon?localDate(trip.timezone,now):day??localDate(trip.timezone,now);
  const rain=request.topic==='rain';
  const available:Stop[]=plan.activities.filter(row=>{
    if(row.date!==date || !row.time || (request.afternoon && (row.time<'12:00'||row.time>='18:00')))return false;
    const time=localClockValue(trip.timezone,row.date,row.time);
    return typeof time==='number' && (rain?time:time+(row.visit?.minutes??60)*60000)>now.getTime();
  });
  available.sort((a,b)=>a.time!.localeCompare(b.time!));
  const target=rain?available.find(row=>!row.timeLocked && row.alternativeId)??available.find(row=>!row.timeLocked):available[0];
  const backup=target?.alternativeId && plan.activities.find(row=>row.id===target.alternativeId && !row.date && !row.dayIndex);
  const unverifiedTicket=request.ticket && !available.some(row=>row.timeLocked);
  const allowed=trip.state==='OPEN' && ['OWNER','EDITOR'].includes(plan.role) && (!onReview || day===date);
  return <div ref={mounted} className="tm-stack">
    <strong>{date.split('-').reverse().join('/')} · {trip.timezone}</strong>
    {rain?<small>{t('Theo tình trạng mưa bạn vừa báo. Chưa có dự báo trực tiếp. Kiểm tra giờ mở cửa và thời gian đi lại.')}</small>:
      <small>{t('Giữ giờ đã khóa. Nếu vé chưa khóa giờ, hãy khóa trước khi đổi lịch.')}</small>}
    {available.map(row=><span key={row.id}>{row.time} · {row.title}{row.timeLocked?' · '+t('Khóa giờ'):''}</span>)}
    {!target?<p>{t('Không có hoạt động phù hợp còn thời gian trong ngày này.')}</p>:
      unverifiedTicket?<p>{t('Chưa tìm thấy giờ vé đã khóa. Hãy khóa giờ vé trong lịch rồi thử lại.')}</p>:
      !allowed?<p>{t('Mở đúng ngày với quyền sửa lịch để xem phương án thay đổi.')}</p>:
      rain && !backup?<p>{t('Chưa gắn phương án dự phòng phù hợp. Hãy chọn ý tưởng trong lịch trước khi đổi.')}</p>:
      !rain && (!request.minutes || request.minutes>720)?<p>{t('Nhập độ trễ từ 1 đến 720 phút.')}</p>:<>
        {backup && rain && <p>{target.title} → {backup.title}</p>}
        {verify.error?<p role="alert">{t('Không còn xác nhận được quyền hoặc phiên bản lịch. Hãy tải lại.')}{reload}</p>:
          <button type="button" className="tm-button tm-primary" disabled={verify.pending}
            onClick={()=>void verify.run({kind:rain?'rain':'late',target:target.id,date})}>
            {rain?t('Xem trước phương án dự phòng'):t('Xem lịch trễ')+' '+request.minutes+' '+t('phút')}
          </button>}
      </>}
  </div>;
}
