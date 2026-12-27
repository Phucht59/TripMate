import {useRef, type CSSProperties} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight, CalendarPlus, ChevronRight, Image, MapPin, Search} from 'lucide-react';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {useLanguage, useTranslate} from '@/lib/language';

const inks=[
  ['#154d54','#e38c53','#8ecec7','#ffe5a8'],
  ['#373459','#c4685a','#f4b57b','#ffedaf'],
  ['#175250','#d95e43','#b7d298','#fdf2bd'],
  ['#2a4265','#ef7951','#84bfd5','#ffe59e'],
];

function stampData(place:CatalogPlace){
  const seed=Array.from(place.id).reduce((n,ch)=>(n*31+ch.charCodeAt(0))%100003,0);
  const [ink,hill,sky,sun]=inks[seed%inks.length];
  return {seed,town:place.category==='Văn hóa',colors:{'--stamp-ink':ink,'--stamp-sky':sky,'--stamp-sun':sun,'--stamp-hill':hill} as CSSProperties};
}

// A printed miniature, derived only from the public catalogue. It is a
// shortcut to information about the place, never proof of a member's visit.
function DestinationStamp({seed,town}:{seed:number;town:boolean}) {
  const x=8+seed%21;
  return <svg className="tm-destination-stamp" aria-hidden="true" viewBox="0 0 40 45">
    <rect width="40" height="45" fill="var(--stamp-sky)"/>
    <circle cx={x} cy={9+seed%6} r="6.8" fill="var(--stamp-sun)"/>
    <path fill="var(--stamp-hill)" d={`M0 20L${9+seed%9} ${10+seed%5}L34 20L40 12V34H0Z`}/>
    <path fill="var(--stamp-ink)" d="M0 34V21Q5 19 15 25T40 20V45H0Z"/>
    {town ? <g fill="var(--stamp-ink)">
      <path d="M7 29V19L4 17Q11 17 17 12Q23 17 30 17L27 19V28H23V20H19V28H15V20H11V29Z"/>
      <path d="M31 26V19L35 16L40 19V26Z"/>
    </g> : <path fill="var(--stamp-ink)" d={`M0 26V15Q5 14 8 20T20 26M40 30V${13+seed%7}Q34 12 31 19T22 26Z`}/>}
    <path d="M0 31Q12 30 22 31T40 30M5 36H15M21 39H36M8 41H13" stroke="var(--stamp-sky)" fill="none" strokeWidth="1.2"/>
    <path d="M17 33H29L26 35H19ZM23 32H17L23 23ZM24 32H28L24 26Z" fill="var(--stamp-sun)"/>
  </svg>;
}

function RegionMap({location,compact=false}:{location:string;compact?:boolean}){
  const t=useTranslate();
  return <a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(location)}
    aria-label={t('Tìm trên bản đồ')+' · '+location} target="_blank" rel="noreferrer">
    <Search size={15} aria-hidden="true"/>{t(compact?'Bản đồ':'Tìm trên bản đồ')}
  </a>;
}

export function ReaderDestination({place,postId,name,add,region}:{place:CatalogPlace;postId:string;name:string;add?:()=>void;region?:string}){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const {seed,town,colors}=stampData(place);
  const path='/places/'+place.id;
  return <div className="tm-post-stop tm-reader-stamp" style={colors}>
    <Link to={path} state={{fromPostId:postId,viaDetail:true}}>
      <DestinationStamp seed={seed} town={town}/>
      <span>{name}<small>{place.destination} · {t(place.category)}</small></span>
      <ArrowUpRight aria-hidden="true" size={16}/>
    </Link>
    <div>
      <Link to={path+'?chapter=postcard'} state={{fromPostId:postId,viaDetail:true,viaOverview:true}}>
        {en?'Make a postcard':'Tạo bưu thiếp'}<ChevronRight size={15} aria-hidden="true"/>
      </Link>
      {region && <RegionMap location={region}/>}
      {add && <button type="button" onClick={add} aria-label={t('Thêm vào lịch')+' · '+name} aria-haspopup="dialog">
        <CalendarPlus size={16} aria-hidden="true"/>{t('Thêm vào lịch')}
      </button>}
    </div>
  </div>;
}

type Props = {
  place:CatalogPlace;postId:string;name:string;turned:boolean;
  turn:(next:boolean)=>void;add?:(place:CatalogPlace)=>void;region?:string;
};

export function FeedDestination({place,name,postId,turned,turn,add,region}:Props){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const trigger=useRef<HTMLButtonElement>(null);
  const {seed,town,colors}=stampData(place);
  const point=place.coordinates;
  const destination='/places/'+place.id;
  const open=en?'Turn photo over':'Lật ảnh xem địa điểm';
  const back=en?'Back to photo':'Trở lại ảnh';
  const coords=point && point.every(Number.isFinite)
    ? Math.abs(point[0]).toFixed(2)+'°'+(point[0]<0?'S':'N')+'  '+Math.abs(point[1]).toFixed(2)+'°'+(point[1]<0?'W':'E')
    : null;
  return <div className="tm-feed-destination" style={colors} data-turned={turned}
    onKeyDown={e=>{if(turned && e.key==='Escape'){e.stopPropagation();turn(false);trigger.current?.focus({preventScroll:true})}}}>
    {!turned && <Link className="tm-byline-place tm-feed-locale" to={destination} state={{fromPostId:postId}}>
      <MapPin size={17} aria-hidden="true"/><span>{name}</span><ArrowUpRight size={16} aria-hidden="true"/>
    </Link>}
    <button type="button" className="tm-turn-photo" title={turned?back:open}
      ref={trigger} aria-expanded={turned} aria-label={(turned?back:open)+' · '+name}
      onClick={event=>{
        // A pointer click on WebKit need not focus a button. Keep Escape
        // scoped to this photo and the keyboard next to its newly shown links.
        event.currentTarget.focus({preventScroll:true});
        turn(!turned);
      }}>
      {turned?<><Image size={17} aria-hidden="true"/>{t('Ảnh')}</>:<>
        <span className="tm-turn-label">{en?'Flip':'Lật ảnh'}
          <svg viewBox="0 0 21 12" width="21" height="12" aria-hidden="true"><path d="M1 1Q7 11 19 6M15 3L20 6L17 11" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4"/></svg>
        </span>
        <DestinationStamp seed={seed} town={town}/>
      </>}
    </button>
    {turned && <section className="tm-photo-reverse" aria-label={name}>
      <div className="tm-reverse-copy">
        <small>{place.destination} · {t(place.category)}</small>
        <Link to={destination} state={{fromPostId:postId}}>{name} <ArrowUpRight size={18} aria-hidden="true"/></Link>
        {coords && <span>{coords}</span>}
      </div>
      <div className="tm-reverse-links">
        <Link to={destination+'?chapter=postcard'} state={{fromPostId:postId,viaOverview:true}}>
          {en?'Postcard':'Bưu thiếp'}<ChevronRight size={16} aria-hidden="true"/>
        </Link>
        {region && <RegionMap location={region} compact/>}
        {add && <button type="button" onClick={()=>add(place)} aria-haspopup="dialog">
          <CalendarPlus size={18} aria-hidden="true"/>{t('Thêm vào lịch')}
        </button>}
      </div>
    </section>}
  </div>;
}
