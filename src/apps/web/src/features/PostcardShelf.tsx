import {usedModule} from '@/lib/betaEvents';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {z} from 'zod';
import type {mapSettings,footprintVisit,PostcardView} from '@tripmate/api-contract/journey';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {useWorldPlaces} from '@/lib/world';
import {PlaceCheckIn} from './PlaceCheckIn';
import {ArrowUpRight,LockKeyhole,Stamp,Globe2,UsersRound} from 'lucide-react';
import {api,usePaged,useResource,type Page} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {Message,More} from '@/components/tripmate/Controls';
import {CardSurface} from './CardSurface';
import {initialCard} from './postcardScene';
import {PostcardStudio} from './PostcardStudio';
import './keepsakes.css';
import {TravelPassport} from './passport/TravelPassport';
import type {Display} from './ProfileStudio';

type CheckIn={id:string;sharedVisit?:string;createdAt:number;visibility:string};
type Entry={kind:'post'|'visit'|'stamp'|'album';handle?:string;id:string;day:string;place:CatalogPlace;visibility?:string};
type SharedEntry={id:string;placeId:string;createdAt:number;postId?:string;day?:string};
const nextAsGuest=(path:string,options?:Parameters<typeof api>[1])=>api<Page<SharedEntry>>(path,{...options,auth:'never'});
const albumAsGuest=(path:string,signal:AbortSignal)=>nextAsGuest(path,{signal});
const readAsGuest=(path:string,signal:AbortSignal)=>api<PostcardView>(path,{signal,auth:'never'});
const when=(ms:number)=>new Intl.DateTimeFormat('sv-SE').format(ms);
function Keepsake({entry,preview,refresh}:{entry:Entry;preview:boolean;refresh:()=>void}){
  const en=useLanguage(s=>s.language==='en');
  const box=useRef<HTMLElement>(null);
  const [near,load]=useState(false);
  const [active,open]=useState(false);
  const [saved,update]=useState<PostcardView>();
  const path=entry.handle?'/v1/profiles/'+entry.handle+'/postcards/'+entry.id:'/v1/postcards/'+entry.kind+'/'+entry.id;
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
  if(view && (view.placeId!==place.placeId || (!view.editable&&!view.shared)))return null;
  return <article ref={box} className="tm-keepsake" data-source={entry.kind}>
    <button type="button" disabled={!view||full.loading} onClick={()=>open(true)} aria-label={(en?'Postcard · ':'Bưu thiếp · ')+place.name+' · '+entry.day}>
      {view?<CardSurface place={place} art={art} memories={view.memories} small/>:<span className="tm-paper-wait"><Stamp size={27}/></span>}
      <span className="tm-keepsake-title"><strong>{place.name}</strong><ArrowUpRight size={17}/></span>
      <span className="tm-keepsake-date">{entry.day.split('-').reverse().join(' / ')}
        {view?.editable && (view.shared?<span>{view.audience==='friends'?<><UsersRound size={13}/>{en?'Friends':'Bạn bè'}</>:<><Globe2 size={13}/>{view.audience==='public'?(en?'Public':'Công khai'):audience}</>}</span>:<span><LockKeyhole size={12}/>{en?'Private':'Riêng tư'}</span>)}
      </span>
    </button>
    {active && <Message error={full.error} loading={full.loading} retry={full.refresh}/>}
    {active && full.data && full.data.placeId===entry.place.id && <PostcardStudio key={path} place={place} path={path} initial={full.data.design??initialCard(place,undefined,undefined,en)} view={full.data}
      report={!preview && !full.data.editable && full.data.shared && (entry.handle || entry.kind==='post')
        ? {targetId:entry.id,handle:entry.handle}:undefined}
      audience={audience} onRemove={entry.kind==='stamp'?refresh:undefined} close={()=>open(false)} onSave={update}/>}
  </article>;
}

export function PostcardShelf({posts,places,privateMap,preview,owner,handle,postsMore,theme}:{
  postsMore:boolean;theme?:Display['passportTheme'];
  handle:string;posts:CheckIn[];places:CatalogPlace[];privateMap:boolean;preview:boolean;owner:boolean;
}){
  const en=useLanguage(s=>s.language==='en');
  const album=usePaged<SharedEntry>(owner?null:'/v1/profiles/'+handle+'/postcards','loaded-pages',0,
    preview?albumAsGuest:undefined,undefined,undefined,preview?nextAsGuest:undefined);
  const stamps=usePaged<{placeId:string;createdAt:number}>(owner&&!preview?'/v1/check-ins':null,'loaded-pages');
  const [revision,reload]=useState(0);
  function refresh(){reload(n=>n+1);stamps.refresh()}
  const personal=useResource<z.infer<typeof mapSettings>>(privateMap?'/v1/footprints':null);
  const visits=usePaged<z.infer<typeof footprintVisit>>(personal.data&&!personal.data.hidden.includes('visited')?'/v1/footprints/visits':null,'loaded-pages');
  const personalPosts=usePaged<CheckIn>(owner?'/v1/community?mode=private':null,'loaded-pages');
  const [count,limit]=useState(6);
  useEffect(()=>{const id=setTimeout(()=>usedModule('passport'),1800);return ()=>clearTimeout(id)},[]);
  const plan=owner && !preview && privateMap && !personal.error && !personal.data?.hidden.includes('want') ? personal.data : undefined;
  const world=useWorldPlaces([...album.items,...stamps.items].map(row=>row.placeId)
    .concat([...posts,...personalPosts.items].map(p=>p.sharedVisit??''),visits.items.map(v=>v.placeId??''),plan?.lists.want??[]).filter(id=>id.startsWith('world-')));
  const available=new Map([...places,...world].map(p=>[p.id,p]));
  const rows:Entry[]=[];
  const included=new Set(album.items.map(a=>a.postId).filter(Boolean));
  for(const entry of album.items){
    const place=available.get(entry.placeId);
    if(place)rows.push({kind:'album',place,id:entry.id,handle,day:entry.day??when(entry.createdAt)});
  }
  for(const stamp of stamps.items){
    const place=available.get(stamp.placeId);
    if(place)rows.push({kind:'stamp',place,id:place.id,day:when(stamp.createdAt)});
  }
  const own=owner && !personalPosts.error?personalPosts.items.filter(post=>post.visibility==='private' && post.sharedVisit):[];
  for(const post of [...posts,...own]){
    if(included.has(post.id))continue;
    const place=post.sharedVisit && available.get(post.sharedVisit);
    if(place)rows.push({kind:'post',place,id:post.id,day:when(post.createdAt),visibility:post.visibility});
  }
  if(privateMap && personal.data && !visits.error && !personal.error){
    const catalog=new Map(personal.data.places.map(p=>[p.id,p]));
    for(const visit of visits.items){
      const place=visit.placeId && (available.get(visit.placeId)??catalog.get(visit.placeId));
      if(!visit.hidden && place)rows.push({kind:'visit',place,id:visit.id,day:visit.day});
    }
  }
  const wishlist=new Map([...plan?.places??[],...world].map(place=>[place.id,place]));
  const wishes=plan?.lists.want.flatMap(id=>wishlist.get(id)??[]);
  const more=visits.cursor && <More cursor={visits.cursor} pending={visits.more.pending} onMore={()=>void visits.more.run(undefined)}/>;
  return <section className="tm-card-shelf" aria-label={en?'Postcards':'Bưu thiếp'}>
    <TravelPassport rows={rows} owner={owner && !preview} theme={theme} wishes={wishes}
      partial={!!(postsMore||stamps.cursor||visits.cursor||personalPosts.cursor||album.cursor)}
      onFilter={()=>limit(6)}>{displayed=><>
    {owner && !preview && <div className="tm-shelf-collect" data-empty={!rows.length}>
      <PlaceCheckIn places={places} onChange={refresh}/>
      <p>{rows.length?(en?'Open a card to read it, then choose Edit to add a memory.':'Mở để xem, chọn Chỉnh sửa để viết thêm.'):(en?'Pick a place you visited. Your first postcard is private.':'Chọn nơi bạn đã ghé. Tấm bưu thiếp đầu tiên chỉ mình bạn thấy.')}</p>
    </div>}
    <Message loading={album.loading} error={album.error??album.more.error} retry={album.refresh}/>
    {!owner&&!album.loading&&!album.error&&!album.items.length&&!posts.length && <p>{en?'No shared postcards yet.':'Chưa có bưu thiếp được chia sẻ.'}</p>}
    <Message loading={stamps.loading} error={stamps.error??stamps.more.error} retry={stamps.refresh}/>
    <Message error={personalPosts.error??personalPosts.more.error} retry={personalPosts.refresh}/>
    <Message error={personal.error} retry={personal.refresh}/>
    <Message error={visits.error??visits.more.error} retry={visits.refresh}/>
    <div className="tm-keepsakes">{displayed.slice(0,count).map(entry=><Keepsake refresh={refresh} key={[entry.kind==='stamp'?revision:0,preview,entry.kind,entry.id,entry.place.id,entry.day].join(':')} entry={entry} preview={preview}/>)}</div>
    {displayed.length>count?<button type="button" className="tm-text-button" onClick={()=>limit(count+6)}>{en?'More postcards':'Xem thêm bưu thiếp'}</button>:more}
    {displayed.length<=count && <More cursor={album.cursor} pending={album.more.pending} onMore={()=>void album.more.run(undefined)}/>}
    <More cursor={stamps.cursor} pending={stamps.more.pending} onMore={()=>void stamps.more.run(undefined)}/>
    {owner && personalPosts.cursor && <button type="button" className="tm-text-button" disabled={personalPosts.more.pending} onClick={()=>void personalPosts.more.run(undefined)}>{en?'Load older private posts':'Tìm trong các bài riêng tư cũ hơn'}</button>}
    </>}</TravelPassport>
  </section>;
}
