import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ChevronRight,Earth,Map as MapIcon,MapPin,Search} from 'lucide-react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {api,TripMateError,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {useSession} from '@/lib/session';
import {rememberPlace} from '@/lib/world';
import type {CatalogPlace} from './PlacePicker';
import './world.css';

type Props={query:string;onPick?:(place:CatalogPlace)=>void;compact?:boolean;
  onCities?:(result:Results & {query:string})=>void;
  onMap?:(place:CatalogPlace)=>void;activePin?:string};
type Results={items:CatalogPlace[];receipt?:string};
export function WorldSearch(props:Props){
  const term=props.query.trim().replace(/\s+/gu,' ');
  if((term.length<2&&!/^ý$/i.test(term))||term.length>100||/^https?:\/\//i.test(term))return null;
  return <Directory key={term} {...props} term={/^ý$/i.test(term)?'Italy':term}/>;
}
function Directory({query:original,term:query,onPick,compact,onCities,onMap,activePin}:Props & {term:string}){
  const en=useLanguage(s=>s.language==='en');
  const signed=useSession(s=>!!(s.verified&&s.user));
  const [ready,start]=useState(false);
  const [venues,set]=useState<Results>();
  const [failure,report]=useState('');
  const [busy,mark]=useState(false);
  const [all,expand]=useState(false);
  const location=useLocation(),navigate=useNavigate();
  const lifetime=useRef<AbortController|undefined>(undefined);
  useEffect(()=>{
    const timer=window.setTimeout(()=>start(true),310);
    return ()=>{clearTimeout(timer);lifetime.current?.abort()};
  },[]);
  const cities=useResource<Results>(ready?'/v1/world/cities?query='+encodeURIComponent(query):null);
  useEffect(()=>{
    if(cities.data)onCities?.({query:original,items:cities.data.items});
  },[cities.data,onCities,original]);
  const rows=[...venues?.items??[],...cities.data?.items??[]];
  const limit=all?rows.length:compact?2:4;
  async function lookup(place?:CatalogPlace,pick=onPick){
    if(busy)return;
    if(!place || !place.id.startsWith('world-g')){
      const controller=new AbortController();
      lifetime.current=controller;mark(true);report('');
      try{
        const options={method:'POST',body:{query},signal:controller.signal};
        if(!place){
          const found=await api<Results>('/v1/world/landmarks',options);
          set(found);expand(false);return;
        }
        place=await api<CatalogPlace>('/v1/world/landmarks/'+place.id,
          venues?.receipt?{...options,body:{receipt:venues.receipt}}:options);
      }catch(e){
        if(controller.signal.aborted)return;
        if(venues?.receipt && e instanceof TripMateError && e.status===404){
          set(undefined);
          report(en?'These results expired. Search the map again.':'Kết quả đã hết hạn. Hãy tìm lại trên bản đồ.');
          return;
        }
        report(e instanceof TripMateError && e.status===429?
          (en?'Search is busy. Retry in a few seconds.':'Tìm kiếm đang bận. Thử lại sau vài giây.') :
          (en?'Could not reach map search. Retry or choose a city.':'Chưa kết nối được bản đồ. Thử lại hoặc chọn thành phố.'));
        return;
      }finally{mark(false)}
    }
    if(!place||lifetime.current?.signal.aborted)return;
    rememberPlace(place);
    if(pick)pick(place);else navigate('/places/'+place.id,{state:{fromExplore:true}});
  }
  if(!ready)return null;
  const label=en?'Worldwide':'Toàn thế giới';
  const regions=new Intl.DisplayNames([en?'en':'vi'],{type:'region'});
  return <section className="tm-world" aria-label={label} aria-busy={cities.loading||busy}>
    <header><Earth size={17}/>{label}<div>
      <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>
      {' · '}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div></header>
    {cities.loading&&!venues && <p role="status">{en?'Finding cities…':'Đang tìm thành phố…'}</p>}
    {cities.error && <button type="button" onClick={cities.refresh}>{en?'Retry city search':'Tìm lại thành phố'}</button>}
    {rows.slice(0,limit).map(item=>{
      const city=item.id.startsWith('world-g');
      const country=item.countryCode&&/^[A-Z]{2}$/.test(item.countryCode)?regions.of(item.countryCode):item.country;
      const hit=<button key={item.id} type="button" className="tm-world-hit" disabled={busy} onClick={()=>void lookup(item)}>
        <i aria-hidden="true">{city?item.countryCode:<MapPin size={18}/>}</i>
        <span>{item.name}<small>{[item.name!==item.destination?item.destination:'',country].filter(Boolean).join(' · ')}</small></span>
        <ChevronRight size={15}/>
      </button>;
      return onMap?<div key={item.id} className="tm-world-row">
        {hit}
        <button type="button" className="tm-world-map" disabled={busy} aria-pressed={activePin===item.id}
          aria-label={(en?'Show on map':'Xem bản đồ')+' · '+item.name} onClick={()=>void lookup(item,onMap)}>
          <MapIcon size={19} aria-hidden/>
        </button>
      </div>:hit;
    })}
    {rows.length>limit && <button type="button" className="tm-world-more" onClick={()=>expand(true)}>{en?'More results':'Xem thêm kết quả'} (+{rows.length-limit})</button>}
    {!busy&&!failure&&venues?.items.length===0 && <p role="status">{en?'No landmark found. Try a street or city as well.':'Chưa tìm thấy điểm này. Hãy thêm tên đường hoặc thành phố.'}</p>}
    {failure && <p role="alert">{failure}</p>}
    {(failure||!venues) && (signed?<button type="button" className="tm-world-search" disabled={busy} onClick={()=>void lookup()}>
        <Search size={16}/>{busy?(en?'Searching…':'Đang tìm…'):compact?(en?'Search the map':'Tìm trên bản đồ'):
          en?'Find “'+query+'” on the map':'Tìm “'+query+'” trên bản đồ'}
      </button>:<Link className="tm-world-search" to="/auth" state={{returnTo:location.pathname+location.search}}>
        {en?'Sign in to search streets and landmarks':'Đăng nhập để tìm đường phố và điểm cụ thể'}<ArrowUpRight size={16}/>
      </Link>)}
    {signed && !venues && <small>{en?'Only a map search sends this query to Photon.':'Chỉ gửi từ khóa tới Photon khi bạn bấm tìm.'}</small>}
  </section>;
}
