import {useEffect,useMemo,useRef,useState} from 'react';
import type {z} from 'zod';
import type {mapSettings,footprintVisit,PostcardView} from '@tripmate/api-contract/journey';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {PlaceCheckIn} from './PlaceCheckIn';
import {ArrowUpRight,LockKeyhole,Stamp} from 'lucide-react';
import {api,usePaged,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {Message,More} from '@/components/tripmate/Controls';
import {CardSurface} from './CardSurface';
import {initialCard} from './postcardScene';
import {PostcardStudio} from './PostcardStudio';
import './keepsakes.css';

type CheckIn={id:string;sharedVisit?:string;createdAt:number;visibility:string};
type Entry={kind:'post'|'visit'|'stamp';id:string;day:string;place:CatalogPlace;visibility?:string};
const readAsGuest=(path:string,signal:AbortSignal)=>api<PostcardView>(path,{signal,auth:'never'});
const when=(ms:number)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(ms);
function Keepsake({entry,preview,refresh}:{entry:Entry;preview:boolean;refresh:()=>void}){
  const en=useLanguage(s=>s.language==='en');
  const box=useRef<HTMLElement>(null);
  const [near,load]=useState(false);
  const [active,open]=useState(false);
  const [saved,update]=useState<PostcardView>();
  const path='/v1/postcards/'+entry.kind+'/'+entry.id;
  const resource=useResource<PostcardView>(near?path+'?side=cover':null,preview?readAsGuest:undefined);
  const full=useResource<PostcardView>(active?path:null,preview?readAsGuest:undefined);
  const view=saved??resource.data;
  const place=useMemo(()=>({...entry.place,placeId:entry.place.id,day:entry.day}),[entry.place,entry.day]);
  const art=useMemo(()=>view?.design??initialCard(place,undefined,undefined,en),[place,view,en]);
  useEffect(()=>{
    const observer=new IntersectionObserver(items=>{
      if(items.some(i=>i.isIntersecting)){load(true);observer.disconnect()}
    },{rootMargin:'240px'});
    if(box.current)observer.observe(box.current);
    return ()=>observer.disconnect();
  },[]);
  const audience=entry.kind==='post' && entry.visibility!=='private'?
    (entry.visibility==='public'?(en?'Public':'Công khai'):(en?'Followers':'Người theo dõi')):undefined;
  if(resource.error)return <article className="tm-card-error"><strong>{place.name}</strong><Message error={resource.error} retry={resource.refresh}/></article>;
  if(view && view.placeId!==place.placeId)return null;
  return <article ref={box} className="tm-keepsake" data-source={entry.kind}>
    <button type="button" disabled={!view||full.loading} onClick={()=>open(true)} aria-label={(en?'Postcard · ':'Bưu thiếp · ')+place.name+' · '+entry.day}>
      {view?<CardSurface place={place} art={art} memories={view.memories} small/>:<span className="tm-paper-wait"><Stamp size={27}/></span>}
      <span className="tm-keepsake-title"><strong>{place.name}</strong><ArrowUpRight size={17}/></span>
      <span className="tm-keepsake-date">{entry.day.split('-').reverse().join(' / ')}
        {view?.editable && (view.shared?<span>{audience}</span>:<span><LockKeyhole size={12}/>{en?'Private':'Riêng tư'}</span>)}
      </span>
    </button>
    {active && <Message error={full.error} loading={full.loading} retry={full.refresh}/>}
    {active && full.data && full.data.placeId===entry.place.id && <PostcardStudio key={path} place={place} path={path} initial={full.data.design??initialCard(place,undefined,undefined,en)} view={full.data}
      audience={audience} onRemove={entry.kind==='stamp'?refresh:undefined} close={()=>open(false)} onSave={update}/>}
  </article>;
}

export function PostcardShelf({posts,places,privateMap,preview,owner}:{
  posts:CheckIn[];places:CatalogPlace[];privateMap:boolean;preview:boolean;owner:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  const stamps=usePaged<{placeId:string;createdAt:number}>(owner&&!preview?'/v1/check-ins':null,'loaded-pages');
  const [revision,reload]=useState(0);
  function refresh(){reload(n=>n+1);stamps.refresh()}
  const personal=useResource<z.infer<typeof mapSettings>>(privateMap?'/v1/footprints':null);
  const visits=usePaged<z.infer<typeof footprintVisit>>(personal.data&&!personal.data.hidden.includes('visited')?'/v1/footprints/visits':null,'loaded-pages');
  const personalPosts=usePaged<CheckIn>(owner?'/v1/community?mode=private':null,'loaded-pages');
  const [count,limit]=useState(6);
  const [filter,choose]=useState('all');
  const available=new Map(places.map(p=>[p.id,p]));
  const rows:Entry[]=[];
  for(const stamp of stamps.items){
    const place=available.get(stamp.placeId);
    if(place)rows.push({kind:'stamp',place,id:place.id,day:when(stamp.createdAt)});
  }
  const own=owner && !personalPosts.error?personalPosts.items.filter(post=>post.visibility==='private' && post.sharedVisit):[];
  for(const post of [...posts,...own]){
    const place=post.sharedVisit && available.get(post.sharedVisit);
    if(place)rows.push({kind:'post',place,id:post.id,day:when(post.createdAt),visibility:post.visibility});
  }
  if(privateMap && personal.data && !visits.error && !personal.error){
    const catalog=new Map(personal.data.places.map(p=>[p.id,p]));
    for(const visit of visits.items){
      const place=visit.placeId && catalog.get(visit.placeId);
      if(!visit.hidden && place)rows.push({kind:'visit',place:available.get(place.id)??place,id:visit.id,day:visit.day});
    }
  }
  const destinations=[...new Set(rows.map(r=>r.place.destination))];
  const selected=destinations.includes(filter)?filter:'all';
  const displayed=rows.filter(r=>selected==='all'||r.place.destination===selected).sort((a,b)=>b.day.localeCompare(a.day));
  const more=visits.cursor && <More cursor={visits.cursor} pending={visits.more.pending} onMore={()=>void visits.more.run(undefined)}/>;
  return <section className="tm-card-shelf" aria-label={en?'Postcards':'Bưu thiếp'}>
    <header><h3>{en?'Postcards':'Bưu thiếp'}</h3>
      {destinations.length>1 && <select aria-label={en?'Destination':'Khu vực'} value={selected} onChange={e=>{limit(6);choose(e.target.value)}}>
        <option value="all">{en?'All destinations':'Mọi nơi'}</option>
        {destinations.map(d=><option key={d}>{d}</option>)}
      </select>}
    </header>
    {owner && <div className="tm-shelf-collect" data-empty={!rows.length}>
      <PlaceCheckIn places={places} onChange={refresh}/>
      <p>{rows.length?(en?'Open a card to add a memory.':'Mở bưu thiếp để viết thêm kỷ niệm.'):(en?'Pick a place you visited. Your first postcard is private.':'Chọn nơi bạn đã ghé. Tấm bưu thiếp đầu tiên chỉ mình bạn thấy.')}</p>
    </div>}
    <Message loading={stamps.loading} error={stamps.error??stamps.more.error} retry={stamps.refresh}/>
    <Message error={personalPosts.error??personalPosts.more.error} retry={personalPosts.refresh}/>
    <Message error={personal.error} retry={personal.refresh}/>
    <Message error={visits.error??visits.more.error} retry={visits.refresh}/>
    <div className="tm-keepsakes">{displayed.slice(0,count).map(entry=><Keepsake refresh={refresh} key={[entry.kind==='stamp'?revision:0,preview,entry.kind,entry.id,entry.place.id,entry.day].join(':')} entry={entry} preview={preview}/>)}</div>
    {displayed.length>count?<button type="button" className="tm-text-button" onClick={()=>limit(count+6)}>{en?'More postcards':'Xem thêm bưu thiếp'}</button>:more}
    <More cursor={stamps.cursor} pending={stamps.more.pending} onMore={()=>void stamps.more.run(undefined)}/>
    {owner && personalPosts.cursor && <button type="button" className="tm-text-button" disabled={personalPosts.more.pending} onClick={()=>void personalPosts.more.run(undefined)}>{en?'Load older private posts':'Tìm trong các bài riêng tư cũ hơn'}</button>}
  </section>;
}
