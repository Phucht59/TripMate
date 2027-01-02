import {recordReturn} from '@/lib/returnSignals';
import {FeedDestination,ReaderDestination} from './FeedDestination';
import './community-journal.css';
import {SequenceSummary} from './PostSequence';
import {ExperienceNote} from './PostExperience';
import {QuestionComparison} from './QuestionComparison';
import {QuestionWatch} from './QuestionWatch';
import {PostEstimate} from './PostEstimate';
import { postTime } from '@/lib/postTime';
import { EditPost } from './EditPost';
import { ReportPost } from './FeedSafety';
import { setFeedVisibility } from '@/lib/feedVisibility';
import { useFollow } from './useFollow';
import { placeLabel } from '@/lib/placeLabels';
import { observeApproach, useNearTile } from '@/lib/useNearTile';
import { useLanguage, useTranslate } from '@/lib/language';
import { createPortal, flushSync } from 'react-dom';
import { AddPlaceToTrip, type StopSource } from './AddPlaceToTrip';
import { Interaction, TaggedText } from './PostInteraction';
import catalogImages from './catalog-images.json';
import {CommunityLearning} from './CommunityLearning';
import {usePageLayer} from '@/lib/pageLayer';
import {hasCoordinates,metres} from '@/lib/placeCoordinates';
import {savedRoute, suggestedDays} from '@/lib/savedRoute';
import { ArrowUpRight, CalendarPlus, Camera, ChevronLeft, ChevronRight, MapPin, Search } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {readGuestPlan,rememberGuestPlan} from '@/state/guestPlans';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ellipsis, Globe2, LockKeyhole, MessageCircle, Route as RouteIcon, Share2, Trash2, UserCheck, Users } from 'lucide-react';
import type { z } from 'zod';
import { postCaption as photoCaption, type post, type profileView } from '@tripmate/api-contract/social';
import { BrandIcon } from '@/components/tripmate/Brand';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { Avatar } from '@/components/tripmate/Avatar';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { PrivatePhoto, returningPhotoSize } from '@/components/tripmate/PrivatePhoto';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { api, fetchCatalog, operationKey, useMutation, useResource } from '@/lib/api';
import { retryPhoto } from '@/lib/postReading';
import { postLink } from '@/lib/postOpen';
import { useSession } from '@/lib/session';
import { useWorkspace } from '@/state/workspace';
import {companionEnabled} from '@/lib/companion';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export type Post = z.infer<typeof post>;

export { photoCaption };

export function describePhoto(author: string, index: number, total: number, t: (label: string) => string,
  description?: string, location?: string) {
  return [description, location, t('Ảnh {n} trên {total}').replace('{n}', String(index+1)).replace('{total}', String(total)), t('của') + ' ' + author].filter(Boolean).join(' · ');
}

export function photoLabel(item: Post, index: number, t: (label: string) => string) {
  return describePhoto(item.author.displayName, index, item.mediaIds.length, t, item.photoDescriptions?.[index], item.location);
}

export const audiences = { public: 'Công khai', followers: 'Người theo dõi', private: 'Chỉ mình tôi' };
export const audienceIcons = { public: Globe2, followers: Users, private: LockKeyhole };

export function elapsed(createdAt: number, locale = document.documentElement.lang) {
  return postTime(createdAt,locale).label;
}

function PostTimestamp({createdAt,exact,alongside}:{createdAt:number;exact?:boolean;alongside?:number}){
  // Two timestamps in the same byline only need the local calendar date once.
  // Keep the full value on the time element, in its name and on activation.
  const sameDay=alongside!==undefined && new Date(alongside).toDateString()===new Date(createdAt).toDateString();
  const {label,full}=postTime(createdAt,document.documentElement.lang,sameDay?alongside:undefined,exact);
  const [expanded,show]=useState(false);
  return <time dateTime={new Date(createdAt).toISOString()}>
    {label===full ? full : <button type="button" className="tm-post-clock" title={full}
      aria-label={expanded ? full : label+' · '+full}
      onClick={()=>show(value=>!value)} onBlur={()=>show(false)}
      onKeyDown={event=>{if(expanded && event.key==='Escape'){event.stopPropagation();show(false);}}}>
      {expanded ? full : label}
    </button>}
  </time>;
}

export function PlaceChip({ place, postId, commentId }: { place: Pick<CatalogPlace, 'id' | 'name'>; postId?: string; commentId?:string }) {
  const location = useLocation();
  return <Link to={`/places/${place.id}`} state={postId ? { fromPostId: postId, fromCommentId:commentId, viaDetail: location.pathname === '/posts/' + postId } : undefined} className="tm-chip">
    <BrandIcon name="pin" />{place.name}
  </Link>;
}

export function PlaceTags({ ids, places, postId, commentId, action }: {
  ids: string[]; places: CatalogPlace[]; postId?: string; commentId?:string;
  action?: (place: CatalogPlace, label: string) => ReactNode;
}) {
  const t = useTranslate();
  const byId = new Map(places.map(place => [place.id, place]));
  return ids.length > 0 && <div className="tm-actions tm-post-locations">{ids.map((id,index) => {
    const entry = byId.get(id);
    const place = {id, name: entry ? placeLabel(entry, places) : t('Địa điểm {n}').replace('{n}', String(index+1))};
    const link = <PlaceChip key={id} place={place} postId={postId} commentId={commentId} />;
    return entry && action ? <div className="tm-reply-venue" key={id}>{link}{action(entry,place.name)}</div> : link;
  })}</div>;
}

export function GuideAttachment({ title, cover, facts, children, className = '', inFeed = false }: {
  inFeed?: boolean;
  title: string; cover?: string | null; facts: ReactNode; children: ReactNode; className?: string;
}) {
  const t = useTranslate();
  // Keep the full-width cover sharp but don't compete with a visible
  // album when the attached itinerary is still several posts away.
  const defer = inFeed && !!cover && typeof IntersectionObserver !== 'undefined';
  const { tile, visible } = useNearTile<HTMLElement>(defer);
  return <aside ref={tile} className={`tm-trip-card tm-post-guide ${className}`} aria-label={t("Cẩm nang đính kèm")} data-component="guide-attachment">
    {cover && <img src={defer && !visible ? undefined : cover} alt="" loading={defer ? 'eager' : 'lazy'} />}
    <div className="tm-post-guide-copy">
      {(className || facts) && <span className="tm-guide-kind"><RouteIcon size={14} aria-hidden="true" /> {t("Cẩm nang")}</span>}
      <h3>{title}</h3>{facts}{children}
    </div>
  </aside>;
}

// A catalogue link for a single tagged place. Keep this separate from the
// author's photos and keep the link mounted while the directory resolves.
const imageSizes:Record<string,number[]>=catalogImages;
function PlacePostcard({id,name,place,postId,pending}:{id:string;name:string;place?:CatalogPlace;postId:string;pending:boolean}){
  const t=useTranslate();
  const src=place?.photo;
  const [failed,fail]=useState<string>();
  const [width,,thumb]=src?imageSizes[src]??[]:[];
  const image=!!src && src!==failed && src.startsWith('/assets/catalog/');
  // The loading placeholder has no anchor. Start observing when the
  // catalog actually supplies the image and mounts the link.
  const {tile,visible}=useNearTile(image && typeof IntersectionObserver!=='undefined');
  if(pending && !place)return <div className="tm-post-place" data-pending="" aria-busy="true">
    <span className="sr-only">{t('Đang tải…')}</span>
  </div>;
  return <Link ref={tile} className="tm-byline-place tm-post-place" to={'/places/'+id} state={{fromPostId:postId}}
    data-image={image} data-pending={pending || undefined} aria-label={t('Xem địa điểm')+' · '+name}>
    {image && (visible || typeof IntersectionObserver==='undefined') && <img alt="" src={src} decoding="async"
      sizes="(max-width: 700px) 94vw, 640px"
      srcSet={thumb && thumb<width ? src.replace('.webp','-thumb.webp')+' '+thumb+'w, '+src+' '+width+'w':undefined}
      onError={()=>fail(src)}/>}
    {image && <small><Camera aria-hidden="true" size={14}/>{t('Ảnh địa điểm')}</small>}
    <span className="tm-post-place-copy">
      <strong>{name}</strong>
      {place && <span><MapPin aria-hidden="true" size={15}/>{place.destination} · {t(place.category)}</span>}
    </span>
    <ArrowUpRight aria-hidden="true" size={20}/>
  </Link>;
}

function PostByline({ item, place, postcard, chapterClock }: { item: Post; chapterClock?:boolean; postcard?:boolean; place?: Pick<CatalogPlace, 'id' | 'name'> }) {
  const { handle, displayName } = item.author;
  const t = useTranslate();
  const english=useLanguage(s=>s.language==='en');
  const Audience = item.groupId ? Users : audienceIcons[item.visibility];
  const audience = t(item.groupId ? 'Nhóm kín' : audiences[item.visibility]);
  const grouped=chapterClock && item.editorial;
  const source=english?'From the TripMate editorial team':'Nội dung do TripMate biên tập';
  const credit=source;
  return <>
    <Link className="tm-author-photo" to={`/u/${handle}`} aria-label={`${t('Hồ sơ của')} ${displayName || handle}`}>
      <Avatar handle={handle} name={displayName} />
    </Link>
    <div className="tm-post-identity" data-grouped={grouped || undefined}>
      <Link to={`/u/${handle}`} title={displayName || handle}><strong>{displayName || `@${handle}`}</strong></Link>
      <div className="tm-post-meta">
        {!postcard && place && <Link className="tm-byline-place" to={`/places/${place.id}`} state={{fromPostId:item.id}}>
          <MapPin size={14} aria-hidden="true" />{place.name}
        </Link>}
        {!postcard && !place && item.location?.trim() && <span className="tm-byline-region">{item.location.trim()}</span>}
        <span className="tm-post-when">
          {grouped?<time className="sr-only" dateTime={new Date(item.createdAt).toISOString()}>{new Date(item.createdAt).toLocaleString(english?'en-US':'vi-VN')}</time>:<>
            {item.editorial && <span className="tm-post-label">{english?'Posted':'Đăng'}</span>} <PostTimestamp createdAt={item.createdAt} exact={item.editorial}/>
          </>}
          <span role="img" title={audience} aria-label={audience}><Audience size={13} /></span>
        </span>
        {item.editorial && !grouped && <span className="tm-editorial-note" title={credit}>{english?'TripMate selection':'TripMate tuyển chọn'}
          {item.editionAt && <PostTimestamp createdAt={item.editionAt} alongside={item.createdAt} exact/>}</span>}
        {item.editedAt && <span title={new Date(item.editedAt).toLocaleString(document.documentElement.lang)}>{t('Đã chỉnh sửa')}</span>}
        {item.canDelete && <span className="tm-own-audience">{audience}</span>}
      </div>
    </div>
  </>;
}

function PostPlan({item, stops, compact, detail}: {item:Post; stops:CatalogPlace[]; compact?:boolean; detail?:boolean}) {
  const en=useLanguage(s=>s.language==='en');
  const member=useSession(s=>!!s.user && s.verified);
  const verify=useSession(s=>!!s.user && !s.verified);
  const {open:preview,change:show}=usePageLayer('plan:'+item.id);
  // Read only for an open, anonymous preview. Validate against the currently
  // authorized set of stops below, including a fresh lookup for a nearby stop.
  const guest=!member && !verify && item.visibility==='public';
  const [picks,setPicks]=useState(()=>preview && guest?readGuestPlan(item.id):undefined);
  const order=picks?.order??[],extra=picks?.extra??'';
  function revise(order:string[],extra:string){
    const next=order.length||extra?{order,extra:extra||undefined}:undefined;
    if(guest)rememberGuestPlan(item.id,next);
    setPicks(next);
  }
  const [adding,choose]=useState(false);
  // A city may be entirely absent on page one of the national catalog.
  // Limit the query to the public destination and follow its own cursors.
  const destination=stops[0]?.destination;
  const local=useResource(preview && !member && stops.length===1 && item.placeIds.length===1
    && item.visibility==='public' && destination ? '/v1/places?destination='+encodeURIComponent(destination):null,
    fetchCatalog<CatalogPlace>);
  const label=en?'Plan from this post':'Lên lịch từ bài viết';
  const path='/trips/new?from=post';
  const state={sourcePost:item.id,...(detail && {tripOrigin:'post'})};
  const className=compact?'tm-post-plan':'tm-inline-action';
  const content=compact?<><CalendarPlus aria-hidden size={19}/><b>{en?'Plan':'Lên lịch'}</b></>:<><RouteIcon aria-hidden size={18}/>{label}</>;
  if(member)return <Link className={className} aria-label={label} title={label} to={path} state={state}>{content}</Link>;
  if(item.visibility!=='public')return null;
  const sequence=item.sequence?.kind==='itinerary'?item.sequence.stops:undefined;
  const days=sequence && Object.fromEntries(sequence.map(s=>[s.placeId,s.day!]));
  const anchor=stops[0]?.coordinates;
  const distanceTo=(p:CatalogPlace)=>hasCoordinates(anchor) && hasCoordinates(p.coordinates)?metres(anchor,p.coordinates):Infinity;
  const nearby=local.data?.items.filter(p=>p.destination===stops[0]?.destination && !item.placeIds.includes(p.id))
    .sort((a,b)=>distanceTo(a)-distanceTo(b))??[];
  const added=nearby.find(p=>p.id===extra);
  // Do not silently truncate a recovered two-stop plan when the catalog
  // is late, offline, or no longer contains the selected stop.
  const missingExtra=!!extra && !added;
  const pool=added?[...stops,added]:stops;
  const sorted=order.length===pool.length && pool.every(p=>order.includes(p.id))
    ? [...pool].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)):pool;
  const itinerary=savedRoute(sorted,sequence?.at(-1)?.day??suggestedDays(sorted),days);
  const ordered=itinerary.map(s=>s.place.id);
  function reset(){revise([],'');choose(false)}
  return <>
    <button type="button" aria-label={label} title={label} aria-haspopup="dialog" className={className} onClick={()=>{
      if(guest)setPicks(readGuestPlan(item.id));
      show(true);
    }}>{content}</button>
    {preview && <Modal sheet className="tm-route-sheet" title={en?'Your draft':'Lịch nháp của bạn'} close={()=>show(false)}>
      <ol className="tm-preview-route">
        {itinerary.map(({place,day},index)=>
          <li key={place.id}>
            <Link to={'/places/'+place.id} state={{fromPostId:item.id}} aria-label={place.name}>
              <img width="56" height="56" alt="" src={place.photo}/>
              <span><small>{en?'Day':'Ngày'} {day}</small><strong>{place.name}</strong></span>
              <ChevronRight size={17} aria-hidden/>
            </Link>
            {itinerary.length>1 && !sequence && <button className="tm-icon-button" type="button"
              aria-label={(en?'Move ':'Đổi vị trí ')+place.name} onClick={()=>{
                const list=[...ordered],to=index?index-1:1;
                [list[index],list[to]]=[list[to],list[index]];
                revise(list,extra);
              }}><ChevronRight size={18} aria-hidden style={{transform:index?'rotate(-90deg)':'rotate(90deg)'}}/></button>}
          </li>)}
      </ol>
      {!missingExtra && local.error && <Message error={local.error} retry={local.refresh}/>}
      {(nearby.length>0 || order.length>0 || missingExtra) && <div className="tm-preview-edit">
        {missingExtra ? (local.error || local.loading ? <Message error={local.error} loading={local.loading} retry={local.refresh}/> :
          <small role="status">{en?'That extra stop is no longer available.':'Điểm bạn thêm không còn trong danh sách.'}</small>) : adding && !added ? <select autoFocus value="" aria-label={en?'Add a stop':'Thêm điểm dừng'} onChange={e=>{revise([],e.target.value);choose(false)}}>
          <option value="">{en?'Choose another stop':'Chọn thêm một điểm'}</option>
          {nearby.map(p=>{
            const m=distanceTo(p);
            const label=m<1000?m+' m':(m/1000).toLocaleString(en?'en':'vi',{maximumFractionDigits:1})+' km';
            return <option value={p.id} key={p.id}>{p.name}{Number.isFinite(m)?' · '+label+(en?' straight line':' đường thẳng'):''}</option>;
          })}
        </select> : !added && nearby.length>0 && <button type="button" className="tm-inline-action" onClick={()=>choose(true)}>+ {en?'Add a stop':'Thêm điểm dừng'}</button>}
        {(added || adding || missingExtra || order.length>0) && <button className="tm-inline-action" type="button" onClick={reset}>{en?'Reset':'Đặt lại'}</button>}
      </div>}
      <p className="tm-muted"><LockKeyhole size={15} aria-hidden/>{en?'Unsaved · Review the dates before creating your trip.':'Chưa lưu · Bạn có thể đổi ngày trước khi tạo chuyến.'}</p>
      {!missingExtra && <Link replace className="tm-button tm-primary tm-preview-continue" to={verify?'/auth/otp':'/auth'} state={{...state,returnTo:path,planName:stops[0]?.destination,previewOrder:ordered,addedPlaceId:added?.id}}>
        {verify?(en?'Verify email to continue':'Xác minh email để tiếp tục'):(en?'Sign in to continue':'Đăng nhập để tiếp tục')}
      </Link>}
    </Modal>}
  </>;
}

export function PostActions({ item, detail, tools, discussion, stops }: { stops?:CatalogPlace[]; item: Post; detail: boolean; tools?:(node:HTMLElement|null)=>void;discussion?:ReactNode }) {
  const t = useTranslate();
  const [shareResult, setShareResult] = useState<'copied' | 'failed'>();
  const location = useLocation();
  const postUrl = `/posts/${item.id}`;
  const signedIn=useSession(state=>Boolean(state.user));
  const groupShare=signedIn && (!detail || !!discussion);
  const share=<>
      {item.visibility === 'public' && <button className={groupShare?"tm-button":"tm-icon-button tm-post-action-icon"} type="button" aria-label={t("Chia sẻ bài viết")} title={t("Chia sẻ bài viết")} onClick={async () => {
        const url = new URL('/posts/' + item.id, window.location.origin).href;
        try {
          if (navigator.share && matchMedia('(pointer: coarse)').matches) {
            await navigator.share({url});
            return;
          }
          await navigator.clipboard.writeText(url);
          setShareResult('copied');
        } catch (error) {
          if(error instanceof DOMException && error.name==='AbortError') return;
          setShareResult('failed');
        }
      }}><Share2 size={19} />{groupShare && t("Chia sẻ bài viết")}</button>}
      {shareResult === 'failed' && <label className="tm-copy-link">{t("Sao chép liên kết thủ công")}
        <input readOnly value={new URL(postUrl, window.location.origin).href} onFocus={event => event.currentTarget.select()} />
      </label>}
      {shareResult === 'copied' && <span className="tm-muted" role="status">{t("Đã sao chép liên kết")}</span>}
  </>;
  const navigate = useNavigate();
  return (
    <footer ref={tools} className="tm-actions tm-post-actions" aria-label={t("Tương tác bài viết")}>
      <Interaction key={item.id} item={item} shareOptions={groupShare?share:undefined}>
      {!detail && <Link className="tm-icon-button tm-post-action-icon" {...postLink(navigate, location, item.id, undefined, false, 'comment')} aria-label={t("Thảo luận")} title={t("Thảo luận")}>
        <MessageCircle size={20} /><span>{t("Thảo luận")}</span>
      </Link>}
      {discussion}
      {detail && !discussion && <button type="button" className="tm-icon-button tm-post-action-icon" aria-label={t("Viết bình luận")}
        onClick={event => event.currentTarget.closest('.tm-detail-discussion')?.querySelector<HTMLElement>('.tm-discussion-compose textarea, a[href="/auth"]')?.focus()}>
        <MessageCircle size={20} />
      </button>}
      </Interaction>
      {!groupShare && share}
      {stops && <PostPlan compact item={item} stops={stops}/>}
      <SaveButton kind="post" id={item.id} compact marker={detail?undefined:item} />
    </footer>
  );
}

function GuideItinerary({ trip }: { trip: NonNullable<Post['trip']> }) {
  const t = useTranslate();
  const { days, placeCount, costRange } = trip;
  return <>
    <div className="tm-itinerary-summary">
      <span>{days} {t('ngày', days)}</span>
      <span aria-hidden="true">·</span>
      <span>{placeCount} {t("điểm dừng", placeCount)}</span>
      {costRange && <><span aria-hidden="true">·</span><GuideFacts costRange={costRange} compact /></>}
    </div>
  </>;
}

export function ReopenPost({ id, className, missing }: { id: string; className: string; missing?: boolean }) {
  const t = useTranslate();
  const location = useLocation();
  return <Link className={className} to={'/posts/' + id}
    state={{ from: location.pathname + location.search, background: location, photoId: retryPhoto(id) }}>
    {missing && <small role="status">{t("Ảnh không còn khả dụng.")}</small>}
    {t("Mở lại bài viết")}
  </Link>;
}

type CardProps = { currentPhoto?:()=>string|undefined|null; chapterClock?:boolean; onHidden?:(id:string)=>void; placePreview?: 'pending' | 'ready'; menuTarget?:HTMLElement|null; headingTarget?:HTMLElement|null; feedRefresh?:()=>void; leadAlbum?: boolean; viewingPhoto?: boolean; item: Post; places: CatalogPlace[]; detail?: boolean; hideMedia?: boolean };

export function PostCard(props: CardProps) {
  const generation = useSession(state => state.generation);
  const signedIn=useSession(state=>state.verified && !!state.user);
  const key=generation+':'+props.item.id;
  return props.feedRefresh && signedIn && !props.item.canDelete?
    <FeedCard key={key} {...props} refresh={props.feedRefresh}/>:<SessionCard key={key} {...props} />;
}

function FeedCard({refresh,...props}:CardProps & {refresh:()=>void}){
  const t=useTranslate();
  const [previous,hide]=useState<string>();
  const [operationId,renew]=useState(operationKey);
  const change=useMutation(setFeedVisibility);
  const toggle=async()=>{
    const version=await change.run({id:props.item.id,operationId,previous});
    if(!version)return;
    if(previous || version==='refresh')refresh();
    else{recordReturn('hide');hide(version);props.onHidden?.(props.item.id);renew(operationKey());}
  };
  return <>
    {previous?<div className="tm-hidden-feed tm-stack" data-feed-id={props.item.id}>
      <strong role="status">{t('Đã ẩn khỏi bảng tin của bạn.')}</strong>
      <div className="tm-actions">
        <button type="button" disabled={change.pending} className="tm-inline-action" onClick={toggle}>{t('Hoàn tác')}</button>
        <Link to="/settings/privacy#hidden-posts">{t('Bài đã ẩn khỏi bảng tin')}</Link>
      </div>
    </div>:<SessionCard {...props} hideFromFeed={toggle} hiding={change.pending}/>}
    <Message error={change.error} retry={refresh}/>
  </>;
}

// Wrapping depends on glyphs, line breaks and text zoom, not character count.
function PhotoCredit({credit,index,count}:{credit:string;index:number;count:number}){
  const en=useLanguage(s=>s.language==='en');
  const parts=credit.replace(/(?: · |\r?\n)(?:Ảnh đại diện cắt vuông|avatar) 128[×x]128\.?$/iu,'').split(' · ');
  const [source,license,label]=parts.slice(-3);
  // Only link the two known attribution hosts. Do not invent a mapping for legacy albums.
  const commons=(href:string)=>/^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+$/.test(href);
  if(!/^https:\/\/creativecommons\.org\/(licenses|publicdomain)\/\S+$/.test(license))return <p>{credit}</p>;
  const files=parts.slice(1,-3);
  const list=parts.at(-3)==='WebP' && files.length>0 && files.length%2===0 && files.every((text,i)=>i%2?commons(text):!!text);
  const single=parts.at(-4)==='WebP' && commons(source);
  if(!list && !single)return <p>{credit}</p>;
  const links=list?files.filter((_,i)=>i%2===0).map((name,i)=>({name,href:files[i*2+1]})):[{name:'Wikimedia Commons',href:source}];
  const selected=links.length===count && index>=0?links[index]:undefined;
  return <>
    {selected && count>1 && <small>{en?'Photo':'Ảnh'} {index+1} / {count}</small>}
    <dl>
      <dt>{en?'Photographer':'Người chụp'}</dt><dd>{list?parts[0]:parts.slice(0,-4).join(' · ')}</dd>
      <dt>{en?'Source':'Nguồn'}</dt>
      <dd>{(selected?[selected]:links).map(({name,href},i)=>
        <a key={i} href={href} target="_blank" rel="noopener noreferrer">{!selected && links.length>1 && (i+1)+'. '}{name} ↗</a>)}</dd>
      <dt>{en?'License':'Giấy phép'}</dt>
      <dd><a href={license} target="_blank" rel="noopener noreferrer">{label} ↗</a></dd>
    </dl>
    <details><summary>{en?'Technical details':'Kỹ thuật'}</summary>WebP</details>
  </>;
}

function Caption({text, full}:{text:string;full:boolean}) {
  const t=useTranslate();
  const body=useRef<HTMLParagraphElement>(null);
  const [expanded,setExpanded]=useState(full);
  const [clipped,setClipped]=useState(false);
  useLayoutEffect(()=>{
    const el=body.current;
    if (!el || expanded) return;
    // The first observer delivery already contains the laid-out size.
    // Measuring synchronously here forced layout of every newly mounted post.
    const observer=new ResizeObserver(([entry])=>{
      if (entry?.contentRect.height && el.isConnected) setClipped(el.scrollHeight>el.clientHeight+1);
    });
    observer.observe(el);
    return ()=>observer.disconnect();
  },[expanded,text]);
  return <>
    <p ref={body} onFocus={()=>{if (clipped) setExpanded(true)}} className={expanded?'tm-post-body':'tm-post-body tm-clamped'}><TaggedText text={text}/></p>
    {!full && (clipped || expanded) && <button className="tm-text-button tm-caption-toggle" type="button"
      aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{t(expanded?'Thu gọn':'Đọc tiếp')}</button>}
  </>;
}

function SessionCard({ currentPhoto, chapterClock, placePreview, menuTarget, headingTarget, leadAlbum, viewingPhoto, item: initial, places, detail = false, hideMedia = false, hideFromFeed, hiding }: CardProps & {hideFromFeed?:()=>void;hiding?:boolean}) {
  const [editing,setEditing]=useState(false);
  const [explain,setExplain]=useState(false);
  const [report,setReport]=useState(false);
  // A denied file can also mean the reader lost access to the entire post.
  // Unmount all siblings during revalidation, then retry missing files only on request.
  const [check, setCheck] = useState({ revision: 0, missing: [] as string[] });
  const checking = useWorkspace(state => state.checkingPosts.includes(initial.id));
  const paused = useWorkspace(state => state.pausedPosts.includes(initial.id));
  const resuming = useWorkspace(state => state.resumingSlide?.postId === initial.id ? state.resumingSlide.mediaId : undefined);
  const removed = useWorkspace(state => state.withdrawnPosts.includes(initial.id));
  const verify = check.revision > 0 && !removed && !paused;
  const fresh = useResource<Post>(verify ? '/v1/posts/' + initial.id : null, undefined, false, check.revision);
  const item = fresh.data ?? initial;
  const [returnSize] = useState(() =>
    !initial.photoSize && initial.visibility === 'public' && !initial.groupId && initial.mediaIds.length === 1
      ? returningPhotoSize('/v1/posts/' + initial.id + '/media/' + initial.mediaIds[0]) : undefined);
  const [coverSize,setCoverSize]=useState<{id:string;width:number;height:number}>();
  const photoSize = item.photoSize ?? (coverSize?.id === item.mediaIds[0] ? coverSize : undefined) ?? (item.visibility === 'public' && !item.groupId &&
    item.mediaIds[0] === initial.mediaIds[0] ? returnSize : undefined);
  function denied(id: string) {
    // A different photo may already be open in the foreground.
    window.dispatchEvent(new CustomEvent('tripmate:post-media-denied', { detail: { postId: initial.id, mediaId: id } }));
    setCheck(previous => ({ revision: previous.revision + 1, missing: [...previous.missing, id] }));
  }
  const t = useTranslate();
  const [copy, setCopy] = useState(false);
  const [unavailableGuide, setUnavailableGuide] = useState<typeof item.trip>();
  const trip = item.trip === unavailableGuide ? null : item.trip;
  const [adding, setAdding] = useState<StopSource>();
  const caption = photoCaption(item);
  const [creditIndex,showCredit]=useState<number>();
  const english=useLanguage(s=>s.language==='en');
  const infoLabel=english?'Photo details':'Chi tiết ảnh';
  const tagged = item.placeIds.flatMap(id => places.filter(place => place.id === id));
  const showPlan = !item.trip && tagged.length > 0 && tagged.length === item.placeIds.length && tagged.length <= 8;
  const canPlan = showPlan && (detail || tagged.length > 1);
  const locationName = item.location?.trim();
  const distinctLocation = locationName && !tagged.some(place => place.name.trim().toLocaleLowerCase('vi') === locationName.toLocaleLowerCase('vi'));
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Keep the same link and focus while the public directory resolves.
  const singleId = !detail && item.placeIds.length === 1 ? item.placeIds[0] : undefined;
  const postcard=!!placePreview && !!singleId && !item.mediaIds.length && !item.trip && !item.sequence && !item.purpose && !item.location?.trim();
  const onlyPlace = singleId ? { id: singleId, name: tagged[0] ? placeLabel(tagged[0], places) : t('Địa điểm') } : undefined;

  const navigate = useNavigate();
  const deletion = useMutation(async () => {
    const receipt = await api<{ ok: boolean }>('/v1/posts/' + item.id, { method: 'DELETE' });
    if (receipt?.ok !== true) throw new Error('Không thể xác minh kết quả xóa bài.');
    return receipt;
  });
  const user = useSession(state => state.verified ? state.user : null);
  const location = useLocation();
  // The authenticated detail already identifies the owner by UID (canDelete).
  // Read the author's current follow state directly, even after a handle change.
  const person = useResource<z.infer<typeof profileView>>(detail && user && !item.canDelete
    ? '/v1/profiles/' + item.author.handle : null);
  const follow = useFollow(item.author.handle, !!person.data?.following);

  // Fetch an album just ahead of the reader. Native lazy loading
  // on the blob URL alone cannot defer the authenticated network requests.
  // Once admitted, keep readers mounted across scrolling and detail overlays.
  const [admitted, setAdmitted] = useState(() => detail || typeof IntersectionObserver === 'undefined');
  const [onEntry, setOnEntry] = useState(false);
  // The feed carousel has a single visible slide even on wide screens.
  const carousel = leadAlbum !== undefined && item.kind === 'photo' && item.mediaIds.length > 1;
  const [slide,setSlide]=useState(0);
  const [turnedStamp,turnStamp]=useState<string>();
  const album = useRef<HTMLDivElement>(null);
  const [failedSlides,setFailedSlides]=useState<string[]>([]);
  const [retries,retry]=useState<Record<string,number>>({});
  const currentSlide=item.mediaIds[slide];
  const showRetry=leadAlbum!==undefined && failedSlides.includes(currentSlide) && !check.missing.includes(currentSlide);
  const destination=placePreview && onlyPlace && item.kind==='photo' && !hideMedia &&
    currentSlide && !showRetry && !check.missing.includes(currentSlide) ? tagged[0] : undefined;
  const turned=!!destination && destination.id===turnedStamp;
  // For a photo with a single pin, keep the matching region on the back of
  // the photo. A different address keeps its own add-to-trip action.
  const region=distinctLocation && ((!detail && destination && showPlan) || (!user && (destination || (detail && !item.sequence && tagged.length===1)))) &&
    locationName.toLocaleLowerCase('vi')===tagged[0].destination.trim().toLocaleLowerCase('vi') ? locationName : undefined;
  const firstRow = !carousel && item.mediaIds.length === 4 ? 2 : 1;
  const [waitingTile, setWaitingTile] = useState<Element | 'visible' | { ahead: Element }>();
  const [requestedTile, setRequestedTile] = useState<string>();
  useLayoutEffect(()=>{
    if(!companionEnabled || !carousel || !admitted || !album.current || removed || paused || checking || (verify && !fresh.data))return;
    const state=useWorkspace.getState(),saved=state.placePhotoReturn;
    if(!saved || saved.entry!==location.key || saved.post!==item.id)return;
    state.update('placePhotoReturn',null);
    // Restore only a link from the newly authorized album. Never replay
    // a URL, a blob or an ordinal that could now belong to another photo.
    const index=item.mediaIds.indexOf(saved.media);
    const strip=album.current,tile=strip.children[index];
    if(index<1 || !(tile instanceof HTMLAnchorElement) || tile.dataset.slideId!==saved.media)return;
    setWaitingTile(undefined);
    strip.scrollTo({left:tile.offsetLeft-(strip.children[0] as HTMLElement).offsetLeft,behavior:'instant'});
    setSlide(index);
  },[admitted,carousel,checking,removed,paused,verify,fresh.data,item.id,item.mediaIds,location.key]);
  const releaseTiles = waitingTile ? () => setWaitingTile(undefined) : undefined;
  const restricted = item.visibility !== 'public' || !!item.groupId;
  const multipleRows = item.mediaIds.length >= 3 && item.mediaIds.length <= 5;
  useEffect(() => {
    // While this album covers the feed, let the viewer start any requested
    // slide. A smaller cover can finish first, but releasing the other
    // tiles then would split bandwidth with the photo the reader tapped.
    if (!waitingTile) return;
    if (viewingPhoto) {
      // A swipe can finish before the cover. Release the feed readers
      // before the viewer considers prefetching the following slide.
      const ready = (event: Event) => {
        if ((event as CustomEvent<string>).detail === item.id) setWaitingTile(undefined);
      };
      window.addEventListener('tripmate:slide-ready', ready);
      return () => window.removeEventListener('tripmate:slide-ready', ready);
    }
    // Release on scroll, rotation or a layout shift. A stalled cover must
    // never hold the smaller photos indefinitely, even without intersection events.
    const release = () => setWaitingTile(undefined);
    // A nearby album has already started its first row. Start the rest
    // just before the grid enters the viewport, even on a layout shift.
    const ahead = waitingTile !== 'visible' && 'ahead' in waitingTile;
    const observer = waitingTile === 'visible' ? undefined : new IntersectionObserver(entries => {
      const last = entries.at(-1);
      if (ahead ? last?.isIntersecting : (last?.intersectionRatio ?? 0) >= 0.5) release();
    }, ahead ? { rootMargin: '96px 0px' } : { threshold: 0.5 });
    if (waitingTile === 'visible') {
      window.addEventListener('scroll', release, { passive: true });
      window.addEventListener('resize', release);
    } else observer?.observe(ahead ? waitingTile.ahead : waitingTile);
    const timer = window.setTimeout(release, ahead ? 6000 : 650);
    return () => {
      window.removeEventListener('scroll', release);
      window.removeEventListener('resize', release);
      observer?.disconnect();
      window.clearTimeout(timer);
    };
  }, [waitingTile, viewingPhoto, item.id]);
  const observeAlbum = useCallback((grid: HTMLDivElement | null) => {
    album.current=grid;
    if (!grid || admitted) return;
    let timer: number | undefined;
    const admit = (initial: boolean) => {
      setOnEntry(initial);
      // On a slow connection even a visible second row can split the
      // transfer five ways. Give the top row the same bounded head start
      // until decode, interaction or timeout. Unknown networks stay eager.
      if (carousel && grid.children[1]) {
        // Release siblings on cover decode, horizontal scroll, keyboard focus,
        // or the existing timeout. Keep an explicitly requested slide eligible.
        setWaitingTile({ahead:grid.children[1]});
      } else if (leadAlbum === false && multipleRows && window.innerWidth <= 480) {
        // A sliver of the next album may already be visible on entry.
        // Start its cover, but let offscreen rows wait for decode or approach.
        const ahead = initial ? grid.children[firstRow] : grid;
        if (ahead && ahead.getBoundingClientRect().top > window.innerHeight + 96) {
          setWaitingTile({ahead});
        }
      } else if (initial && leadAlbum && multipleRows && window.innerWidth <= 480) {
        const tile = grid.children[firstRow];
        const next = tile?.getBoundingClientRect();
        const network = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
        if (next && next.top + next.height / 2 >= window.innerHeight) setWaitingTile(tile);
        else if (next && ['slow-2g','2g','3g'].includes(network?.effectiveType ?? '')) setWaitingTile('visible');
      }
      setAdmitted(true);
    };
    // A sliver behind the floating phone navigation is not a visible
    // second cover. Scroll, focus or a layout change can still admit it.
    const bottomInset = leadAlbum === false && window.innerWidth <= 480 ? 48 : 0;
    const release = observeApproach(grid, when => {
      window.clearTimeout(timer);
      admit(when === 'initial' && window.scrollY < 2);
    }, '640px 0px', true, bottomInset,
       user && !restricted && leadAlbum!==undefined && !detail && location.pathname==='/community' ? 'covers' : undefined);
    // Intersection delivery may stall with the browser's frame clock.
    // Check only the leading album once in the next task, after layout
    // effects restore the reading anchor. Let an earlier observer win.
    if (leadAlbum) {
      timer = window.setTimeout(() => {
        if (!grid.isConnected || document.hidden || window.scrollY >= 2 ||
            window.location.pathname !== '/community' || document.querySelector('dialog[open]')) return;
        const box = grid.getBoundingClientRect();
        if (!box.width || !box.height || box.top >= window.innerHeight || box.bottom <= 0 ||
            box.left >= window.innerWidth || box.right <= 0) return;
        release();
        admit(true);
      }, 0);
    }
    return () => {
      window.clearTimeout(timer);
      release();
    };
  }, [admitted, leadAlbum, multipleRows, firstRow, carousel, restricted, user, detail, location.pathname]);

  if (!detail && paused && !removed) return <ReopenPost id={item.id} className="tm-inline-action" />;
  if (removed) return <p role="status" className="tm-muted tm-withdrawn-post">{t("Bài viết không còn khả dụng.")}</p>;
  if (verify && !fresh.data) return <Message error={fresh.error} loading={fresh.loading} retry={fresh.refresh} />;
  async function remove() {
    if (!item.canDelete || !user || !(await deletion.run(undefined))) return;
    useWorkspace.setState(state => ({ withdrawnPosts: [...state.withdrawnPosts, item.id] }));
    if (detail) {
      if (location.state?.background && window.history.state?.idx > 0) navigate(-1);
      else navigate(location.state?.from ?? '/community', { replace: true });
    }
  }
  const menu=<ActionMenu className="tm-post-menu" label={t("Tùy chọn bài viết")} trigger={<Ellipsis size={19} />}>
    {!detail && <Link {...postLink(navigate, location, item.id)}>{t("Mở bài viết")}</Link>}
    <Link to={`/u/${item.author.handle}`}>{t("Xem hồ sơ")}</Link>
    {caption.credit && <button type="button" aria-haspopup="dialog" onClick={()=>{
      const photo=currentPhoto?.();
      showCredit(photo?item.mediaIds.indexOf(photo):carousel?slide:0);
    }}>{infoLabel}</button>}
    {!detail && initial.feedHint && <button type="button" onClick={()=>setExplain(true)}>{t('Vì sao có bài này?')}</button>}
    {hideFromFeed && <button type="button" disabled={hiding} onClick={hideFromFeed}>{initial.feedHint?<span>{t('Không quan tâm')}<small className="tm-feed-hide-copy">{t('Ẩn khỏi bảng tin của tôi')}</small></span>:t('Ẩn khỏi bảng tin của tôi')}</button>}
    {user && !item.canDelete?<button type="button" onClick={()=>setReport(true)}>{t('Báo cáo bài viết')}</button>:
      !user && <Link to={'/settings/privacy?post=' + encodeURIComponent(item.id) + '#reports'}>{t("Báo cáo bài viết")}</Link>}
    {user && item.canDelete && <button type="button" onClick={()=>setEditing(true)}>{t('Chỉnh sửa bài viết')}</button>}
    {user && item.canDelete && <button type="button" className="tm-danger-action" onClick={() => setConfirmDelete(true)}>
      <Trash2 size={17} aria-hidden="true" />{t("Xóa bài viết")}
    </button>}
  </ActionMenu>;
  const heading=<header className="tm-post-heading">
      <PostByline chapterClock={chapterClock} item={item} place={onlyPlace} postcard={postcard || !!destination || !!region || (!onlyPlace && !!distinctLocation)} />
      {person.data && <button type="button" className="tm-button tm-post-follow" disabled={follow.pending}
        aria-label={person.data.following ? t("Bỏ theo dõi") : t("Theo dõi")} title={person.data.following ? t("Bỏ theo dõi") : t("Theo dõi")}
        onClick={() => void follow.run(undefined)}>
        {person.data.following ? <UserCheck size={19} /> : t("Theo dõi")}
      </button>}
      {menuTarget?createPortal(menu,menuTarget):menu}
      {editing && user && item.canDelete && <EditPost names={item.placeIds.map(id=>tagged.find(place=>place.id===id)?.name)} item={item} labels={audiences} close={()=>setEditing(false)}/>}
      {explain && initial.feedHint && <Modal title={t('Vì sao có bài này?')} close={()=>setExplain(false)}>
        <div className="tm-stack">
          <p>{initial.feedHint==='interest'?(useLanguage.getState().language==='en'?'Related to topics you chose to personalize in Community.':'Cùng chủ đề với những bài bạn quan tâm trong Cộng đồng.'):t(initial.feedHint==='saved'?'Bài viết nhắc đến một địa điểm bạn đã lưu.':initial.feedHint==='following'?'Bạn đang theo dõi tác giả này.':initial.feedHint==='variety'?'Thêm một nơi khác để bạn khám phá.':initial.feedHint==='experience'?'Bài viết có cẩm nang hoặc trải nghiệm gắn với địa điểm.':'Bài viết nằm trong nhóm nội dung gần đây bạn có thể xem.')}</p>
          <small>{t('TripMate cân nhắc độ mới và thay đổi tác giả, địa điểm để giảm lặp. Lịch và dấu ghé riêng không tham gia xếp hạng.')}</small>
          {user && <details className="tm-topic-sheet">
            <summary>{useLanguage.getState().language==='en'?'Adjust recommendations':'Chỉnh chủ đề gợi ý'}</summary>
            <CommunityLearning compact/>
          </details>}
          <button className="tm-button" onClick={()=>setExplain(false)}>{t('Đóng')}</button>
        </div>
      </Modal>}
      {report && user && !item.canDelete && <ReportPost id={item.id} handle={item.author.handle} close={()=>setReport(false)}/>}
      {confirmDelete && item.canDelete && user && <ConfirmRemoval title={t("Xóa bài viết?")} keep={t("Hủy")} label={t("Xóa bài viết")}
        pending={deletion.pending} error={deletion.error} cancel={() => setConfirmDelete(false)} confirm={remove}>
        {t("Mọi người sẽ không còn thấy bài viết, ảnh và bình luận. Không thể hoàn tác.")}
      </ConfirmRemoval>}
    </header>;
  const feedMedia = leadAlbum !== undefined && !detail;
  function moveSlide(index:number) {
    const strip = album.current;
    const tile = strip?.children[index];
    if (!strip || !(tile instanceof HTMLElement)) return;
    setWaitingTile(undefined);
    strip.scrollTo({ left:tile.offsetLeft-(strip.children[0] as HTMLElement).offsetLeft,
      behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth' });
  }
  return <article
    inert={!detail && checking} aria-busy={!detail && checking || undefined}
    data-checking={!detail && checking ? t("Đang kiểm tra…") : undefined}
    className={detail ? 'tm-post-content' : 'tm-card tm-post'} data-feed-id={detail ? undefined : item.id} data-component="social-post" data-kind={item.kind}
    data-note={!trip && !postcard && !item.mediaIds.length && !item.sequence && caption.text ? (caption.text.length<=105?'short':'long') : undefined}>
    {headingTarget ? createPortal(heading,headingTarget) : heading}
    <Message error={follow.error} />
    <ExperienceNote value={item.experience}/>
    {(!detail || item.purpose!=='question') && <PostEstimate value={item.estimate}/>}
    {item.sharedVisit && <small className="tm-visit-declaration">{t('Tác giả chia sẻ đã ghé')}</small>}
    {item.purpose && <div className="tm-post-intent">
      <strong>{t(item.purpose==='review' ? 'Kể trải nghiệm' : 'Hỏi đáp')}</strong>
      {!detail && item.purpose==='question' && <Link {...postLink(navigate, location, item.id, undefined, false, 'suggest')}>
        <MapPin size={16} aria-hidden="true"/>{t('Gợi ý địa điểm')}
      </Link>}
      {!detail && item.purpose==='review' && onlyPlace && <Link to={'/places/'+onlyPlace.id} state={{fromPostId:item.id}}>
        <MapPin size={16} aria-hidden="true"/>{t('Xem địa điểm')}
      </Link>}
    </div>}
    {adding && createPortal(<AddPlaceToTrip placeOrigin={{postId:item.id}} place={adding} close={() => setAdding(undefined)} />, document.body)}
    {caption.text && <Caption text={caption.text}
      full={detail && !item.mediaIds.length}/>}
    {detail && item.purpose==='question' && <>
      <PostEstimate value={item.estimate}/>
      {user && <QuestionWatch key={item.id} id={item.id}/>}
    </>}
    {postcard && onlyPlace && <PlacePostcard {...onlyPlace} place={tagged[0]} pending={placePreview==='pending'} postId={item.id}/>}
    {detail && item.purpose==='question' && tagged.length>=2 &&
      <QuestionComparison key={JSON.stringify([item.id,item.revision,tagged.map(place=>place.id)])} postId={item.id} places={tagged}/>}
    {caption.credit && creditIndex!==undefined && !checking && !paused &&
      <Modal title={infoLabel} className="tm-photo-details" sheet close={()=>showCredit(undefined)}>
        <PhotoCredit credit={caption.credit} index={creditIndex} count={item.mediaIds.length}/>
      </Modal>}
    {distinctLocation && !region && (user ? <button type="button" className="tm-inline-action tm-location" aria-haspopup="dialog"
      onClick={() => setAdding({ name: locationName, destination: locationName })}><CalendarPlus size={16}/>{item.location}{!detail && leadAlbum!==undefined && <span> · {t("Thêm vào chuyến đi")}</span>}</button>
      : <a className="tm-inline-action tm-location" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(locationName)} aria-label={t("Tìm trên bản đồ")+" · "+locationName} target="_blank" rel="noreferrer"><Search size={15}/>{item.location}</a>)}
    {item.sequence && <>
      <SequenceSummary value={item.sequence} compact={!detail} names={item.placeIds.map(id=>tagged.find(place=>place.id===id)?.name)}
        row={(id,label)=>{
          const place=tagged.find(entry=>entry.id===id);
          if(!place)return label;
          return <div className="tm-sequence-row">
            <Link to={'/places/'+id} state={{fromPostId:item.id,viaDetail:detail}}>{label}</Link>
            {user && detail && <>
              <SaveButton compact kind="place" id={id} context={place.name}/>
              <button type="button" className="tm-icon-button" aria-label={t('Thêm vào lịch')+' · '+place.name}
                aria-haspopup="dialog" onClick={()=>setAdding(place)}><CalendarPlus size={19}/></button>
            </>}
          </div>;
        }}/>
    </>}
    {detail && !item.sequence && tagged.map(place => tagged.length===1 ?
      <ReaderDestination key={place.id} place={place} name={placeLabel(place,places)} postId={item.id} region={region} add={user?()=>setAdding(place):undefined}/>
      : <div className="tm-post-stop" key={place.id}>
      <Link to={'/places/' + place.id} state={{ fromPostId: item.id, viaDetail: true }}><MapPin size={17} aria-hidden="true"/>{placeLabel(place, places)}</Link>
      {user && <button type="button" aria-label={t('Thêm vào lịch') + ' · ' + placeLabel(place, places)} aria-haspopup="dialog"
        onClick={() => setAdding(place)}><CalendarPlus size={17} aria-hidden="true"/>{t("Thêm vào lịch")}</button>}
    </div>)}
    {!hideMedia && item.mediaIds.length > 0 && <div className={carousel?'tm-album-stage':'tm-single-stage'} data-stamped={destination ? 'true':undefined}
      onClickCapture={companionEnabled && carousel && destination ? event=>{
        if(!currentSlide || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          !(event.target instanceof Element) || !event.target.closest('.tm-feed-destination a[href^="/places/"]'))return;
        useWorkspace.getState().update('placePhotoReturn',{entry:location.key,post:item.id,media:currentSlide});
      }:undefined}>
    <div ref={observeAlbum} inert={turned} onKeyDown={carousel ? event=>{
      if(event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || !['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();
      const index=Array.from(event.currentTarget.children).indexOf(event.target as Element)+(event.key==='ArrowRight'?1:-1);
      const link=event.currentTarget.children[index];
      if(link instanceof HTMLAnchorElement){link.focus({preventScroll:true});moveSlide(index)}
    }:undefined} onFocusCapture={event => {
      setAdmitted(true);
      // Keyboard navigation reveals the row. A touch may focus before click,
      // but only the requested tile should compete with the cover.
      if (!event.target.matches(':focus-visible')) return;
      const tiles = event.currentTarget.children;
      if (!tiles[0]?.contains(event.target) && !(firstRow === 2 && tiles[1]?.contains(event.target))) setWaitingTile(undefined);
    }} onScroll={carousel ? event=>{
      const el=event.currentTarget;
      const step=el.children[1] instanceof HTMLElement ? Math.abs(el.children[1].offsetLeft-(el.children[0] as HTMLElement).offsetLeft) : 0;
      if(step)setSlide(Math.max(0,Math.min(item.mediaIds.length-1,Math.round(el.scrollLeft/step))));
    }:undefined} className="tm-media-grid tm-photo-story" data-count={item.mediaIds.length} data-lead-album={leadAlbum || undefined}
      onLoadCapture={!photoSize && leadAlbum!==undefined ? event=>{
        // Albums and older posts may lack dimensions. Keep one frame for the
        // whole strip so swiping never pushes the actions out of reach.
        const img=event.target;
        if(img instanceof HTMLImageElement && img.parentElement===event.currentTarget.firstElementChild && img.naturalHeight){
          setCoverSize({id:item.mediaIds[0],width:img.naturalWidth,height:img.naturalHeight});
        }
      }:undefined}
      style={photoSize ? {
        '--tm-photo-ratio': photoSize.width + ' / ' + photoSize.height,
        '--tm-photo-scale': photoSize.width / photoSize.height,
      } as CSSProperties : undefined}>
      {item.mediaIds.map((id, index) => check.missing.includes(id) ? <span key={id} className="tm-photo-status tm-photo-retry">
        <span role="status">{t("Ảnh không còn khả dụng.")}</span>
        <button type="button" className="tm-inline-action" onClick={() =>
          setCheck(previous => ({ ...previous, missing: previous.missing.filter(value => value !== id) }))}>{t("Tải lại ảnh")}</button>
      </span> : <Link key={id} data-slide-id={id} data-album-size={carousel ? (index+1)+"/"+item.mediaIds.length : index===0 && item.mediaIds.length>1 ? item.mediaIds.length : undefined} onClickCapture={waitingTile && index >= firstRow ? event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        // Restricted transfers can only be joined through this exact tile's
        // mounted indicator. Register it before the link starts authorization.
        if (restricted) flushSync(() => setRequestedTile(id));
        else setRequestedTile(id);
      } : undefined} {...postLink(navigate, location, item.id, id, restricted)} aria-label={t('Xem') + ' ' + photoLabel(item, index, t)}>
        {admitted && (resuming ? id === resuming : !waitingTile || index < firstRow || requestedTile === id) ? <PrivatePhoto
          key={retries[id]??0}
          ambient={feedMedia && (carousel || Boolean(photoSize && photoSize.width < photoSize.height))}
          onReady={()=>{
            if (!viewingPhoto) releaseTiles?.();
            if (failedSlides.includes(id)) setFailedSlides(list=>list.filter(key=>key!==id));
          }}
          onUnavailable={()=>{
            if (!viewingPhoto) releaseTiles?.();
            if (leadAlbum!==undefined) setFailedSlides(list=>list.includes(id)?list:[...list,id]);
          }}
          feedEntry={feedMedia && index===0 && !restricted ? item : undefined}
          feedPriority={leadAlbum === undefined ? undefined : !onEntry ? 'auto' : leadAlbum && (index === 0 || (waitingTile && (index < firstRow || requestedTile === id))) ? 'high' : 'low'}
          onDenied={() => denied(id)} publicPost={!restricted} path={`/v1/posts/${item.id}/media/${id}`} alt={photoLabel(item, index, t)} /> : <span className="tm-photo-status" aria-hidden="true" />}
      </Link>)}
    </div>
    {carousel && !turned && <div className="tm-album-step">
      <button type="button" aria-label={t("Ảnh trước")} disabled={slide===0} onClick={()=>moveSlide(slide-1)}><ChevronLeft size={19}/></button>
      <button type="button" aria-label={t("Ảnh tiếp theo")} disabled={slide>=item.mediaIds.length-1} onClick={()=>moveSlide(slide+1)}><ChevronRight size={19}/></button>
    </div>}
    {destination && onlyPlace && <FeedDestination place={destination} postId={item.id} name={onlyPlace.name} region={region}
      turned={turned} turn={next=>turnStamp(next?destination.id:undefined)} add={user?setAdding:undefined}/>}
    </div>}
    {showRetry && !hideMedia && <button type="button" className="tm-inline-action tm-retry-slide"
      onClick={()=>{
        // Keep the original link available to open the full viewer. Retry
        // only this failed slide with a fresh authorization check.
        const origin=album.current?.children[slide];
        if(origin instanceof HTMLAnchorElement)origin.focus({preventScroll:true});
        setFailedSlides(list=>list.filter(key=>key!==currentSlide));
        retry(counts=>({...counts,[currentSlide]:(counts[currentSlide]??0)+1}));
      }}>{t('Tải lại ảnh')}</button>}
    {carousel && !hideMedia && <div className="tm-album-progress" aria-hidden="true">
      {item.mediaIds.map((id,index)=><i key={id} data-active={index===slide}/>)}
    </div>}
    {trip && <GuideAttachment inFeed={!detail && leadAlbum !== undefined} title={trip.title} cover={trip.cover} facts={<GuideItinerary trip={trip} />}>
        <div className="tm-actions">
          <Link className="tm-button" state={{fromPost:true}} to={`/guides/${trip.id}?version=${trip.version}`+
            (item.placeIds.length===1?'&place='+encodeURIComponent(item.placeIds[0]):'')}>{t("Xem lịch trình")}</Link>
          {detail && (user ? <button className="tm-button tm-primary" type="button" onClick={() => setCopy(true)}>{t("Tạo chuyến riêng")}</button>
            : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: location.pathname }}>{t("Tạo chuyến riêng")}</Link>)}
        </div>
    </GuideAttachment>}
    {item.kind === 'trip' && !trip && <Empty>{t("Lịch trình này hiện không khả dụng.")}</Empty>}
    {canPlan && <div className="tm-post-route">
      {!detail && !item.sequence && <div>{tagged.map(place => <Link to={'/places/' + place.id} key={place.id} state={{fromPostId:item.id}}>
        {placeLabel(place, places)}
      </Link>)}</div>}
      <PostPlan item={item} stops={tagged} detail={detail}/>
    </div>}
    {!detail && !item.sequence && !onlyPlace && !canPlan && (placePreview==='pending' && item.placeIds.length>1 ?
      <div className="tm-post-route tm-route-loading" aria-busy="true">
        <span className="sr-only">{t('Đang tải…')}</span>
        <div aria-hidden="true"><i/><i/></div>
        <i aria-hidden="true"/>
      </div> : <PlaceTags ids={item.placeIds} places={places} postId={item.id} />)}
    {!detail && <PostActions item={item} detail={false} stops={showPlan && !canPlan?tagged:undefined}/>}
    {copy && trip && <GuideCopyDialog guide={trip} onUnavailable={() => { setUnavailableGuide(trip); setCopy(false); }} close={() => setCopy(false)} />}
  </article>;
}
