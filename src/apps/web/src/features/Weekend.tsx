import {useState} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {ArrowLeft,MapPin} from 'lucide-react';
import {Message,More} from '@/components/tripmate/Controls';
import {operationKey,usePaged,useResource} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useDisconnected,usePageHidden} from '@/lib/pageVisibility';
import {useWorkspace} from '@/state/workspace';
import {money} from './expenseMoney';
import {compareWeekend,type Destination,type WeekendDraft,type WeekendInput,type WeekendResult} from './weekendPlan';

export const weekendDemo=(import.meta.env.MODE==='device-review' || import.meta.env.VITE_TRIPMATE_DISC==='smart') && import.meta.env.VITE_TRIPMATE_WEEKEND!=='off';
const defaults:WeekendInput={from:'dinh-doc-lap',start:'',end:'',people:'2',budget:'',perPerson:true,
  taste:'',mode:'',radius:'',fare:'',room:'',meals:''};
const vnd=(n:number)=>money(n,'VND');
const range=(a:number,b:number)=>a===b?vnd(a):vnd(a)+' – '+vnd(b);

export function Weekend(){
  const t=useTranslate();
  const {key}=useLocation();
  const prior=useWorkspace(s=>s.weekendQuery);
  const [form,set]=useState<WeekendInput>(prior?.key===key?prior.query:defaults);
  const [history,include]=useState(false);
  const [tried,submit]=useState(prior?.key===key);
  const hidden=usePageHidden();
  const offline=useDisconnected();
  const active=!hidden && !offline;
  const catalog=usePaged<Destination>(active?'/v1/places':null);
  function update(patch:Partial<WeekendInput>){set({...form,...patch});submit(false)}
  const field=(id:keyof WeekendInput,title:string,placeholder='')=>{
    const dates=id==='start'||id==='end';
    return <label>{t(title)}
      <input name={id} type={dates?'date':'text'} inputMode={dates?undefined:'numeric'} value={String(form[id])} required={dates || id==='people'||id==='budget'}
        maxLength={16} placeholder={placeholder} min={id==='end'?form.start:undefined} onChange={e=>update({[id]:e.target.value})}/>
    </label>;
  };
  return <section className="tm-screen">
    <header className="tm-page-header tm-writing-header">
      <Link to="/trips" aria-label={t('Về Chuyến đi')}><ArrowLeft size={20}/></Link><h1>{t('Cuối tuần đi đâu?')}</h1>
    </header>
    <div className="tm-screen-body tm-weekend">
      <form onSubmit={e=>{e.preventDefault();submit(true);requestAnimationFrame(()=>document.getElementById('weekend-results')?.focus())}}>
        <h2>{t('Bạn muốn đi thế nào?')}</h2>
        <label>{t('Mốc xuất phát')}<select name="origin" value={form.from} onChange={e=>update({from:e.target.value,fare:''})}>
          {catalog.items.filter(item=>item.coordinates).map(item=><option key={item.id} value={item.id}>{item.destination} · {item.name}</option>)}
        </select></label>
        <div>{field('start','Ngày đi')}{field('end','Ngày về')}</div>
        <div>{field('people','Số người')}
          <label>{t('Tính ngân sách')}<select name="basis" value={form.perPerson?'each':'total'} onChange={e=>update({perPerson:e.target.value==='each'})}>
            <option value="each">{t('Mỗi người')}</option><option value="total">{t('Cả nhóm')}</option>
          </select></label>
        </div>
        {field('budget','Ngân sách (VND)')}
        <div>
          <label>{t('Sở thích')}<select name="taste" value={form.taste} onChange={e=>update({taste:e.target.value})}>
            <option value="">{t('Tất cả')}</option>
            {[...new Set(catalog.items.map(p=>p.category))].map(value=><option key={value} value={value}>{t(value)}</option>)}
          </select></label>
          <label>{t('Phương tiện')}<select name="mode" value={form.mode} required onChange={e=>update({mode:e.target.value, fare:''})}>
            <option value="">{t('Chọn')}</option>
            {['Xe khách','Xe máy','Ô tô','Đi bộ','Khác'].map(text=><option key={text} value={text}>{t(text)}</option>)}
          </select></label>
        </div>
        {field('radius','Bán kính tối đa (km)',t('Không giới hạn'))}
        <details>
          <summary>{t('Ước tính chi phí khác (VND)')}</summary>
          <small>{t('Để trống nếu chưa biết. Nhập 0 nếu miễn phí.')}</small>
          {field('fare','Đi lại khứ hồi cả nhóm')}
          {field('room','Phòng mỗi đêm cả nhóm')}
          {field('meals','Ăn uống mỗi ngày mỗi người')}
        </details>
        <label className="tm-week-history"><input type="checkbox" checked={history} onChange={e=>include(e.target.checked)}/>{t('Ưu tiên nơi tôi từng ghé và cho hiển thị trên bản đồ riêng')}</label>
        <button className="tm-button tm-primary" disabled={!active || !catalog.items.length}>{t('Tìm phương án')}</button>
      </form>
      <section id="weekend-results" tabIndex={-1}>
        <Message loading={catalog.loading} error={catalog.error} retry={catalog.refresh}/>
        {offline?<p>{t('Mất kết nối')}</p>:active && !catalog.error && catalog.items.length>0 && (tried?
          <Suggestions query={form} places={catalog.items} history={history} relax={patch=>set({...form,...patch})}/>:
          <div className="tm-week-intro">
            <h2>{t('Một điểm khởi đầu cho chuyến đi')}</h2>
            <p>{t('Chọn mốc gần bạn. Khoảng cách tính theo đường thẳng, chưa bao gồm tuyến đường hay thời gian di chuyển.')}</p>
            {catalog.items.find(place=>place.id===form.from)?.photo && <img src={catalog.items.find(place=>place.id===form.from)?.photo} alt=""/>}
            <small>{t('Ảnh mốc xuất phát')} · {catalog.items.find(place=>place.id===form.from)?.name}</small>
          </div>)}
        {catalog.cursor && <><small>{t('Chỉ xét các điểm đã tải.')}</small><More cursor={catalog.cursor} pending={catalog.more.pending} onMore={()=>void catalog.more.run(undefined)}/></>}
      </section>
    </div>
  </section>;
}

function Suggestions({query,places,history,relax}:{query:WeekendInput;places:Destination[];history:boolean;relax:(patch:Partial<WeekendInput>)=>void}){
  const t=useTranslate();
  const language=useLanguage(s=>s.language);
  const saved=usePaged<{id:string;available:boolean}>('/v1/saved?kind=place');
  const profile=useResource<{hidden:string[]}>(history?'/v1/footprints':null);
  const enabled=history && !!profile.data && !profile.error && !profile.data.hidden.includes('visited');
  const visits=usePaged<{placeId:string|null;hidden:boolean}>(enabled?'/v1/footprints/visits':null);
  const known=new Set(saved.error?[]:saved.items.filter(entry=>entry.available).map(row=>row.id));
  const prior=new Set(enabled && !visits.error?visits.items.flatMap(item=>item.hidden || !item.placeId?[]:[item.placeId]):[]);
  const result=compareWeekend(query,places,known,prior,language);
  if(!result)return <p role="alert">{t('Kiểm tra ngày, số người từ 1 đến 99, bán kính và số tiền nguyên đến 1 tỷ đồng.')}</p>;
  return <>
    <h2>{result.days} {t('ngày')} · {result.days-1} {t('đêm')} · {query.people} {t('người')}</h2>
    <p>{result.origin.destination} · {t(query.mode)} · {t('Tối đa cả nhóm')} {vnd(result.limit)}</p>
    <small>{t('Khoảng cách đường thẳng từ')} {result.origin.name}. {t('Chưa kiểm tra tuyến, giờ đi hoặc tính khả thi của phương tiện.')}</small>
    <Message error={saved.error??saved.more.error} retry={saved.refresh}/>
    {history && !enabled && !profile.loading && <small>{t('Chưa dùng lịch sử do đang ẩn hoặc chưa truy cập được.')}</small>}
    {enabled && <Message error={visits.error??visits.more.error} retry={visits.refresh}/>}
    {!!(saved.cursor || visits.cursor) && <small>{t('Chỉ xét các điểm đã tải.')}</small>}
    <More cursor={saved.cursor} pending={saved.more.pending} onMore={()=>void saved.more.run(undefined)}/>
    {enabled && <More cursor={visits.cursor} pending={visits.more.pending} onMore={()=>void visits.more.run(undefined)}/>}
    {!result.choices.length && <p role="status">{t('Chưa có phương án phù hợp.')}</p>}
    {!!result.expensive && <p>{t('Vượt mức ngay từ phần đã tính')} · {result.expensive}</p>}
    {!!result.noLocation && <small>{t('Thiếu tọa độ')} · {result.noLocation}</small>}
    <div className="tm-actions">
      {!!result.outside && <button className="tm-inline-action" onClick={()=>relax({radius:''})}>{t('Bỏ giới hạn khoảng cách')} ({result.outside})</button>}
      {query.taste && <button className="tm-inline-action" onClick={()=>relax({taste:''})}>{t('Bỏ lọc sở thích')}</button>}
    </div>
    {result.choices.map(choice=><Candidate key={choice.place.id} choice={choice}/>)}
  </>;
}

function Candidate({choice}:{choice:WeekendResult}){
  const t=useTranslate();
  const language=useLanguage(s=>s.language);
  const {place,query,distance}=choice;
  const navigate=useNavigate();
  const {key}=useLocation();
  function draft(){
    const state=useWorkspace.getState(),ref=operationKey();
    state.update('weekendQuery',{key,query});
    const selections=state.weekends;
    if(selections.size>=10)selections.delete(selections.keys().next().value!);
    const {days,limit,min,max,missing}=choice;
    selections.set(ref,{place,query,days,limit,min,max,missing});
    navigate('/trips/new',{state:{weekend:ref}});
  }
  return <article className="tm-week-choice">
    <img src={place.photo} loading="lazy" alt=""/>
    <div>
      <strong><MapPin size={16}/>{place.name}</strong>
      <p>{[place.destination,place.id===query.from?t('Ngay mốc xuất phát'):distance.toLocaleString(language,{maximumFractionDigits:1})+' km',t(place.category),
        choice.saved && t('Đã lưu'),choice.visited && t('Đã ghé')].filter(Boolean).join(' · ')}</p>
      {place.admission && <p>{place.admission}</p>}
      {(place.coordinatesSource || (place.visitorSource && place.checkedAt)) && <details>
        <summary>{language==='en'?'Sources':'Nguồn dữ liệu'}</summary>
        {place.visitorSource && place.checkedAt && <a href={place.visitorSource} target="_blank" rel="noreferrer">{t('Nguồn giá vé')} · {place.checkedAt.split('-').reverse().join('/')}</a>}
        {place.coordinatesSource && <a href={place.coordinatesSource} target="_blank" rel="noreferrer">{t('Nguồn tọa độ')}</a>}
      </details>}
      <WeekendCost draft={choice}/>
      <button className="tm-inline-action" onClick={draft}>{t('Chuyển thành nháp')}</button>
    </div>
  </article>;
}

export function WeekendCost({draft}:{draft:WeekendDraft}){
  const t=useTranslate();
  return <div className="tm-week-cost">
    <b>{draft.max?t('Đã tính cho nhóm')+' · '+range(draft.min,draft.max):t('Chưa đủ dữ liệu tính chi phí')}</b>
    {(draft.query.fare || draft.query.room && draft.days>1 || draft.query.meals) && <small>{t('Gồm ước tính bạn nhập. Kiểm tra lại cho từng điểm.')}</small>}
    <small>{t('Chưa tính')} · {draft.missing.map(k=>t(k)).join(', ')}</small>
    {!!draft.max && <small>{t(draft.max>draft.limit?'Có phương án vé vượt ngân sách.':'Chưa thể kết luận đủ ngân sách.')}</small>}
  </div>;
}
