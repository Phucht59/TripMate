import './place-reader.css';
import {ExperienceNote} from './PostExperience';
import {PostEstimate} from './PostEstimate';
import {useWorkspace} from '@/state/workspace';
import {useReadingReturn} from './useReadingReturn';
import { useNearTile } from '@/lib/useNearTile';
import { useLayoutEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { Avatar } from '@/components/tripmate/Avatar';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { Message } from '@/components/tripmate/Controls';
import { SaveButton } from '@/components/tripmate/SaveButton';
import { useResource, endpoint } from '@/lib/api';
import { usePageHidden, useDisconnected } from '@/lib/pageVisibility';
import { useTranslate } from '@/lib/language';
import { postLink } from '@/lib/postOpen';
import { useFeedVisibilitySignal } from '@/lib/feedVisibility';
import { PostActions, elapsed, photoLabel, type Post } from './PostCard';
import { TaggedText } from './PostInteraction';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

export function storyUrl(post:Post, placeId=post.placeIds.length===1?post.placeIds[0]:undefined, photoId?:string){
  return endpoint(placeId?'/places/'+placeId:'/explore/read',{post:post.id,photo:photoId});
}

function StoryFrame({item,index,placeId,denied}:{item:Post;index:number;placeId:string;denied:()=>void}){
  const t=useTranslate();
  const {tile,visible}=useNearTile(true);
  const id=item.mediaIds[index];
  const alt=photoLabel(item,index,t);
  return <Link className="tm-story-frame" ref={tile} to={storyUrl(item,placeId,id)} state={{viaOverview:true}} aria-label={alt}>
    {visible && <PrivatePhoto path={'/v1/posts/'+item.id+'/media/'+id} alt={alt} publicPost={item.visibility==='public' && !item.groupId} onDenied={denied}/>}
  </Link>;
}

function ReplyPreview({item}:{item:Post}){
  const {tile,visible}=useNearTile<HTMLDivElement>(true);
  const hidden=usePageHidden();
  const offline=useDisconnected();
  const navigate=useNavigate();
  const location=useLocation();
  const path='/v1/posts/'+item.id+'/comments?preview=1';
  const preview=useResource<{items:{body:string;author:{handle:string}}[]}>(visible && !hidden && !offline?path:null,undefined,false,0,()=>path);
  const reply=preview.data?.items.find(row=>row.body.trim() && row.author.handle!==item.author.handle);
  return <div ref={tile}>{reply && <Link className="tm-reply-preview" {...postLink(navigate,location,item.id,undefined,item.visibility!=='public')}>
    <strong>@{reply.author.handle}</strong> {reply.body}
  </Link>}</div>;
}

export function StoryLink({item,placeId,frames=0,denied,reply}:{item:Post;placeId:string;frames?:number;denied:()=>void;reply?:boolean}){
  const t=useTranslate();
  const {handle,displayName}=item.author;
  return <article className="tm-story-teaser" data-feed-id={item.id}>
    <Link to={'/u/'+handle} className="tm-story-person"><Avatar handle={handle} name={displayName}/>
      <span>{displayName || '@'+handle}</span><small>{elapsed(item.createdAt)}</small></Link>
    <ExperienceNote value={item.experience}/>
    <PostEstimate value={item.estimate}/>
    {item.sharedVisit===placeId && <small className="tm-visit-declaration">{t('Tác giả chia sẻ đã ghé')}</small>}
    {!!frames && !!item.mediaIds.length && <div className="tm-story-frames" data-lead={frames===1}>
      {item.mediaIds.slice(0,frames).map((id,index)=><StoryFrame key={id} item={item} index={index} placeId={placeId} denied={denied}/>)}
    </div>}
    <Link to={storyUrl(item,placeId)} state={{viaOverview:true}} className="tm-story-excerpt">
      <span>{item.body || item.photoDescriptions?.find(Boolean) || t('Xem ảnh')}</span><ArrowRight size={20}/>
    </Link>
    {reply && <ReplyPreview item={item}/>}
  </article>;
}

export function useStory(postId:string|null,photoId?:string,placeId?:string){
  const hidden=usePageHidden();
  const disconnected=useDisconnected();
  const path=postId?endpoint('/v1/posts/'+encodeURIComponent(postId),{placeId,photoId,reader:1}):'';
  const source=useResource<Post>(!path||hidden||disconnected?null:path,undefined,false,0,()=>path);
  useFeedVisibilitySignal(!!path && !hidden,source.refresh);
  return {...source,disconnected};
}

export function StoryReader({postId,photoId,place,source,album}:{postId:string;photoId?:string;place?:CatalogPlace;source:ReturnType<typeof useStory>;album?:()=>void}){
  const t=useTranslate();
  const {disconnected}=source;
  const post=source.data;
  const location=useLocation();
  const navigate=useNavigate();
  const selected=photoId;
  if(!post || post.id!==postId || (place && !post.placeIds.includes(place.id)) || (photoId && !post.mediaIds.includes(photoId))){
    return <div className="tm-story-wait" aria-busy={source.loading}>
      <Message loading={source.loading} error={source.error} retry={source.refresh}/>
      {!source.loading && <p role="status">{t(disconnected?'Kết nối lại để xem bài viết.':'Không thể mở bài viết này.')}</p>}
      {photoId && !source.loading && !disconnected && <Link className="tm-inline-action" replace state={location.state}
        to={endpoint(location.pathname,{post:postId})}>{t('Thử mở bài viết không chọn ảnh')}</Link>}
      {place && <Link className="tm-inline-action" to={'/places/'+place.id} replace>{t('Khám phá')} {place.name}</Link>}
    </div>;
  }
  const {author,mediaIds,body}=post;
  const current=selected && mediaIds.includes(selected)?selected:mediaIds[0];
  const index=mediaIds.indexOf(current);
  const lines=body.split('\n');
  const hasTitle=lines.length>1 && lines[0].trim().length>0 && lines[0].length<=100 && lines.slice(1).join('').trim().length>0;
  const content=hasTitle?lines.slice(1).join('\n').trimStart():body;
  return <div className="tm-story-layout">
    <article className="tm-place-story" data-feed-id={post.id}>
      <div className="tm-place-byline">
      <Link to={'/u/'+author.handle} className="tm-story-person"><Avatar handle={author.handle} name={author.displayName}/>
        <strong>{author.displayName||'@'+author.handle}</strong>
        <time dateTime={new Date(post.createdAt).toISOString()}>{new Date(post.createdAt).toLocaleDateString('vi-VN')}</time>
      </Link>
      <ExperienceNote value={post.experience}/>
      <PostEstimate value={post.estimate}/>
      {post.sharedVisit && <small className="tm-visit-declaration">{t('Tác giả chia sẻ đã ghé')}</small>}
      </div>
      {hasTitle && <h1>{lines[0]}</h1>}
      {current && <figure>
        <Link {...postLink(navigate,location,post.id,current,post.visibility!=='public'||!!post.groupId)} aria-label={t('Xem')+' '+photoLabel(post,index,t)}>
          <PrivatePhoto key={current} path={'/v1/posts/'+post.id+'/media/'+current} alt={photoLabel(post,index,t)}
            retryable onDenied={source.refresh} publicPost={post.visibility==='public' && !post.groupId}/>
        </Link>
        {post.photoDescriptions?.[index] && <figcaption>{post.photoDescriptions[index]}</figcaption>}
        {mediaIds.length>1 && <div className="tm-actions">{mediaIds.map((id,i)=><button key={id} type="button" className="tm-chip"
          aria-pressed={id===current} aria-label={t('Ảnh')+' '+(i+1)} onClick={()=>{
            useWorkspace.setState(state=>({postPhotos:{...state.postPhotos,[post.id]:id}}));
            navigate(storyUrl(post,place?.id,id),{replace:true,preventScrollReset:true,state:location.state});
          }}>{i+1}</button>)}</div>}
      </figure>}
      {content && <p className="tm-story-copy"><TaggedText text={content}/></p>}
      <PostActions item={post} detail={false}/>
      {post.placeIds.length>1 && <section className="tm-story-stops"><h2>{t('Các điểm trong bài')}</h2>
        {post.placeHints?.map(stop=><Link key={stop.id} to={storyUrl(post,stop.id,current)} state={{viaStory:true}} className="tm-inline-action">
          <MapPin size={17}/>{stop.name}<ArrowRight size={16}/>
        </Link>)}</section>}
      {post.trip && <Link className="tm-inline-action" to={'/guides/'+post.trip.id+'?version='+post.trip.version} state={{fromPost:true}}>{post.trip.title}</Link>}
    </article>
    {place && <aside className="tm-story-place">
      <Link to={'/places/'+place.id} state={{viaStory:true,fromPostId:post.id}}>{place.photo?<img alt="" src={place.photo.replace('.webp','-thumb.webp')} onError={e=>{e.currentTarget.hidden=true}}/>:<MapPin size={18}/>}{t('Khám phá')} {place.name}<ArrowRight size={18}/></Link>
      <SaveButton kind="place" id={place.id}/>
      {album && <button type="button" className="tm-inline-action" onClick={album}>{t('Xem ảnh địa điểm')} <ArrowRight size={17}/></button>}
    </aside>}
  </div>;
}

export function StandaloneStory(){
  const rememberLink=useReadingReturn();
  const t=useTranslate();
  const location=useLocation();
  const navigate=useNavigate();
  const params=new URLSearchParams(location.search);
  const id=params.get('post');
  const source=useStory(id,params.get('photo')??undefined);
  useLayoutEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[id]);
  return <section onClickCapture={rememberLink} className="tm-screen tm-place-page">
    <header className="tm-page-header tm-guide-nav">
      <button type="button" className="tm-inline-action" onClick={()=>location.state?.fromExplore && history.state?.idx>0?navigate(-1):navigate('/explore',{replace:true})}>
        <ArrowLeft size={18}/>{t('Khám phá')}</button>
    </header>
    <div className="tm-screen-body tm-reading-body">
      {id?<StoryReader source={source} key={id} postId={id} photoId={params.get('photo')??undefined}/>:<p>{t('Không thể mở bài viết này.')}</p>}
    </div>
  </section>;
}
