import {useState} from 'react';
import {MapPin,PinOff} from 'lucide-react';
import './private-moments.css';
import {Link} from 'react-router-dom';
import {entityId} from '@tripmate/api-contract';
import {z} from 'zod';
import {useSession} from '@/lib/session';
import {useLanguage} from '@/lib/language';
import {usePaged,useResource} from '@/lib/api';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {Message,Modal,More} from '@/components/tripmate/Controls';
import type {TripEntry,TripResult} from './journey';

// Only device preferences. Never cache private photos, captions, trip names or coordinates.
// The album is behind the current trip grant. Media is fetched with the current session.
const preference=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('cover'),trip:entityId,day:z.iso.date(),item:entityId,photo:entityId}).strict(),
  z.object({kind:z.literal('story'),trip:entityId,item:entityId,stop:entityId.optional()}).strict(),
]);
type Pref=z.infer<typeof preference>;
export type StoryLink=Extract<Pref,{kind:'story'}>;
function read(uid?:string):Pref[]{
  if(!uid)return [];
  try{
    const value=JSON.parse(localStorage.getItem('tripmate.journal.v1.'+uid)??'[]');
    if(!Array.isArray(value))return [];
    return value.slice(-256).flatMap(raw=>{
      const result=preference.safeParse(raw);
      return result.success?[result.data]:[];
    });
  }catch{return []}
}
export function useAlbumPins(){
  const uid=useSession(s=>s.verified?s.user?.uid:undefined);
  const [saved,set]=useState(()=>({uid,list:read(uid)}));
  const [failed,fail]=useState(false);
  const en=useLanguage(state=>state.language==='en');
  function change(row:Pref,remove=false){
    const session=useSession.getState();
    if(!uid || uid!==session.user?.uid || !session.verified || !preference.safeParse(row).success)return false;
    const list=read(uid).filter(other=>!(row.kind==='story'
      ? other.kind==='story' && other.item===row.item
      : other.kind==='cover' && other.trip===row.trip && other.day===row.day));
    if(!remove)list.push(row);
    const next=list.slice(-256);
    try{localStorage.setItem('tripmate.journal.v1.'+uid,JSON.stringify(next))}
    catch{fail(true);return false}
    set({uid,list:next});fail(false);return true;
  }
  return {list:uid===saved.uid?saved.list:[],change,
    error:failed && <p role="alert">{en?'Could not save on this device.':'Chưa lưu được trên thiết bị này.'}</p>};
}

export function ChooseStoryTrip({id,prior,onSave,close,error}:{
  id:string;prior?:StoryLink;onSave:(row:StoryLink,remove?:boolean)=>boolean;close:()=>void;error:React.ReactNode;
}){
  const en=useLanguage(state=>state.language==='en');
  const trips=usePaged<TripEntry>('/v1/trips');
  const [trip,select]=useState('');
  const [stop,locate]=useState('');
  const active=trips.items.find(row=>row.available && row.role!=='VIEWER' && row.id===trip);
  const detail=useResource<TripResult>(active?'/v1/trips/'+encodeURIComponent(trip):null);
  const plan=detail.data?.trip.id===trip && detail.data.role!=='VIEWER'?detail.data:undefined;
  const stops=plan?.activities.filter(item=>item.placeId || item.coordinates)??[];
  return <Modal sheet title={en?'Pin to your trip':'Ghim vào chuyến'} close={close}>
    <div className="tm-form">
      <small className="tm-muted">{en?'Private on this device. This does not share the story with your group.':'Chỉ mình bạn trên máy này. Nhóm sẽ không thấy tin này trong album.'}</small>
      <label>{en?'Trip':'Chuyến đi'}<select value={trip} onChange={event=>{select(event.currentTarget.value);locate('')}}>
        <option value="">{en?'Choose a trip':'Chọn chuyến'}</option>
        {trips.items.map(row=>row.available && row.role!=='VIEWER' && <option value={row.id} key={row.id}>{row.trip.title}{row.trip.startDate?' · '+row.trip.startDate:''}</option>)}
      </select></label>
      <More cursor={trips.cursor} pending={trips.more.pending} onMore={()=>void trips.more.run(undefined)}/>
      <Message loading={trips.loading} error={trips.error??trips.more.error} retry={trips.refresh}/>
      {active && <Message loading={detail.loading} error={detail.error} retry={detail.refresh}/>}
      {stops.length>0 && <label>{en?'Map pin':'Ghim bản đồ'}<select value={stop} onChange={event=>locate(event.currentTarget.value)}>
        <option value="">{en?'No pin':'Không gắn điểm'}</option>
        {stops.map(row=><option key={row.id} value={row.id}>{row.title}{row.date?' · '+row.date:''}</option>)}
      </select></label>}
      {error}
      <button type="button" className="tm-button tm-primary" disabled={!active || !plan || detail.loading || !!detail.error || (!!stop && !stops.some(item=>item.id===stop))}
        onClick={()=>{if(onSave({kind:'story',trip,item:id,stop:stop||undefined}))close()}}>{en?'Save privately':'Lưu vào album riêng'}</button>
      {prior && <button type="button" className="tm-button" onClick={()=>{if(onSave(prior,true))close()}}>{en?'Remove trip pin':'Gỡ khỏi chuyến'}</button>}
    </div>
  </Modal>;
}

export function PrivateTripStories({rows,remove}:{rows:StoryLink[];remove:(pin:StoryLink)=>boolean}){
  const en=useLanguage(state=>state.language==='en');
  const [current,select]=useState<string>();
  const row=rows.find(pin=>pin.item===current);
  const photo=(item:string)=>'/v1/stories/'+encodeURIComponent(item)+'/photo';
  if(!rows.length)return null;
  return <section className="tm-stack tm-private-moments">
    <h3>{en?'Your moments · On this device':'Khoảnh khắc riêng · Trên máy này'}</h3>
    <div className="tm-pinned-stories">{rows.map((pin,i)=><button type="button" key={pin.item} aria-label={(en?'Open moment ':'Mở khoảnh khắc ')+(i+1)} onClick={()=>select(pin.item)}>
      <PrivatePhoto path={photo(pin.item)} storyPortrait alt="" feedPriority="low"/>
    </button>)}</div>
    {row && <Modal className="tm-print-viewer" title={en?'Your moment':'Khoảnh khắc riêng'} close={()=>select(undefined)}>
      <div className="tm-story-print"><PrivatePhoto path={photo(row.item)} storyPortrait alt={en?'Moment':'Khoảnh khắc'}/></div>
      <div className="tm-actions">
        {row.stop && <Link className="tm-button" to={'/trips/'+row.trip+'/planner?stop='+encodeURIComponent(row.stop)}><MapPin size={17} aria-hidden/>{en?'View stop':'Xem điểm trong lịch'}</Link>}
        <button type="button" className="tm-inline-action" onClick={()=>{if(remove(row))select(undefined)}}><PinOff size={17} aria-hidden/>{en?'Unpin':'Gỡ ghim'}</button>
      </div>
    </Modal>}
  </section>;
}
