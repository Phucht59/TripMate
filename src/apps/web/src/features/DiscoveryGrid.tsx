import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BookOpen, Camera, MapPin } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import type { guideDetail } from '@tripmate/api-contract/social';
import { type Post, photoCaption, audiences } from './PostCard';
import { useNearTile } from '@/lib/useNearTile';
import { useTranslate } from '@/lib/language';
import { postLink } from '@/lib/postOpen';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

type Guide = z.infer<typeof guideDetail>;
type Item = {kind:'place'; value:CatalogPlace} | {kind:'post'; value:Post} | {kind:'guide'; value:Guide};
type Props = {places:CatalogPlace[]; guides:Guide[]; posts:Post[]; pin?:string; focusPin:(id:string)=>void;
  add?:(place:CatalogPlace)=>void; searching:boolean; reloadPosts:()=>void};

function arrange({places,guides,posts,searching}:Props) {
  const cards:Item[] = [];
  // Mix only already-authorized results. Keep non-photo posts readable.
  const photos = posts.filter(post=>post.mediaIds.length);
  let p=0,g=0,a=0;
  while (p<places.length || g<guides.length || a<photos.length) {
    if (p<places.length) cards.push({kind:'place',value:places[p++]});
    if (a<photos.length) cards.push({kind:'post',value:photos[a++]});
    if (!searching && p<places.length) cards.push({kind:'place',value:places[p++]});
    if (g<guides.length) cards.push({kind:'guide',value:guides[g++]});
  }
  for (const value of posts) if (!value.mediaIds.length) cards.push({kind:'post',value});
  return cards;
}

export function DiscoveryGrid(props:Props) {
  const cards = arrange(props);
  const covers = new Set(props.places.map(place=>place.photo));
  if (!cards.length) return null;
  const single=props.places.length===1 && props.searching;
  return <div className="tm-moments" data-single={single} data-count={Math.min(3,cards.length)}>
    {cards.map((card,index)=>{
      const cover = card.kind==='guide' ? card.value.cover : null;
      const unique = cover && !covers.has(cover) ? cover : undefined;
      if (unique) covers.add(unique);
      return <Moment key={card.kind+':'+card.value.id} card={card} cover={unique} index={index}
        active={props.pin===card.value.id} add={single ? props.add : undefined} focus={props.focusPin} denied={props.reloadPosts}/>;
    })}
  </div>;
}

function Moment({card,index,active,focus,denied,cover,add}:{
  card:Item;index:number;active:boolean;focus:(id:string)=>void;denied:()=>void;cover?:string;add?:(place:CatalogPlace)=>void;
}) {
  const t = useTranslate();
  const navigate=useNavigate();
  const location=useLocation();
  const post=card.kind==='post'?card.value:null;
  const guide=card.kind==='guide'?card.value:null;
  const place=card.kind==='place'?card.value:null;
  const id=card.value.id;
  const media=post?.mediaIds[0];
  const {tile,visible}=useNearTile(!!media);
  const [failed,setFailed]=useState('');
  const photo=place?.photo || cover;
  const showPhoto=!!photo && failed!==photo;
  const by=guide?.author ?? post?.author;
  const label=place?.name || guide?.title || (post && photoCaption(post).text) || post?.location || t('Bài viết');
  const scope=post && (post.groupId || post.visibility!=='public')
    ? ' · '+t(post.groupId ? 'Nhóm kín' : audiences[post.visibility]) : '';
  const Icon=place ? MapPin : guide ? BookOpen : Camera;
  const link=post ? postLink(navigate,location,id,undefined,post.visibility!=='public'||!!post.groupId) :
    {to:(place?'/places/':'/guides/')+id,state:{fromExplore:true}};
  const content=useRef<HTMLDivElement>(null);
  // The grid follows DOM and keyboard order. Measure the inner box only:
  // changing the outer row span must not retrigger its own observation.
  useLayoutEffect(()=>{
    const node=content.current;
    if (!node) return;
    const size=()=>node.parentElement?.style.setProperty('grid-row-end','span '+Math.ceil((node.getBoundingClientRect().height+20)/4));
    size();
    const observer=new ResizeObserver(size);
    observer.observe(node);
    return ()=>observer.disconnect();
  },[]);
  return <article className="tm-moment" data-feed-id={post?.id} data-kind={card.kind} data-selected={active}
    style={{'--crop':[0.83,1.16,0.92,0.78,1.04,1.26,0.85][index%7]} as CSSProperties}>
    <div ref={content}>
      <Link ref={tile} {...link} aria-label={label+' · '+(place?.destination || by?.displayName || by?.handle || '')+scope}>
        <div className="tm-moment-photo" data-text={!media && !showPhoto}>
          {media && post ? visible && <PrivatePhoto path={'/v1/posts/'+id+'/media/'+media}
            onDenied={denied} publicPost={post.visibility==='public' && !post.groupId} alt={post.photoDescriptions?.[0] ?? ''}/> :
            showPhoto ? <img src={photo} alt="" loading={index<5?'eager':'lazy'} onError={()=>setFailed(photo)}/> :
              <><Icon size={22}/><strong>{label}</strong></>}
          {guide && showPhoto && <span><BookOpen size={14}/>{t('Cẩm nang')}</span>}
        </div>
        {(media || showPhoto) && <strong>{label}</strong>}
        {guide?.costRange && <GuideFacts costRange={guide.costRange} compact />}
        <small><Icon size={14}/>{place ? place.destination : (guide ? t('Cẩm nang')+' · ' : '')+(by?.displayName || '@'+by?.handle)+scope}</small>
      </Link>
      {place && add && <button type="button" className="tm-button tm-primary" onClick={()=>add(place)}>{t('Thêm vào chuyến đi')}</button>}
      <div className="tm-moment-actions">
        <SaveButton compact kind={card.kind} id={id}/>
        {place && hasCoordinates(place.coordinates) && <button type="button" onClick={()=>focus(id)}
          aria-label={t('Xem trên bản đồ')+' · '+label} aria-pressed={active}><MapPin size={18}/></button>}
      </div>
    </div>
  </article>;
}
