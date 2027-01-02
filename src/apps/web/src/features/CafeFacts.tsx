import {useEffect,useRef,useState} from 'react';
import {Footprints} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {onlineMaps} from '@/lib/mapServices';
import {distance,loadRoad,travelTime,type Road} from './driving';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';

type Listing={from:string;to:string;low:number;high:number;url:string;menu?:string;warning?:boolean};
const dalat='https://dalat.vn/vi/';
const listings:Record<string,Listing>={
  'vn-thuy-ta':{from:'10:00',to:'23:00',low:100,high:200,url:dalat+'nhahangthuyta',warning:true},
  'vn-thanh-thuy':{from:'06:00',to:'23:59',low:40,high:300,url:dalat+'nhahangthanhthuy',
    menu:'https://thanhthuybluewaterrestaurant.myharavan.com/collections/ca-phe-cacao'},
  'vn-ca-phe-tung':{from:'07:00',to:'22:00',low:15,high:60,url:dalat+'caphetungdl'},
  'vn-100-roofs-cafe':{from:'08:00',to:'24:00',low:100,high:150,url:'https://dalatdiary.com/vn/100-roofs-cafe-da-lat/'},
};
// Match the check date printed with the source, in the venue's time zone.
// Keep expired sources available for review, without deriving price or hours.
const checkedAt=Date.parse('2026-12-30T00:00:00+07:00');
const expiresAt=Date.parse('2027-03-30T00:00:00+07:00');
export function cafeListing(id:string,now=Date.now()){
  return now>=checkedAt && Object.hasOwn(listings,id)?listings[id]:undefined;
}
export function cafeCurrent(now=Date.now()){return now>=checkedAt && now<expiresAt}

// A regular listing is advisory, never a constraint for a dated plan. Only
// compare times in the venue's timezone, and never inherit hours across IDs.
export function ListedVisit({id,time,minutes,date,zone}:{id?:string|null;time?:string|null;minutes:number;date?:string|null;zone:string}){
  const en=useLanguage(s=>s.language==='en');
  const listing=id && cafeListing(id);
  if(!listing)return null;
  const applies=cafeCurrent() && zone==='Asia/Ho_Chi_Minh' && (!date || cafeCurrent(Date.parse(date+'T12:00:00+07:00')));
  const at=(clock:string)=>Number(clock.slice(0,2))*60+Number(clock.slice(3,5));
  const outside=applies && time && (at(time)<at(listing.from)||at(time)+minutes>at(listing.to));
  return <small className="tm-visit-advice" role="status">
    {applies?<><strong>{listing.from}–{listing.to}</strong> · {outside?(en?'Outside regular hours':'Ngoài giờ niêm yết'):(en?'Regular hours':'Giờ tham khảo')}</>
      :(en?'Confirm opening times for this visit':'Cần kiểm tra lại giờ cho ngày ghé')}
    {' · '}<a href={listing.url} target="_blank" rel="noopener noreferrer">{new URL(listing.url).hostname} ↗</a>
    <span>{en?'Checked 30 Dec 2026. Holiday hours may vary.':'Đối chiếu 30/12/2026. Ngày lễ có thể khác.'}</span>
  </small>;
}

export function CafeFacts({id,arrival='',limit=''}:{id:string;arrival?:string;limit?:string}){
  const en=useLanguage(s=>s.language==='en');
  const row=cafeListing(id);
  if(!row)return null;
  const current=cafeCurrent();
  const inHours=arrival && arrival>=row.from && arrival<row.to;
  const cap=/^\d{1,12}$/.test(limit)?Number(limit):undefined;
  const price=en?'Estimated per person':'Tham khảo mỗi người';
  return <div className="tm-cafe-facts">
    {current?<><strong>{row.from} – {row.to}</strong>
      {arrival && <span>{inHours?(en?'Within listed hours':'Trong giờ niêm yết'):(en?'Outside listed hours':'Ngoài giờ niêm yết')}</span>}
      <span>{price}</span><strong>{row.low}.000 – {row.high}.000&nbsp;₫</strong>
      {cap!==undefined && <span>{cap<row.low*1000?(en?'Above budget':'Vượt mức chi'):cap>=row.high*1000?(en?'Within budget':'Trong mức chi'):(en?'Depends on order':'Tùy món')}</span>}
      {row.menu && <a target="_blank" rel="noopener noreferrer" href={row.menu}>{en?'Butterfly pea milk coffee':'Cà phê sữa hoa đậu biếc'} · 88.000 ₫ ↗</a>}
      {row.warning && <small>{en?'Check service before visiting':'Nên hỏi lại trước khi ghé'}</small>}
    </>:<small>{en?'Check current hours and prices':'Cần cập nhật giờ và giá'}</small>}
    <small><a target="_blank" rel="noopener noreferrer" href={row.url}>{new URL(row.url).hostname} ↗</a> · 30/12/2026{current && (en?' · Holiday hours may vary.':' · Ngày lễ có thể khác.')}</small>
  </div>;
}

// Request a walking route only after an explicit action. Both points are
// public catalogue pins. No device location or profile is used.
export function WalkingLink({from,to}:{from:CatalogPlace;to:CatalogPlace}){
  const en=useLanguage(s=>s.language==='en');
  const [road,setRoad]=useState<Road|'loading'|'failed'>();
  const active=useRef(false);
  useEffect(()=>{active.current=true;return ()=>{active.current=false}},[]);
  if(!onlineMaps || !from.coordinates || !to.coordinates)return null;
  async function walk(){
    setRoad('loading');
    const route=await loadRoad({from:{place:from,day:''},to:{place:to,day:''},mode:'pedestrian'},()=>active.current).catch(()=>undefined);
    if(active.current)setRoad(route??'failed');
  }
  const lang=en?'en':'vi';
  return typeof road==='object'?<small><Footprints size={15} aria-hidden/> {en?'Walking':'Đi bộ'} · {distance(road.meters,lang)} · {travelTime(road.seconds,lang)} · Valhalla</small>:
   <button type="button" className="tm-walk-estimate" title="Valhalla" aria-description={en?'Route calculated by Valhalla':'Tuyến đường do Valhalla tính'} disabled={road==='loading'} onClick={()=>void walk()}>
    <Footprints size={16} aria-hidden/>{road==='loading'?(en?'Routing…':'Đang tìm đường…'):road==='failed'?(en?'No route · Retry':'Chưa có tuyến · Thử lại'):(en?'Estimate walking time':'Tính thời gian đi bộ')}
   </button>;
}
