import {SavedPlan,useSavedPlan} from './SavedPlan';
import {NeighbourhoodMap} from './nearby/NeighbourhoodMap';
import {neighbourhood,placeArea} from './nearby/neighbourhood';
import catalogImages from './catalog-images.json';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { NoteActions } from './PersonalIdeas';
import {VenueChoices} from './VenueChoices';
import { discoveryLab,discoveryCloud } from './Distribution';
import { useSession } from '@/lib/session';
import { BookmarkPlus, Ellipsis, ArrowRight, BookOpen, Camera, MapPin, CircleHelp, Utensils, Coffee, Footprints, Landmark, Trees, Waves, BedDouble, Users, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import type { guideDetail } from '@tripmate/api-contract/social';
import { type Post, photoCaption, audiences } from './PostCard';
import { useNearTile } from '@/lib/useNearTile';
import { useLanguage,useTranslate } from '@/lib/language';
import { Avatar } from '@/components/tripmate/Avatar';
import { useWorkspace } from '@/state/workspace';
import { matchesSearch,searchText } from '@tripmate/api-contract/search';
import { storyUrl } from './PlaceStory';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export const editionUI=discoveryCloud || discoveryLab && import.meta.env.VITE_TRIPMATE_DISC_UI==='on';
import {cafeCurrent,cafeListing} from './CafeFacts';
import {compareRange} from './venueBudget';

const openingStory=editionUI && import.meta.env.VITE_TRIPMATE_DISC_OPENING==='story';
type Guide = z.infer<typeof guideDetail>;
type Item = {kind:'place'; value:CatalogPlace} | {kind:'post'; value:Post} | {kind:'guide'; value:Guide};
export type Suggestion=Item & {id:string;reason:string;topic?:string;display:string;version:number;cover?:string;catalogPhoto?:string;save:boolean};
type Props = {venueLimit?:number;directory?:{compare:ReactNode;reading:boolean;showReading:(open:boolean)=>void};vicinity?:{clearOrigin:()=>void;compare:ReactNode};suggestions?:Suggestion[];explain?:(entry:Suggestion)=>void;reasons?:Map<string,string>;places:CatalogPlace[]; guides:Guide[]; posts:Post[]; pin?:string; focusPin:(id:string)=>void;
  add?:(place:CatalogPlace)=>void; searching:boolean; query:string; reloadPosts:()=>void};

function arrange({places,guides,posts,searching}:Props) {
  const cards:Item[] = [];
  // Mix only already-authorized results. Keep non-photo posts readable.
  const articles = posts;
  let p=0,g=0,a=0;
  while (p<places.length || g<guides.length || a<articles.length) {
    const count=searching?1:4;
    for(let n=0;n<count && p<places.length;n++)cards.push({kind:'place',value:places[p++]});
    if (a<articles.length) cards.push({kind:'post',value:articles[a++]});
    if (!searching && g<guides.length && p<places.length) cards.push({kind:'place',value:places[p++]});
    if (g<guides.length) cards.push({kind:'guide',value:guides[g++]});
  }
  // An incidental reference in a longer note follows direct matches from every source.
  if(searching && editionUI)cards.sort((a,b)=>Number(a.kind==='place' && !!a.value.match?.mention)-Number(b.kind==='place' && !!b.value.match?.mention));
  return cards;
}

const dimensions:Record<string,number[]>=catalogImages;

function CatalogCover({src,large,priority,thumbnail,failed}:{src:string;large?:boolean;priority?:boolean;thumbnail?:boolean;failed:()=>void}){
  const [width,height,thumb]=dimensions[src]??[];
  const [fallback,recover]=useState(false);
  const responsive=thumb && thumb<width && !fallback;
  return <img src={src} width={width} height={height}
    srcSet={responsive?src.replace('.webp','-thumb.webp')+' '+thumb+'w, '+src+' '+width+'w':undefined}
    sizes={thumbnail?'52px':large?'(max-width: 767px) 94vw, 800px':'(max-width: 767px) 45vw, 330px'}
    alt="" loading={priority?'eager':'lazy'} fetchPriority={large && priority?'high':'auto'}
    onError={()=>responsive?recover(true):failed()}/>;
}

function EditorsSelection({places,focus,suggestions,explain}:{explain?:Props['explain'];suggestions?:Suggestion[];places:CatalogPlace[];focus:(id:string)=>void}){
  const t=useTranslate();
  const [main,...rest]=places;
  const display=(id:string)=>suggestions?.find(s=>s.kind==='place' && s.id===id)?.display;
  const options=(place:CatalogPlace)=>{
    const item=suggestions?.find(s=>s.kind==='place' && s.id===place.id);
    return item && explain && <button className="tm-disc-options" type="button" aria-haspopup="dialog"
      aria-label={t('Vì sao thấy gợi ý này?')+' · '+place.name} onClick={()=>explain(item)}><Ellipsis aria-hidden="true"/></button>;
  };
  const [failed,setFailed]=useState('');
  if(!main.feature)return null;
  return <section className="tm-discovery-lead" aria-label={t('Gợi ý của TripMate')}>
    <div className="tm-discovery-main" data-display={display(main.id)}>
      <Link to={'/places/'+main.id+'?note='+main.feature.noteId} state={{fromExplore:true}}>
        {main.feature.thumbnail && failed!==main.feature.thumbnail && <CatalogCover key={main.feature.thumbnail} src={main.feature.thumbnail.replace('-thumb.webp','.webp')} large priority failed={()=>setFailed(main.feature!.thumbnail!)}/>}
        <div>
          <small>{t(main.feature.topic)}</small>
          <h2>{main.feature.title}</h2>
          <span>{t('Xem')} {main.name} <ArrowRight size={18}/></span>
        </div>
      </Link>
      <div className="tm-moment-actions">
        {options(main)}
        <SaveButton compact grouped kind="place" id={main.id}/>
        {hasCoordinates(main.coordinates) && <button type="button" data-open-map aria-label={t('Xem trên bản đồ')+' · '+main.name} onClick={()=>focus(main.id)}><MapPin size={18}/></button>}
      </div>
    </div>
    <div className="tm-next-reads">
      <h2>{t('Đọc trước khi đi')}</h2>
      {rest.map(place=>place.feature && <div key={place.id} className="tm-disc-reading" data-display={display(place.id)}><Link to={'/places/'+place.id+'?note='+place.feature.noteId} state={{fromExplore:true}}>
        {place.feature.thumbnail && <img src={place.feature.thumbnail} alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
        <div><small>{t(place.feature.topic)}</small><strong>{place.feature.title.replace(place.destination,place.destination.replaceAll(' ','\u00a0'))}</strong></div>
        {!suggestions && <ArrowRight size={18}/>}
      </Link>{options(place)}</div>)}
    </div>
  </section>;
}

// Keep DOM order for tabbing and Back. Read every inner box before writing
// any row span. Writing inside a ResizeObserver callback can resize sibling
// tracks before WebKit has delivered the rest of the batch.
function useGridLayout(order?:string) {
  const grid=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if (!grid.current) return;
    if(order===undefined){
      for(const item of grid.current.querySelectorAll<HTMLElement>(':scope > .tm-moment'))item.style.gridRowEnd='';
      return;
    }
    const boxes=Array.from(grid.current.querySelectorAll<HTMLElement>(':scope > .tm-moment > div'));
    const pending=new Set<HTMLElement>(boxes);
    let frame=0;
    const apply=()=>{
      frame=0;
      const measurements=Array.from(pending,box=>({
        tile:box.parentElement, span:'span '+Math.ceil((box.getBoundingClientRect().height+20)/4),
      }));
      pending.clear();
      for(const {tile,span} of measurements){
        if(tile && tile.style.gridRowEnd!==span)tile.style.gridRowEnd=span;
      }
    };
    apply();
    const observer=new ResizeObserver(entries=>{
      for(const entry of entries)pending.add(entry.target as HTMLElement);
      if(!frame)frame=requestAnimationFrame(apply);
    });
    for(const box of boxes)observer.observe(box);
    return ()=>{
      observer.disconnect();
      if(frame)cancelAnimationFrame(frame);
    };
  },[order]);
  return grid;
}

export function DiscoveryGrid(props:Props) {
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const offer=useSavedPlan(props.places,!props.pin);
  const [compact,setCompact]=useState(()=>matchMedia('(max-width:767px)').matches);
  useLayoutEffect(()=>{
    const query=matchMedia('(max-width:767px)');
    const resize=()=>setCompact(query.matches);
    query.addEventListener('change',resize);
    return ()=>query.removeEventListener('change',resize);
  },[]);
  // Compare only authorized, rendered post covers to known public assets.
  const albumCovers=new Set(props.suggestions?.flatMap(s=>s.kind==='post' && s.catalogPhoto?[s.catalogPhoto]:[]));
  const feature=editionUI || props.searching || props.pin || props.places.length<6?[]:props.places.filter(item=>item.feature && item.photo && !albumCovers.has(item.photo) &&
      !albumCovers.has(item.feature.thumbnail?.replace('-thumb.webp','.webp')??''))
    .sort((a,b)=>props.suggestions?0:a.feature!.order-b.feature!.order).slice(0,compact?2:4);
  if(feature.length<2)feature.length=0;
  const cards:Item[] = props.suggestions ? props.suggestions.filter(s=>s.kind!=='place'||!feature.includes(s.value)):
    arrange({...props,places:props.places.filter(item=>!feature.includes(item))});
  // Claim each cover once in reading order, including shared category illustrations.
  // Appending another page must not remove a guide cover already on screen.
  const covers = new Set([...albumCovers,...feature.map(place=>place.photo)]);
  const nearbyOnly=!!props.query && cards.length>1 && cards.every(card=>card.kind==='place' && card.value.nearby);
  // Only omit repeated city text if the exact query identifies every result.
  // Map controls always retain the place and city in their accessible name.
  const city=props.searching && props.query && searchText(props.query);
  const oneCity=!!city && props.places.length>1 && props.places.every(place=>
    !place.nearby && searchText(place.destination)===city);
  const rows=oneCity && cards.every(card=>card.kind==='place' && !card.value.match);
  // A city directory uses native row sizing. A long name expands the entire
  // row, without a masonry measurement or an offset on the next result.
  const grid=useGridLayout(props.directory || nearbyOnly || rows?undefined:
    cards.map(card=>card.kind+':'+(props.suggestions?(card as Suggestion).id:card.value.id)).join('|'));
  if (!cards.length) return null;
  const single=props.places.length===1 && props.searching;
  const destination=single && cards.length===1 && !props.pin && !props.places[0].match?props.places[0]:undefined;
  const suggestion=destination?.feature;
  const plan=offer && <SavedPlan group={offer} origin="explore"/>;
  if(props.vicinity && props.places[0]?.nearby) return <>
    <NearbyResults key={props.places[0].nearby.anchor} places={props.places} origin={props.places[0].nearby}
      focus={props.focusPin} add={single?props.add:undefined} {...props.vicinity}/>
    {plan}
  </>;
  const mixedCities=!!props.directory && new Set(props.places.filter(p=>!p.match).map(p=>p.destination)).size>1;
  const renderCard=(card:Item,index:number)=>{
      const place=card.kind==='place'?card.value:undefined;
      const thumbnail=place?.feature && place.feature.noteId===place.match?.id?place.feature.thumbnail:undefined;
      const cover=card.kind==='guide'?card.value.cover:place?.match
        ? place.match.photoSrc??thumbnail?.replace('-thumb.webp','.webp') : place?.photo;
      // The recommendation service resolves a note's own credit. A known
      // file without that credit (or its parent photo) is not a fallback.
      const credit=place?.photoCredit;
      const verified=!props.suggestions || !place || (cover && Object.hasOwn(dimensions,cover) &&
        credit?.author?.trim() && credit.license?.trim() && credit.url?.startsWith('https://') &&
        (!place.match || (cover===place.match.photoSrc && cover===place.photo)));
      const unique = verified && cover && !covers.has(cover) ? cover : undefined;
      if (unique) covers.add(unique);
      return <Moment venueLimit={props.venueLimit} suggestion={props.suggestions?card as Suggestion:undefined} explain={props.explain} reason={props.reasons?.get(card.kind+'-'+card.value.id)} key={card.kind+':'+(props.suggestions?(card as Suggestion).id:card.value.id)} card={card} query={props.query} cover={unique} index={index}
        directory={!!props.directory} mixedCities={mixedCities}
        plan={offer?.anchor===card.value.id && card.kind==='place' && !card.value.match?plan:null}
        active={props.pin===card.value.id} add={single ? props.add : undefined} focus={props.focusPin} denied={props.reloadPosts}/>;
  };
  if(props.directory){
    const venues=cards.filter(c=>c.kind==='place' && !c.value.match);
    const groups={main:[] as Item[],above:[] as Item[],unknown:[] as Item[]};
    const limit=props.venueLimit;
    const priced=limit!==undefined && venues.every(c=>c.kind==='place' && c.value.category==='Cà phê');
    const current=cafeCurrent();
    for(const card of venues){
      const fit=priced?compareRange(current?cafeListing(card.value.id):undefined,limit):'within';
      groups[fit==='above'||fit==='unknown'?fit:'main'].push(card);
    }
    const reading=cards.filter(c=>c.kind!=='place' || c.value.match);
    return <div className="tm-category-results">
      <section>
        {props.directory.compare}
        {groups.main.length>0 && <div className="tm-category-venues">{groups.main.map(renderCard)}</div>}
        {(['unknown','above'] as const).map(group=>{
          const list=groups[group];
          if(!list.length)return null;
          const copy=group==='unknown'?(en?'with unknown prices':'chưa rõ giá'):(en?'above budget':'vượt mức');
          return <details key={group+props.query} className="tm-price-alternatives">
            <summary>{en?'Show':'Xem'} {list.length} {en?(list.length===1?'café':'cafés'):'quán'} {copy}</summary>
            <div className="tm-category-venues">{list.map(renderCard)}</div>
          </details>;
        })}
      </section>
      {reading.length>0 && <aside>
        <details className="tm-related-reading" key={props.query} open={props.directory.reading}
          onToggle={event=>props.directory?.showReading(event.currentTarget.open)}>
          <summary>
            <BookOpen aria-hidden="true" size={18}/>
            <span>{t('Đọc trước khi đi')} <small>{reading.length}</small></span>
            <ArrowRight aria-hidden="true" size={17}/>
          </summary>
          {reading.map((card,i)=>renderCard(card,venues.length+i))}
        </details>
      </aside>}
    </div>;
  }
  return <>{!!feature.length && <EditorsSelection explain={props.explain} suggestions={props.suggestions} places={feature} focus={props.focusPin}/>}
    {offer && feature[0]?.id===offer.anchor && plan}
    <div ref={grid} className="tm-moments" data-one-city={oneCity || undefined} data-city-rows={rows || undefined} data-nearby-only={nearbyOnly || undefined} data-edition={editionUI} data-lookup={props.searching && !props.suggestions || undefined} data-opening={openingStory && !!props.suggestions} data-single={single} data-suggestion={!!suggestion} data-count={Math.min(4,cards.length)}>
    {cards.map(renderCard)}
    {suggestion && destination && <aside className="tm-only-tip">
      <Link to={'/places/'+destination.id+'?note='+suggestion.noteId} state={{fromExplore:true}}>
        {suggestion.thumbnail && <img src={suggestion.thumbnail} alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
        <div><small>TripMate · {destination.destination}</small>
          <h2>{suggestion.subject} <ArrowRight size={21}/></h2>
          <p>{suggestion.excerpt}</p>
        </div>
      </Link>
    </aside>}
  </div></>;
}

// One real photograph identifies the shared reference point. A distance
// always opens the corresponding pin, even without geolocation permission.
function NearbyResults({origin,places,focus,add,clearOrigin,compare}:{
  origin:NonNullable<CatalogPlace['nearby']>; places:CatalogPlace[];focus:(id:string)=>void;
  add?:Props['add'];clearOrigin:()=>void;compare:ReactNode;
}){
  const t=useTranslate();
  const [failed,setFailed]=useState(false);
  const source=origin.origin;
  const cover=source && !failed && Object.hasOwn(dimensions,source.photo) ? source.photo : undefined;
  const [missing,markMissing]=useState(false);
  const unavailable=useCallback(()=>markMissing(true),[]);
  const [active,highlight]=useState<string>();
  const mapped=!missing && !!neighbourhood(places);
  const caption=<>{cover && <CatalogCover src={cover} thumbnail priority failed={()=>setFailed(true)}/>}
    <span><strong>{origin.anchor}</strong><small><span className="tm-origin-city">{places[0].destination} · </span>
      {t('Trong 2 km theo đường thẳng')}</small></span></>;
  const cafes=places.every(place=>place.category==='Cà phê');
  const title=places.length+' '+t(cafes?'quán cà phê':'địa điểm',places.length);
  return <section className="tm-search-landmark tm-vicinity" data-map={mapped} aria-label={origin.anchor}>
    <div className="tm-vicinity-title"><h2>{title}</h2>{compare}</div>
    <div className="tm-vicinity-origin">
      {source ? <Link to={'/places/'+source.id} state={{fromExplore:true}}>{caption}</Link> : caption}
      <button type="button" className="tm-clear-landmark" onClick={clearOrigin}
        aria-label={t('Bỏ mốc tìm kiếm')+' · '+origin.anchor}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="m5 5 10 10M5 15 15 5"/></svg>
      </button>
    </div>
    {mapped && <NeighbourhoodMap places={places} active={active} highlight={highlight} focus={focus} unavailable={unavailable}/>}
    <div className="tm-vicinity-list" data-uniform={cafes || undefined}>
      {places.map((place,index)=><NearbyRow key={place.id} showType={!cafes} place={place} focus={focus} add={add}
        number={mapped?index+1:undefined} active={active===place.id} highlight={highlight}/>)}
    </div>
  </section>;
}

function NearbyRow({place,showType,focus,add,number,active,highlight}:{
  showType:boolean;place:CatalogPlace;focus:(id:string)=>void;add?:Props['add'];
  number?:number;active:boolean;highlight:(id?:string)=>void;
}){
  const t=useTranslate();
  const [failed,setFailed]=useState(false);
  const {nearby,name,id,photo}=place;
  if(!nearby)return null;
  const meters=nearby.meters.toLocaleString(document.documentElement.lang)+' m';
  const image=photo && !failed && !photo.startsWith('/assets/pins/');
  const area=placeArea(place);
  const details=showType?[t(place.category)]:area?[t(area)]:[];
  if(place.aliases?.includes('miễn phí'))details.push(t('Miễn phí'));
  return <article className="tm-moment tm-vicinity-row" data-nearby data-kind="place" data-result={'place-'+id}
    data-hot={active} onPointerEnter={()=>highlight(id)} onPointerLeave={()=>highlight()}
    onFocus={()=>highlight(id)} onBlur={()=>highlight()}>
    <Link to={'/places/'+id} state={{fromExplore:true}}>
      {number && <span className="tm-index" aria-hidden>{number}</span>}
      {image && <CatalogCover src={photo} thumbnail failed={()=>setFailed(true)}/>}
      <span><strong>{name}</strong>{!!details.length && <small className="tm-venue-type">{details.join(' · ')}</small>}</span>
    </Link>
    <button type="button" className="tm-location-link" onClick={()=>focus(id)}
      aria-label={[t('Xem trên bản đồ'),name,meters+' '+t('theo đường thẳng'),nearby.anchor].join(' · ')}>
      <MapPin size={15} aria-hidden/>
      {meters}
    </button>
    <SaveButton compact grouped kind="place" id={id} context={name}/>
    {add && <button type="button" className="tm-button tm-primary" onClick={()=>add(place)}>{t('Thêm vào chuyến đi')}</button>}
  </article>;
}

const topicIcons:Record<string,typeof Compass>={
  'Ẩm thực':Utensils,'Cà phê':Coffee,'Đi bộ':Footprints,'Văn hóa':Landmark,'Thiên nhiên':Trees,
  'Biển đảo':Waves,'Lưu trú':BedDouble,'Nhiếp ảnh':Camera,'Đi nhóm':Users,'Đi tự túc':Compass
};

// An editorial note cannot borrow its parent venue's photograph. Draw a
// decorative travel print locally, separate from the verified cover and pin.
function TravelPrint({topic}:{topic:string}){
  const coast=topic==='Biển đảo';
  const coffee=topic==='Cà phê';
  const food=topic==='Ẩm thực';
  const river=topic==='Đi tự túc'||topic==='Đi nhóm';
  return <svg className="tm-travel-print" aria-hidden="true" viewBox="0 0 300 188" preserveAspectRatio="xMidYMid slice">
    <path fill="var(--haze)" fillOpacity=".42" d="M0 55Q63 47 138 62T300 49V115H0Z"/>
    <circle cx={coast?113:198} cy="77" r="33" fill="#fff6cf"/>
    <path fill="var(--ridge)" d="M0 113 47 88Q56 80 69 86L108 101 158 76Q168 70 181 78L224 96 270 69 300 81V188H0Z"/>
    <path fill="var(--foothill)" d="M0 89Q32 86 74 107T171 106Q208 95 239 103L300 83V188H0Z"/>
    <path fill="var(--bay)" d="M0 121Q74 114 158 117T300 114V188H0Z"/>
    <path fill="none" stroke="#fff8dd" strokeLinecap="round" opacity=".75" strokeWidth="2" d="M117 127h30m12 0h14m-42 8h35m-24 10h9m27-13h28m18-8h9m-1 19h17M41 137h22"/>
    {coast?<g>
      <path fill="#ffe5b7" d="M0 143Q84 140 128 162T300 180V188H0Z"/>
      <path fill="#174f48" d="M13 189Q57 122 57 77Q55 118 24 189Z"/>
      <path fill="#11544a" d="M56 87Q12 93 3 122Q3 86 40 83L0 71V56Q32 54 59 80Q62 51 99 43Q73 63 65 82Q100 67 131 99Q87 84 66 88Q91 93 86 131Q79 104 56 87"/>
    </g>:river?<g fill="#473149">
      <path d="M58 144Q134 154 207 141L189 155H79ZM134 144V57H131V144Z"/>
      <path fill="#c95736" d="M126 64Q85 91 90 133L126 138ZM141 79Q174 110 172 133L141 138Z"/>
      <path fill="#f49155" d="M126 64Q100 93 101 119L126 123Z"/>
      <path fill="#6d4045" d="M300 130Q248 139 230 157T140 188H300Z"/>
    </g>:food||coffee?<g>
      <path fill="#803c32" d="M0 149 300 140V188H0Z"/>
      <ellipse fill="#552c2d" cx="155" cy="161" rx="75" ry="9"/>
      {coffee?<path fill="none" stroke="#fff3d9" strokeWidth="8" d="M181 112C232 89 218 146 181 140"/>:
        <path fill="none" stroke="#502f28" strokeWidth="4" d="M164 127 221 57M154 125 211 53"/>}
      <path fill="#fff3d9" d={coffee?'M102 100H191Q190 147 164 158H129Q101 139 102 100':'M74 114H211Q202 150 163 159H126Q88 149 74 114'}/>
      <ellipse cx="146" cy={coffee?101:113} rx={coffee?43:68} ry="10" fill="#fff3d9"/>
      <ellipse cx="146" cy={coffee?101:113} rx={coffee?36:59} ry="6" fill={coffee?'#693421':'#dc7040'}/>
      <path stroke="#fff6e8" strokeWidth="3" fill="none" strokeLinecap="round" d="M135 80q5-6 0-13t2-15m13 33q6-6 0-12t2-11"/>
    </g>:<path fill="#214e43" d="M0 112 43 130 60 94 66 130 90 75 103 132 194 160 257 113 278 64 300 117V188H0Z"/>}
  </svg>;
}
function formatCafeRange({low,high}:{low:number;high:number}){
  return (low*1000).toLocaleString('vi-VN')+'–'+(high*1000).toLocaleString('vi-VN')+' ₫';
}
function VenuePrice({id,limit}:{id:string;limit:number}){
  const en=useLanguage(s=>s.language==='en');
  const amount=cafeCurrent()?cafeListing(id):undefined;
  const status=compareRange(amount,limit);
  const labels=en?{within:'Within budget',above:'Over budget',depends:'Depends on order',unknown:'Price unknown'}:
    {within:'Trong mức chi',above:'Vượt mức chi',depends:'Tùy món',unknown:'Chưa rõ giá'};
  return <span className="tm-venue-price" data-budget={status}>
    {amount && <span>{formatCafeRange(amount)}</span>}
    <span>{labels[status]}</span>
  </span>;
}
function Moment({venueLimit,plan,suggestion,explain,reason,card,query,index,active,focus,denied,cover,add,directory,mixedCities}:{
  directory:boolean;
  mixedCities:boolean;
  venueLimit?:number;
  plan:React.ReactNode;
  suggestion?:Suggestion;explain?:Props['explain'];reason?:string;card:Item;query:string;index:number;active:boolean;focus:(id:string)=>void;denied:()=>void;cover?:string;add?:(place:CatalogPlace)=>void;
}) {
  const t = useTranslate();
  const post=card.kind==='post'?card.value:null;
  const guide=card.kind==='guide'?card.value:null;
  const place=card.kind==='place'?card.value:null;
  const id=card.value.id;
  const selected=useWorkspace(state=>post?state.postPhotos[post.id]:undefined);
  const hit=query && post?.photoDescriptions?.findIndex(text=>matchesSearch(query,text));
  const matchedPhoto=suggestion?.cover??post?.mediaIds[typeof hit==='number' && hit>=0?hit:0];
  const media=selected && post?.mediaIds.includes(selected)?selected:matchedPhoto;
  const slide=media && post?post.mediaIds.indexOf(media):0;
  const stopDay=query && guide?.itinerary.find(day=>matchesSearch(query,day.label) || day.stops?.some(stop=>matchesSearch(query,stop.title)));
  const excerpt=query && (post?[post.photoDescriptions?.[slide],...post.body.split(/\n+/)]:
    guide?[guide.summary,guide.tips, ...(stopDay? [stopDay.label,...stopDay.stops?.map(stop=>stop.title)??[]]:[])]:[])
    .find(text=>text && matchesSearch(query,text));
  const {tile,visible}=useNearTile(!!media);
  const [failed,setFailed]=useState('');
  const [saving,showSave]=useState(false);
  const signedIn=useSession(session=>session.verified && !!session.user);
  const note=place?.match;
  const TopicIcon=topicIcons[note?.topic??place?.category??'']??Compass;
  const photo=cover;
  const [w,h]=dimensions[photo??'']??[];
  const showPhoto=!!photo && failed!==photo;
  const by=guide?.author ?? post?.author;
  const label=note?.idea || note?.subject || place?.name || guide?.title || (post && photoCaption(post).text) || post?.location || post?.placeHints?.[0]?.name || t('Xem ảnh');
  const scope=post && (post.groupId || post.visibility!=='public')
    ? ' · '+t(post.groupId ? 'Nhóm kín' : audiences[post.visibility]) : '';
  const Icon=place ? MapPin : guide ? BookOpen : post?.purpose==='question'?CircleHelp:Camera;
  const link={to:post?storyUrl(post,undefined,slide>0||suggestion?.cover?media:undefined):place?'/places/'+id+(place.match?'?note='+encodeURIComponent(place.match.id):''):'/guides/'+id+(stopDay && guide?'?version='+guide.version+'&day='+(guide.itinerary.indexOf(stopDay)+1):suggestion && guide?'?version='+guide.version:''),state:{fromExplore:true}};
  // Feature the actual first result only. Never move a place ahead of a
  // personal recommendation or change the order of keyboard navigation.
  const drawing=!!photo?.startsWith('/assets/pins/');
  const featured=editionUI && !drawing && !!suggestion && !query && index===0 && !!place && !note && showPhoto && !add;
  const brief=!!suggestion && !!place && !query && !add && (!showPhoto || drawing);
  const print=!brief && editionUI && !query && !showPhoto && !!note?.topic && !add;
  const nearby=query && !note && place?.nearby;
  const listing=directory && place && !note && cafeCurrent()?cafeListing(place.id):undefined;
  const textOnly=brief || (!!query && !!place && (!note || directory) && (drawing || !showPhoto));
  const noteLead=note && (note.mention?note.text.split(/(?<=[.!?]) /).find(sentence=>sentence.includes(note.mention!))??note.text:
    query && !directory?note.text:note.text.split(/(?<=[.!?]) /)[0]);
  const pin=place && !place.match && hasCoordinates(place.coordinates) && <button className="tm-location-link" type="button" onClick={()=>focus(id)}
    aria-label={t('Xem trên bản đồ')+' · '+label+(label===place.destination?'':' · '+place.destination)+
      (nearby?' · '+t(place.category)+' · '+nearby.meters.toLocaleString(document.documentElement.lang)+' m '+t('theo đường thẳng')+' · '+nearby.anchor:'')} aria-pressed={active}>
    {nearby && <span className="tm-venue-type">{t(place.category)}{place.aliases?.includes('miễn phí') && ' · '+t('Miễn phí')}</span>}
    <MapPin size={15} aria-hidden/>{nearby ? <>{nearby.meters.toLocaleString(document.documentElement.lang)} m</> : !directory && place.destination}
  </button>;
  const hook=place?.lead && !note && !nearby ? place.lead.split(/(?<=\.) /)[0] : undefined;
  return <article className="tm-moment" data-brief={brief || undefined} data-nearby={nearby?true:undefined} data-drawing={drawing || undefined} data-featured={featured || undefined} data-display={suggestion?.display} data-result={card.kind+'-'+(suggestion?.id??id)} data-illustrated={showPhoto && !textOnly} data-topic={note?.topic} data-feed-id={post?.id} data-kind={card.kind} data-note={!!place?.match} data-selected={active}
    style={{'--crop':w && h?w/h:[0.83,1.16,0.92,0.78,1.04,1.26,0.85][index%7]} as CSSProperties}>
    <div>
      <Link ref={tile} {...link}>
        {brief && place && <small className="tm-brief-topic"><TopicIcon aria-hidden size={15}/>{t(note?.topic??place.category)}</small>}
        {!textOnly && <div className="tm-moment-photo" data-text={!media && !showPhoto} data-print={print || undefined}>
          {media && post ? visible && <PrivatePhoto tile={!!suggestion} key={media} path={'/v1/posts/'+id+'/media/'+media}
            onDenied={denied} publicPost={post.visibility==='public' && !post.groupId} alt={post.photoDescriptions?.[slide] ?? ''}/> :
            showPhoto ? <CatalogCover key={photo} src={photo} thumbnail={directory && !note} large={!!add || featured} priority={index<5} failed={()=>setFailed(photo)}/> :
              <>{print && <TravelPrint topic={note.topic!}/>}
                {note?.topic?<small className="tm-note-topic"><TopicIcon aria-hidden="true" size={15}/>{t(note.topic)}</small>:<Icon size={22}/>}
                {!print && <strong>{label}</strong>}</>}
          {featured && <div className="tm-cover-copy"><strong className="tm-cover-title">{label}</strong>
            {hook && <span className="tm-place-hook">{hook}</span>}</div>}
          {(print || (drawing && showPhoto)) && <span className="tm-art-credit">{t('Minh họa')}</span>}
          {guide && showPhoto && <span><BookOpen size={14}/>{t('Cẩm nang thành viên')}</span>}
        </div>}
        {!featured && (media || showPhoto || print || textOnly) && <strong>{label}</strong>}
        {place && !note && !nearby && !brief && (query || drawing) && <small className="tm-venue-type">
          {venueLimit!==undefined?<>{mixedCities && place.destination}<VenuePrice id={place.id} limit={venueLimit}/></>:directory?<>{(mixedCities || !listing) && place.destination}
            {listing && <span className="tm-venue-range">{mixedCities && ' · '}{formatCafeRange(listing)}</span>}</>:<>{query && !hasCoordinates(place.coordinates) && label!==place.destination && searchText(query)!==searchText(place.destination) &&
            <>{place.destination} · </>}{query && hasCoordinates(place.coordinates) && label!==place.destination &&
            <span className="tm-mobile-city">{place.destination} · </span>}{t(place.category)}</>}
          {place.aliases?.includes('miễn phí') && ' · '+t('Miễn phí')}</small>}
        {reason && <small className="tm-discovery-reason">{t('Bạn ưu tiên')} · {t(reason)}</small>}
        {!featured && hook && !query && <span className={query?'tm-match-quote':'tm-place-hook'}>{hook}</span>}
        {note?.mention && <strong className="tm-mention">Có nhắc đến {note.mention}</strong>}
        {noteLead && <span className="tm-match-quote">{noteLead}</span>}
        {place?.match && query && <small>{directory?place.destination:t('Gợi ý theo nội dung')} · {new URL(place.match.source).hostname}</small>}
        {guide?.costRange && <GuideFacts costRange={guide.costRange} compact />}
        {excerpt && !label.includes(excerpt) && <span className="tm-match-quote">{excerpt}</span>}
        {!directory && place && (place.match || (!query && !hasCoordinates(place.coordinates))) && <small><Icon size={14}/>{place.match ? place.match.scope==='here'?place.name:place.destination : place.destination}</small>}
        {post?.purpose==='question' && <small><CircleHelp size={16}/>{t('Hỏi đáp')}</small>}
      </Link>
      {place && note && <VenueChoices note={note} parent={place.id}/>}
      {post && post.mediaIds.length>1 && <button type="button" className="tm-next-frame"
        aria-label={t('Ảnh tiếp theo')+' · '+(slide+1)+' / '+post.mediaIds.length}
        onClick={()=>useWorkspace.setState(state=>({postPhotos:{...state.postPhotos,[id]:post.mediaIds[(slide+1)%post.mediaIds.length]}}))}>
        {slide+1}/{post.mediaIds.length} <ArrowRight size={14}/>
      </button>}
      {by && <Link className="tm-result-person" to={'/u/'+by.handle} state={{fromExplore:true}}>
        {guide?<BookOpen size={17}/>:<Avatar handle={by.handle} name={by.displayName}/>}
        <small>{(guide ? t('Cẩm nang thành viên')+' · ' : '')+(by.displayName || '@'+by.handle)+scope}</small>
      </Link>}
      {place && !place.match && add && <button type="button" className="tm-button tm-primary" onClick={()=>add(place)}>{t('Thêm vào chuyến đi')}</button>}
      {directory && pin}
      <div className="tm-moment-actions">
        {suggestion && explain && <button type="button" className="tm-disc-options" aria-haspopup="dialog"
          aria-label={t('Vì sao thấy gợi ý này?')+' · '+label} onClick={()=>explain(suggestion)}><Ellipsis aria-hidden="true"/></button>}
        {signedIn && note?.idea && <button type="button" className="tm-save-action" aria-haspopup="dialog" title={t('Giữ riêng')} aria-label={t('Lưu ý tưởng')+' · '+note.idea}
          onClick={()=>showSave(true)}><BookmarkPlus/></button>}
        {!place?.match && <SaveButton compact grouped kind={card.kind} id={id} context={directory?label:undefined}/>}
      </div>
      {!directory && pin}
      {saving && place && note && signedIn && <NoteActions note={note} place={place.id} destination={place.destination} quickClose={()=>showSave(false)}/>}
      {plan}
    </div>
  </article>;
}
