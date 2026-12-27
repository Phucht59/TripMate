import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {LockKeyhole,MapPin,Settings2} from 'lucide-react';
import type {z} from 'zod';
import {pinGroup,type mapSettings,type footprintVisit,type mapChange} from '@tripmate/api-contract/journey';
import {api,operationKey,usePaged,useMutation,useResource,TripMateError} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useDisconnected,usePageHidden} from '@/lib/pageVisibility';
import {ConfirmRemoval,Message,More,Modal} from '@/components/tripmate/Controls';
import {TravelMap} from './TravelMap';

type Settings=z.infer<typeof mapSettings>;
type Group=z.infer<typeof pinGroup>;
type Visit=z.infer<typeof footprintVisit>;
type Write=z.infer<typeof mapChange>;
type Intent<T>=T extends Write ? Omit<T,'operationId'> : never;
const labels:Record<Group,string>={visited:'Đã ghé',want:'Muốn đến',upcoming:'Sắp đến',return:'Muốn quay lại',favorite:'Yêu thích'};
const endpoint='/v1/footprints';
const date=(day:string)=>day.split('-').reverse().join('/');
export function Footprints(){
  const t=useTranslate();
  const hidden=usePageHidden();
  const offline=useDisconnected();
  if(hidden)return null;
  if(offline)return <p role="status">{t('Mất kết nối')}</p>;
  return <MapContent/>;
}

function MapContent(){
  const t=useTranslate();
  const [group,choose]=useState<Group>('visited');
  const [selected,pick]=useState('');
  const [control,settings]=useState(false);
  const [edit,setEdit]=useState<Visit>();
  const [remove,setRemove]=useState<Visit>();
  const [message,say]=useState('');
  const [showHidden,show]=useState(false);
  const me=useResource<Settings>(endpoint,undefined,true);
  const map=me.data;
  const active=!me.error && group==='visited' && !!map && !map.hidden.includes('visited');
  const visits=usePaged<Visit>(active?endpoint+'/visits':null,'loaded-pages');
  const attempts=useRef(new Map<string,string>());
  const refresh=visits.refresh;
  useEffect(()=>{
    if(!active)return;
    const timer=window.setInterval(refresh,60000);
    return ()=>window.clearInterval(timer);
  },[refresh,active]);
  const write=useMutation(async(intent:Intent<Write>)=>{
    const key=JSON.stringify(intent);
    const operationId=attempts.current.get(key)??operationKey();
    attempts.current.set(key,operationId);
    await api(endpoint,{method:'POST',body:{...intent,operationId}});
    attempts.current.clear();
    return true;
  },map);
  async function apply(intent:Intent<Write>){
    say('');
    if(await write.run(intent)){
      if(intent.action==='edit')pick(intent.placeId);
      setEdit(undefined);setRemove(undefined);
      say('Đã cập nhật bản đồ riêng.');
      if('id' in intent)refresh();
      else me.refresh();
    }
  }
  const stale=write.error instanceof TripMateError && [404,409,403].includes(write.error.status);
  const retry=()=>{say('');setEdit(undefined);setRemove(undefined);settings(false);me.refresh();refresh();};
  const error=stale?<p role="alert">{t('Dữ liệu hoặc quyền đã thay đổi.')} <button className="tm-text-button" onClick={retry}>{t('Tải lại')}</button></p>:<Message error={write.error}/>;
  if(stale || !map || me.error)return <><Message error={me.error} loading={me.loading} retry={me.refresh}/>{error}</>;
  const groups=pinGroup.options.filter(id=>!map.hidden.includes(id));
  const visible=groups.includes(group);
  const rows=visits.items.filter(row=>!row.hidden).sort((a,b)=>b.day.localeCompare(a.day));
  const list=group==='visited'?rows.map(v=>v.placeId):map.lists[group];
  const places=visible?map.places.filter(row=>list.includes(row.id)).sort((a,b)=>list.indexOf(a.id)-list.indexOf(b.id)):[];
  const pins=places.filter(p=>p.coordinates);
  const current=pins.find(p=>p.id===selected)??pins[0];
  // A visit abroad is self-declared. Never guess residence from locale, IP or a destination.
  const first=visits.cursor?undefined:rows.at(-1);
  const international=visits.cursor?undefined:rows.filter(row=>row.abroad).at(-1);
  const years=new Map<string,Set<string>>();
  for(const visit of rows){
    const year=visit.day.slice(0,4);
    if(!years.has(year))years.set(year,new Set());
    years.get(year)!.add(visit.tripKey);
  }
  const visit=!visits.error && edit && visits.items.find(row=>row.id===edit.id && row.version===edit.version);
  const removing=!visits.error && remove && visits.items.find(row=>row.id===remove.id && row.version===remove.version);
  const pending=write.pending || me.refreshing || visits.refreshing;
  const status=<>{message && <p role="status">{t(message)}</p>}{error}</>;
  const buttons=(row:Visit)=><div className="tm-actions">
    <button className="tm-text-button" disabled={pending} onClick={()=>{say('');setEdit(row)}}>{t(row.placeId?'Sửa dấu ghé':'Gắn địa điểm')}</button>
    <button className="tm-text-button" disabled={pending} onClick={()=>void apply({action:'hide',expected:row.version,id:row.id,hidden:!row.hidden})}>{t(row.hidden?'Hiện lại':'Ẩn')}</button>
    <button className="tm-text-button tm-danger-action" disabled={pending} onClick={()=>{say('');setRemove(row)}}>{t('Xóa dấu ghé')}</button>
  </div>;
  return <section className="tm-atlas-profile tm-stack">
    <header className="tm-actions tm-page-with-actions">
      <span><LockKeyhole size={15}/> {t('Chỉ mình tôi')}</span>
      <button className="tm-text-button" onClick={()=>{say('');settings(true)}}><Settings2 size={16}/> {t('Nhóm hiển thị')}</button>
    </header>
    <div className="tm-actions tm-atlas-lists">
      {groups.map(id=><button className="tm-chip" key={id} aria-pressed={group===id} onClick={()=>{choose(id);pick('');show(false);say('')}}>{t(labels[id])}</button>)}
    </div>
    {!control && !visit && !removing && status}
    {!visible && <p>{t('Nhóm đã ẩn. Chọn nhóm khác hoặc đổi nhóm hiển thị.')}</p>}
    {active && <Message loading={visits.loading} error={visits.error??visits.more.error} retry={refresh}/>}
    {visible && (group!=='visited' || (visits.data && !visits.error && !visits.more.error)) && <>
      <div className="tm-atlas-stats">
        <span><b>{places.length}</b> {t('địa điểm')}</span>
        <span><b>{new Set(places.map(p=>p.province)).size}</b> {t('tỉnh/thành')}</span>
        <span><b>{new Set(places.map(p=>p.country)).size}</b> {t('quốc gia')}</span>
      </div>
      {active && visits.cursor && <small>{t('Thống kê chỉ tính những lần ghé đã tải.')}</small>}
      {active && <More cursor={visits.cursor} pending={visits.more.pending} onMore={()=>void visits.more.run(undefined)}/>}
      {current && <div className="tm-atlas-pane">
        <TravelMap places={pins} selected={current.id} choose={pick} localOnly/>
        <div className="tm-atlas-places">
          {places.map(p=><div key={p.id}>
            <button type="button" aria-pressed={current.id===p.id} onClick={()=>pick(p.id)}>
              <img alt="" src={p.photo}/><span><strong>{p.name}</strong><small>{p.province}</small></span>
            </button>
            {group!=='visited' && <button className="tm-text-button" disabled={pending} onClick={()=>void apply({action:'list',expected:map.version,list:group,placeId:p.id,enabled:false})}>{t('Bỏ')}</button>}
          </div>)}
        </div>
      </div>}
      {group!=='visited' ? <>
        <small>{t('Bạn tự chọn các điểm trong nhóm này. Lịch chuyến và bộ sưu tập được giữ riêng.')}</small>
        {list.length<map.places.length && <form className="tm-actions tm-form tm-atlas-add" onSubmit={e=>{
          e.preventDefault();
          const id=String(new FormData(e.currentTarget).get('place'));
          pick(id);void apply({action:'list',expected:map.version,list:group,placeId:id,enabled:true});
        }}>
          <label>{t('Địa điểm')}<select name="place" required defaultValue="">
            <option disabled value="">{t('Chọn địa điểm')}</option>
            {map.places.filter(p=>!list.includes(p.id)).map(p=><option value={p.id} key={p.id}>{p.name} · {p.destination}</option>)}
          </select></label>
          <button className="tm-button tm-primary" disabled={pending}>{t('Thêm vào bản đồ')}</button>
        </form>}
      </> : <>
        {years.size>0 && <p className="tm-muted">{[...years].sort(([a],[b])=>b.localeCompare(a)).map(([year,trips])=>year+' · '+trips.size+' '+t('chuyến đi')).join('   /   ')}</p>}
        {first && <div className="tm-atlas-first">
          <span>{t('Chuyến đầu tiên có dấu ghé')} · {date(first.day)}</span>
          {international && <span>{t('Lần đầu đi nước ngoài đã xác nhận')} · {date(international.day)}</span>}
          <small>{t('Chỉ tính các dấu ghé đang hiển thị.')}</small>
        </div>}
        {!rows.length && !visits.cursor && <p>{t('Chưa có dấu ghé hiển thị. Đánh dấu Đã ghé trong Hôm nay để bắt đầu.')}</p>}
        {visits.items.some(v=>v.hidden) && <button type="button" className="tm-text-button" aria-expanded={showHidden} onClick={()=>show(!showHidden)}>{t(showHidden?'Đóng danh sách đã ẩn':'Xem dấu ghé đã ẩn')}</button>}
        {visits.items.filter(row=>row.hidden?showHidden:!row.placeId || row.placeId===current?.id).map(row=>{
          const place=map.places.find(p=>p.id===row.placeId);
          return <article key={row.id} className="tm-atlas-entry">
            <div>
              <strong>{row.hidden?t('Đã ẩn')+' · ':''}{date(row.day)}</strong>
              {place?<Link className="tm-inline-action" to={'/places/'+place.id}><MapPin size={15}/>{place.name}</Link>:<small>{t('Chưa gắn địa điểm chuẩn')}</small>}
            </div>
            {buttons(row)}
          </article>;
        })}
        <Link className="tm-inline-action" to="/community?create=post&pick=place" state={{fromPlaceComposer:true}}>{t('Viết bài check-in')}</Link>
        <small>{t('Chọn một địa điểm và bật “Tôi đã ghé” trong bài viết để chia sẻ. Bản đồ riêng vẫn chỉ mình bạn xem.')}</small>
        <small>{t('Chỉnh sửa ở đây chỉ đổi bản đồ hồ sơ. Album, lịch và tổng kết vẫn giữ nguyên.')}</small>
      </>}
    </>}
    {control && <Modal title={t('Nhóm hiển thị')} close={()=>settings(false)}>
      <p>{t('Chỉ bạn xem được bản đồ. Ẩn nhóm sẽ giữ lại các điểm của bạn.')}</p>
      {status}
      <div className="tm-atlas-options">{pinGroup.options.map(id=><label key={id} className="tm-check-row">
        <input type="checkbox" disabled={pending} checked={!map.hidden.includes(id)} onChange={e=>void apply({action:'visibility',expected:map.version,list:id,hidden:!e.target.checked})}/>{t(labels[id])}
      </label>)}</div>
    </Modal>}
    {visit && <Modal title={t('Sửa dấu ghé')} close={()=>setEdit(undefined)}>
      <form className="tm-form" onSubmit={e=>{
        e.preventDefault();const fields=new FormData(e.currentTarget);
        void apply({action:'edit',expected:visit.version,id:visit.id,placeId:String(fields.get('place')),day:String(fields.get('day')),abroad:fields.has('abroad')});
      }}>
        <label>{t('Ngày ghé')}<input name="day" type="date" required min="1900-01-01" defaultValue={visit.day}/></label>
        <label>{t('Địa điểm')}<select required name="place" defaultValue={visit.placeId??''}>
          <option disabled value="">{t('Chọn địa điểm')}</option>
          {map.places.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <small>{t('Chỉnh sửa ở đây chỉ đổi bản đồ hồ sơ. Album, lịch và tổng kết vẫn giữ nguyên.')}</small>
        <label className="tm-check-row"><input type="checkbox" name="abroad" defaultChecked={!!visit.abroad}/>{t('Tôi xác nhận đây là lần ghé ở nước ngoài.')}</label>
        {status}<button className="tm-button tm-primary" disabled={pending}>{t('Lưu dấu ghé')}</button>
      </form>
    </Modal>}
    {removing && <ConfirmRemoval title={t('Xóa dấu ghé trên bản đồ?')} label={t('Xóa dấu ghé')} pending={write.pending} cancel={()=>setRemove(undefined)} error={write.error}
      confirm={()=>void apply({action:'remove',expected:removing.version,id:removing.id})}>
      {t('Dấu ghé này sẽ biến mất khỏi bản đồ hồ sơ. Album, lịch và tổng kết vẫn giữ nguyên.')}
    </ConfirmRemoval>}
  </section>;
}
