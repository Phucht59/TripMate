import {recordReturn,checkReturn} from '@/lib/returnSignals';
import {VisitList} from './VisitedPlaces';
import type {PersonalTrip,TripResult} from './journey';
import {SaveButton} from '@/components/tripmate/SaveButton';
import {RecapPost} from './RecapPost';
import {sharingWarning} from './sharingWarning';
import {RecapDownload} from './RecapDownload';
import {useState,useRef,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {MapPin,Star} from 'lucide-react';
import type {z} from 'zod';
import type {recapAction,recapEdit,recapCard,recapRead,albumPhoto,guidePreview} from '@tripmate/api-contract/journey';
import {useTranslate} from '@/lib/language';
import {useWorkspace} from '@/state/workspace';
import {api,useResource,usePaged,useMutation,operationKey,TripMateError} from '@/lib/api';
import {useDisconnected,usePageVisibility} from '@/lib/pageVisibility';
import {visitedDraft} from '@/lib/guideDraft';
import {Message,More,Modal} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {TravelMap} from './TravelMap';

type Info=z.infer<typeof recapRead>;
type Card=z.infer<typeof recapCard>;
type Edit=z.infer<typeof recapEdit>;
type Action=z.infer<typeof recapAction>['action'];
type Photo=z.infer<typeof albumPhoto>;
const source=(base:string,row:Photo)=>base+'/album/'+row.id+'/'+row.version;
const amount=(range:NonNullable<Card['costRange']>)=>range.min.toLocaleString('vi-VN')+' – '+range.max.toLocaleString('vi-VN')+' ₫';

function Numbers({days,visits,meters}:{days:number|null;visits?:number;meters?:number|null}){
  const t=useTranslate();
  return <div className="tm-recap-numbers">
    <span><b>{days??'—'}</b> {t('ngày trong chuyến')}</span>
    {visits!==undefined && <span><b>{visits}</b> {t('lần ghé đã xác nhận')}</span>}
    {meters!==undefined && <span><b>{meters===null?'—':meters<1000?meters+' m':(meters/1000).toLocaleString('vi-VN',{maximumFractionDigits:2})+' km'}</b> {t('đường thẳng ước tính')}</span>}
  </div>;
}

function Poster({card,base,refresh}:{card:Card;base:string;refresh:()=>void}){
  const t=useTranslate();
  const [story,setStory]=useState(false);
  const [page,turn]=useState(0);
  const [map,toggle]=useState(false);
  const [selected,select]=useState('');
  const pins=card.places.filter(p=>p.coordinates);
  const picture=card.photos[page]??card.photos[0];
  const body=<>
    {card.title && <h3 dir="auto">{card.title}</h3>}
    <strong>{card.author}</strong>
    <Numbers days={card.days} visits={card.visits} meters={card.meters}/>
    {card.moment && <p dir="auto">{card.moment}</p>}
    <div className="tm-recap-names">{card.places.map(p=><span key={p.id}>
      {p.id===card.favorite?<Star size={16} fill="currentColor"/>:<MapPin size={16}/>}{p.name}
    </span>)}</div>
    {card.costRange && <p>{t('Chi chung ước theo khoảng')} · {amount(card.costRange)}</p>}
  </>;
  return <article className="tm-recap-poster">
    {!!card.photos.length && <div className="tm-recap-roll">{card.photos.map(row=><figure key={row.version}>
      <PrivatePhoto path={source(base,row)} alt={t('Ảnh của')+' '+row.author} onDenied={refresh}/>
      <figcaption>{row.author}</figcaption>
    </figure>)}</div>}
    {card.removed && <small role="status">{t('Một số ảnh đã bị gỡ hoặc đổi quyền.')}</small>}
    {body}
    <div className="tm-actions">
      <button type="button" className="tm-text-button" onClick={()=>{turn(0);setStory(true);}}>{t('Xem dạng Story')}</button>
      {pins.length>0 && <button type="button" className="tm-text-button" aria-expanded={map} onClick={()=>toggle(!map)}>{t(map?'Ẩn bản đồ':'Xem bản đồ')}</button>}
    </div>
    {map && pins.length>0 && <TravelMap localOnly places={pins} selected={pins.find(p=>p.id===selected)?.id??pins[0].id} choose={select}/>}
    {story && <Modal title={t('Xem dạng Story')} close={()=>setStory(false)}>
      <div className="tm-recap-story">
        {picture && <figure>
          <PrivatePhoto path={source(base,picture)+'?view=story'} alt={t('Ảnh của')+' '+picture.author} onDenied={refresh}/>
          <figcaption>{picture.author}</figcaption>
        </figure>}
        {body}
        {card.photos.length>1 && <div className="tm-actions">
          <button type="button" className="tm-text-button" disabled={!page} onClick={()=>turn(page-1)}>{t('Trước')}</button>
          <span>{page+1} / {card.photos.length}</span>
          <button type="button" className="tm-text-button" disabled={page>=card.photos.length-1} onClick={()=>turn(page+1)}>{t('Tiếp')}</button>
        </div>}
      </div>
    </Modal>}
  </article>;
}

function Composer({info,base,owner,busy,save}:{info:Info;base:string;owner:boolean;busy:boolean;save:(edit:Edit)=>void}){
  const t=useTranslate();
  const draft=info.draft;
  const notes=useWorkspace(state=>state.recapNotes);
  const [pending]=useState(()=>{
    const row=notes.get(base);
    return row?.version===info.version?row:undefined;
  });
  const [title,rename]=useState(pending?.title??draft?.title??'');
  const [moment,write]=useState(pending?.moment??draft?.moment??'');
  const [places,pick]=useState(()=>(pending?.places??draft?.places.map(p=>p.id)??[]).filter(id=>info.places.some(p=>p.id===id)));
  const [favorite,star]=useState(pending?.favorite??draft?.favorite??'');
  const [links,selectPhotos]=useState(()=>pending?.photos??draft?.photos.map(({id,version})=>({id,version}))??[]);
  const [showVisits,count]=useState(!info.partial && (pending?.showVisits??(!draft || draft.visits!==undefined)));
  const [showDistance,measure]=useState(info.meters!==null && (pending?.showDistance??(draft?.meters!==undefined)));
  const [includeCost,include]=useState(owner && (pending?.includeCost??!!draft?.costRange));
  // The in-tab workspace is cleared on account changes. Keep references only,
  // then resolve each against the newly authorized album and saved draft.
  useEffect(()=>{
    notes.set(base,{version:info.version,title,moment,places,favorite,photos:links,showVisits,showDistance,includeCost});
  },[notes,base,info.version,title,moment,places,favorite,links,showVisits,showDistance,includeCost]);
  const cost=useResource<z.infer<typeof guidePreview>>(includeCost?base+'/share/preview?cost=1':null);
  const album=usePaged<Photo>(base+'/album');
  const available=album.items.filter(row=>row.canRecap);
  const choices=[...available,...(draft?.photos??[]).filter(row=>!available.some(v=>v.version===row.version))];
  const photos=links.flatMap(link=>choices.filter(row=>row.id===link.id && row.version===link.version));
  const unresolved=links.length-photos.length;
  const choose=(rows:Photo[])=>selectPhotos(rows.map(({id,version})=>({id,version})));
  const selected=places.includes(favorite)?favorite:'';
  return <form className="tm-form tm-recap-compose" onSubmit={event=>{
    event.preventDefault();
    if(busy || unresolved || (includeCost && !cost.data?.costRange))return;
    save({title,moment,places,photos:photos.map(({id,version})=>({id,version})),favorite:selected||null,
      showVisits,showDistance,...(includeCost && {confirmCost:cost.data?.costRange})});
  }}>
    <Numbers days={info.days} visits={info.partial?undefined:info.visits} meters={info.meters}/>
    {info.partial && <small>{t('Đang xem 250 lần ghé. Chưa đủ dữ liệu để tổng hợp cả chuyến.')}</small>}
    {!info.visits && <small>{t('Bạn chưa xác nhận lần ghé nào. Lịch dự kiến không được tính.')}</small>}
    {info.meters===null && <small>{t('Chưa đủ tọa độ cho các chặng giữa những lần ghé.')}</small>}
    {!draft && !title && !moment && !places.length && info.places.length>0 &&
      <aside className="tm-recap-seed">
        <strong>{t('Nhớ lại những nơi đã ghé')}</strong>
        <span>{info.places.slice(0,3).map(p=>p.name).join(' · ')}</span>
        <button type="button" className="tm-inline-action" disabled={busy} onClick={()=>{
          const visited=info.places.slice(0,5);
          const cities=Array.from(new Set(visited.map(p=>p.destination).filter(Boolean)));
          const label=cities.join(' · ') || visited[0].name;
          rename(Array.from(label).slice(0,68).join(''));
          pick(visited.map(p=>p.id));
          count(false);measure(false);include(false);
        }}>{t('Bắt đầu từ các điểm này')}</button>
        <small>{t('Bạn tự chọn ảnh và viết cảm nhận. Bản nháp chỉ mình bạn thấy.')}</small>
      </aside>}
    <label>{t('Tiêu đề nhật ký')}<input name="recapTitle" maxLength={72} value={title} disabled={busy} onChange={e=>{
      rename(e.target.value);
    }}/></label>
    <label>{t('Khoảnh khắc muốn kể')}<textarea name="moment" value={moment} maxLength={240} rows={2} onChange={e=>{
      write(e.target.value);
    }} disabled={busy}/></label>
    {sharingWarning(title+' '+moment) && <p role="alert">{t('Có thể có số điện thoại, mã vé hoặc địa chỉ nhà. Hãy kiểm tra trước khi chia sẻ.')}</p>}
    <small>{t('Không nhập mã đặt chỗ, địa chỉ riêng, tên người khác hoặc số tiền nhạy cảm.')}</small>
    <fieldset disabled={busy}>
      <legend>{t('Thông tin đưa vào bản nháp')}</legend>
      {!info.partial && <label className="tm-check-row"><input type="checkbox" checked={showVisits} onChange={e=>count(e.target.checked)}/>{t('Số lần ghé')}</label>}
      {info.meters!==null && <label className="tm-check-row"><input type="checkbox" checked={showDistance} onChange={e=>measure(e.target.checked)}/>{t('Khoảng cách ước tính giữa các lần ghé')}</label>}
      {owner && <label className="tm-check-row"><input name="cost" type="checkbox" checked={includeCost} onChange={e=>include(e.target.checked)}/>{t('Khoảng chi chung bằng đồng Việt Nam')}</label>}
      {includeCost && <>
        <Message loading={cost.loading} error={cost.error} retry={cost.refresh}/>
        {cost.data && <small>{cost.data.costRange ? amount(cost.data.costRange):t('Chưa có khoảng chi phù hợp. Bỏ chọn để tiếp tục.')}</small>}
      </>}
    </fieldset>
    {!!info.places.length && <fieldset disabled={busy}>
      <legend>{t('Hiện tên và ghim đã ghé')}</legend>
      {info.places.map(p=><label key={p.id} className="tm-check-row"><input name="place" value={p.id} type="checkbox" checked={places.includes(p.id)}
        onChange={e=>pick(e.target.checked?[...places,p.id]:places.filter(id=>id!==p.id))}/>{p.name}</label>)}
      {places.length>1 && <ol className="tm-recap-order">{places.map((id,i)=><li key={id}>
        <span>{i+1}. {info.places.find(p=>p.id===id)?.name}</span>
        {i>0 && <button type="button" className="tm-text-button" onClick={()=>{
          const result=[...places];result.splice(i,1);result.splice(i-1,0,id);pick(result);
        }}>{t('Đưa lên')}</button>}
      </li>)}</ol>}
      {places.length>0 && <label>{t('Nơi yêu thích')}<select value={selected} onChange={e=>star(e.target.value)}>
        <option value="">{t('Chưa chọn')}</option>
        {info.places.filter(p=>places.includes(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>}
    </fieldset>}
    <fieldset disabled={busy}>
      <legend>{t('Ảnh và tác giả')} · {photos.length}/8</legend>
      <small>{t('Chỉ hiện ảnh đã cho phép dùng trong tổng kết. Bỏ ảnh để ẩn tên tác giả ảnh.')}</small>
      <Message loading={album.loading} error={album.error??album.more.error} retry={album.refresh}/>
      {unresolved>0 && !album.loading && <div role="status">
        <p>{album.cursor?t('Tải thêm để kiểm tra các ảnh đã chọn.'):t('Có ảnh chưa xác minh được quyền sử dụng.')}</p>
        <button type="button" className="tm-text-button" onClick={()=>choose(photos)}>{t('Bỏ ảnh chưa xác minh')} · {unresolved}</button>
      </div>}
      {!!choices.length && <div className="tm-recap-options">
        {choices.map(row=>{
          const on=photos.some(s=>s.version===row.version);
          const drop=()=>selectPhotos(current=>current.filter(item=>item.version!==row.version));
          return <label className="tm-check-row" key={row.version}>
            <PrivatePhoto path={source(base,row)} alt={row.author} onDenied={()=>{drop();album.refresh();}}/>
            <input type="checkbox" name="photo" checked={on} disabled={!on && (unresolved>0 || photos.length>=8)}
              onChange={()=>on?drop():choose([...photos,row])}/>{row.author}
          </label>;
        })}
      </div>}
      {photos.length>1 && <ol className="tm-recap-order">{photos.map((photo,i)=><li key={photo.version}>
        <span>{i===0?t('Ảnh bìa'):t('Ảnh')+' '+(i+1)} · {photo.author}</span>
        {i>0 && <button type="button" className="tm-text-button" disabled={unresolved>0} onClick={()=>choose([photo,...photos.filter(item=>item.version!==photo.version)])}>{t('Đặt làm bìa')}</button>}
      </li>)}</ol>}
      {album.data && !choices.length && !album.cursor && <small>{t('Chưa có ảnh phù hợp.')}</small>}
      <More cursor={album.cursor} pending={album.more.pending} onMore={()=>void album.more.run(undefined)}/>
    </fieldset>
    <button type="submit" className="tm-button tm-primary" disabled={busy || unresolved>0 || (includeCost && !cost.data?.costRange)}>{t('Lưu nháp riêng')}</button>
  </form>;
}

function Unconfirmed({base,activities}:{base:string;activities:TripResult['activities']}){
  const t=useTranslate();
  const personal=useResource<PersonalTrip>(base+'/private');
  const visited=new Set(personal.data?.visited);
  const skipped=new Set(personal.data?.skipped?.map(item=>item.stopId));
  const rows=activities.filter(row=>!visited.has(row.id) && (row.date || row.dayIndex || skipped.has(row.id)));
  return <section className="tm-recap-next">
    <Message loading={personal.loading} error={personal.error} retry={personal.refresh}/>
    {personal.data && !!rows.length && <>
      <h3>{t('Để dành cho lần sau')}</h3>
      <small>{t('Từng lần hẹn trong lịch được tính riêng, kể cả khi bạn từng ghé nơi đó. Chỉ bạn thấy danh sách này.')}</small>
      {rows.map(row=><div className="tm-actions" key={row.id}>
        <span>{row.title}<small>
          {row.date?row.date.split('-').reverse().join('/'):row.dayIndex?t('Ngày')+' '+row.dayIndex:t('Chưa có ngày')}
          {row.time && ' · '+row.time} · {skipped.has(row.id)?t('Đã chọn bỏ qua'):t('Chưa xác nhận')}</small></span>
        {row.placeId && <SaveButton compact kind="place" id={row.placeId} context={row.title}/>}
      </div>)}
    </>}
  </section>;
}

export function TripRecap({id,owner,activities}:{id:string;owner:boolean;activities:TripResult['activities']}){
  const t=useTranslate();
  const navigate=useNavigate();
  const blocked=useWorkspace(state=>!!state.guideDraft);
  const notes=useWorkspace(state=>state.recapNotes);
  const notice=useRef<HTMLDivElement>(null);
  const [group,show]=useState(false);
  const [timeline,expand]=useState(false);
  const [editing,edit]=useState(false);
  const [hidden,hide]=useState(document.hidden);
  const [status,say]=useState('');
  const lost=useDisconnected();
  usePageVisibility(hide);
  const active=!hidden && !lost;
  const base='/v1/trips/'+id;
  const mine=useResource<Info>(active && !group?base+'/recap':null);
  const stories=usePaged<Card>(active && group?base+'/recaps':null);
  const info=mine.data;
  useEffect(()=>{if(info?.draft)checkReturn('recap',[id]);},[info?.draft,id]);
  const refresh=group?stories.refresh:mine.refresh;
  const compose=!group && (editing || !info?.draft || notes.get(base)?.version===info.version);
  useEffect(()=>{
    if(!active || compose)return;
    const timer=window.setInterval(refresh,60_000);
    return ()=>window.clearInterval(timer);
  },[refresh,compose,active]);
  const attempts=useRef(new Map<string,string>());
  const write=useMutation(async({action,fields}:{action:Action;fields?:Edit})=>{
    if(!info)return;
    const body={action,expected:info.version,...(action!=='withdraw' && {snapshot:info.snapshot}),...(fields && {edit:fields})};
    const payload=JSON.stringify(body);
    const token=attempts.current.get(payload)??operationKey();
    attempts.current.set(payload,token);
    await api(base+'/recap',{method:'POST',body:{...body,operationId:token}});
    attempts.current.clear();
    return action;
  },info);
  useEffect(()=>{
    if(!write.error && !status)return;
    const message=notice.current;
    if(!message)return;
    message.focus({preventScroll:true});
    message.scrollIntoView({block:'center'});
  },[write.error,status]);
  async function run(action:Action,fields?:Edit){
    say('');
    const result=await write.run({action,fields});
    if(result){
      if(result==='save'){notes.delete(base);recordReturn('recap',id);}
      say(result==='save'?'Đã lưu nháp riêng.':result==='withdraw'?'Đã gỡ bản của nhóm.':'Đã chia sẻ với nhóm.');
      edit(false);mine.refresh();
    }
  }
  if(!active)return <p role="status">{t('Mất kết nối')}</p>;
  const denied=write.error instanceof TripMateError && [401,403,404,409].includes(write.error.status);
  const card=info?.draft;
  const visits=info?.places.filter(p=>card?.places.some(s=>s.id===p.id)).map(p=>({title:p.name,placeId:p.id,day:p.day}))??[];
  const toGuide=visits.length>0 && new Set(visits.map(p=>p.day)).size<=14 && !visits.some(p=>visits.filter(row=>p.day===row.day).length>12);
  return <section className="tm-stack tm-recap">
    <div className="tm-actions">
      <button className="tm-text-button" disabled={write.pending} aria-pressed={!group} onClick={()=>{show(false);say('');}}>{t('Nháp riêng')}</button>
      <button className="tm-text-button" disabled={write.pending || (compose && editing)} aria-pressed={group} onClick={()=>{show(true);say('');}}>{t('Bản của nhóm')}</button>
    </div>
    <div ref={notice} hidden={!status && !write.error} tabIndex={-1} className="tm-recap-notice">
    {status && <p role="status">{t(status)}</p>}
    {write.error instanceof TripMateError && write.error.status===409 ? <p role="alert">{t('Quyền ảnh hoặc dữ liệu chuyến đã thay đổi.')}
      <button className="tm-text-button" onClick={()=>{say('');edit(false);refresh();}}>{t('Tải lại bản đã lưu')}</button></p>:<Message error={write.error} retry={denied?refresh:undefined}/>}
    </div>
    {group ? <>
      <Message loading={stories.loading} error={stories.error??stories.more.error} retry={refresh}/>
      {stories.data && !stories.cursor && !stories.items.length && <p>{t('Chưa có bản tổng kết nào được chia sẻ.')}</p>}
      {stories.items.map((story,i)=><Poster key={i} card={story} base={base} refresh={refresh}/>)}
      <More cursor={stories.cursor} pending={stories.more.pending} onMore={()=>void stories.more.run(undefined)}/>
    </> : <>
      <Message loading={mine.loading} error={mine.error} retry={refresh}/>
      {info && !denied && <>
        <details className="tm-private-timeline" open={timeline} onToggle={e=>expand(e.currentTarget.open)}>
          <summary>{t('Dòng thời gian riêng')} · {info.places.length} {t('nơi đã nhận diện')}</summary>
          <small>{t('Theo lần ghé bạn tự xác nhận, kể cả ghé lại. Số ngày tính từ ngày bắt đầu đến ngày kết thúc. Ngày cụ thể chỉ hiển thị ở đây.')}</small>
          {info.timeline?.map((visit,index)=><div key={index}>
            <time dateTime={visit.day}>{visit.day.split('-').reverse().join('/')}</time>
            <span>{info.places.find(item=>item.id===visit.placeId)?.name??t('Chưa có địa điểm')}</span>
          </div>)}
          {info.segments && !!info.segments.missing && <small>{t('Chỉ tính đường thẳng ở chặng đủ ghim')} · {info.segments.known} {t('chặng')} · {info.segments.meters.toLocaleString('vi-VN')} m · {t('Thiếu')} {info.segments.missing} {t('chặng')}</small>}
          {timeline && <VisitList info={info} partial={info.partial}/>}
          {timeline && <Unconfirmed base={base} activities={activities}/>}
        </details>
        {compose ? <>
          {card && <button className="tm-text-button" disabled={write.pending} onClick={()=>{notes.delete(base);edit(false);}}>{t('Trở lại bản đã lưu')}</button>}
          <Composer key={info.version} info={info} owner={owner} busy={write.pending} base={base} save={fields=>void run('save',fields)}/>
        </> : card && <>
          <p className="tm-muted">{t('Xem trước nội dung chia sẻ. Chỉ người có quyền đóng góp trong chuyến được xem.')}</p>
          <Poster card={card} base={base} refresh={refresh}/>
          {info.stale && <p role="alert">{t('Nguồn đã thay đổi. Hãy cập nhật nháp trước khi chia sẻ.')}</p>}
          <div className="tm-actions">
            <button className="tm-button" disabled={write.pending} onClick={()=>{edit(true);say('');}}>{t('Cập nhật nháp')}</button>
            <button className="tm-button tm-primary" disabled={write.pending || info.stale} onClick={()=>void run('share')}>
              {t(info.shared?'Thay bản của nhóm':'Chia sẻ với nhóm')}</button>
            {info.shared && <button className="tm-text-button" disabled={write.pending} onClick={()=>void run('withdraw')}>{t('Gỡ bản của nhóm')}</button>}
          </div>
          {!info.stale && !write.pending && <RecapDownload key={info.version} info={info} base={base} refresh={refresh}/>}
          {!info.stale && !write.pending && <RecapPost key={'post-'+info.version} info={info} base={base}/>}
          {toGuide && <button type="button" className="tm-inline-action" disabled={blocked || info.stale || write.pending} onClick={()=>{
            const store=useWorkspace.getState();
            if(!store.actor || store.guideDraft)return;
            store.setGuide(visitedDraft(visits));
            navigate('/guides/new');
          }}>{t(blocked?'Đã có bản nháp cẩm nang':'Viết cẩm nang từ các điểm đã chọn')}</button>}
        </>}
      </>}
    </>}
  </section>;
}
