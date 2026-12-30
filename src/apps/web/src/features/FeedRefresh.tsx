import {Fragment,useEffect,useRef,useState} from 'react';
import {RefreshCw,Check,ArrowUp} from 'lucide-react';
import {api,TripMateError,type Page} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {useCommunityFeed} from './CommunityRoute';
import type {Post} from './PostCard';
import './feed-refresh.css';

type Feedback='busy'|'current'|'changed'|'error';
function sourceSummary(items:Post[],dismissed:ReadonlySet<string>|undefined,en:boolean){
  const seen=new Set<string>();
  let editorial=0,own=0;
  for(const item of items){
    if(seen.has(item.id) || dismissed?.has(item.id))continue;
    seen.add(item.id);
    if(item.editorial)editorial++;
    else if(item.canDelete)own++;
  }
  if(!seen.size)return null;
  const other=seen.size-editorial-own;
  const sources=en?
    [seen.size+' total',editorial+' editorial',own+' by you',other+' by other members']:
    [seen.size+' bài',editorial+' từ ban biên tập',own+' của bạn',other+' của thành viên khác'];
  return <small className="tm-feed-sources">{sources.map((source,i)=>
    <Fragment key={source}><span>{source}</span>{i<sources.length-1?' · ':''}</Fragment>)}</small>;
}
export function FeedRefresh({exhausted,showSources,dismissed}:{exhausted:boolean;showSources?:boolean;dismissed?:ReadonlySet<string>}){
  const {feed,mode,refreshOrder}=useCommunityFeed();
  const en=useLanguage(s=>s.language==='en');
  const [notice,setNotice]=useState<Feedback>();
  const reading=useRef<AbortController|null>(null);
  const timer=useRef<number|undefined>(undefined);
  useEffect(()=>()=>{reading.current?.abort();clearTimeout(timer.current)},[]);
  useEffect(()=>{
    if(feed.refreshing||feed.loading||feed.more.pending){
      reading.current?.abort();reading.current=null;
    }
  },[feed.refreshing,feed.loading,feed.more.pending]);
  function top(){
    window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.scrollY>innerHeight*3?'instant':'smooth'});
  }
  async function renew(nav:boolean){
    if(nav)top();
    if(reading.current || feed.refreshing || feed.loading || feed.more.pending)return;
    if(!feed.data || feed.error){feed.refresh();return}
    const controller=new AbortController();
    reading.current=controller;
    clearTimeout(timer.current);setNotice('busy');
    try{
      // Read just the head, never replay every cursor reached while scrolling.
      const next=await api<Page<Post>>('/v1/community?mode='+mode,{signal:controller.signal});
      if(controller.signal.aborted){if(!reading.current)setNotice(undefined);return}
      const known=new Set(feed.items.map(post=>post.id));
      const fresh=next.items.some(post=>!known.has(post.id));
      const opening=new Set(feed.data.items.filter(p=>!dismissed?.has(p.id)).map(p=>p.id));
      const sameHead=next.items.length>0 && next.items.every(post=>opening.has(post.id)) &&
        (feed.data.nextCursor!==next.nextCursor || next.items.length===opening.size);
      // A reader who has finished the list can check again without losing
      // their place. A changed head replaces the cursor and all old pages.
      if(nav || fresh || !sameHead || !feed.depth || !next.nextCursor){
        feed.adopt(next);
        if(nav||fresh)refreshOrder(nav && !fresh && sameHead);
      }
      if(!nav && fresh){
        // WebKit can cancel an in-flight smooth scroll as the last row is
        // replaced. Move focus after commit so keyboard users can resume too.
        requestAnimationFrame(()=>{
          if(controller.signal.aborted||!document.querySelector('.tm-feed-page'))return;
          const heading=document.querySelector<HTMLElement>('.tm-feed-page h1');
          if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
          window.scrollTo({top:0,behavior:'instant'});
        });
      }
      setNotice(fresh?'changed':'current');
    }catch(error){
      if(controller.signal.aborted){if(!reading.current)setNotice(undefined);return}
      if(error instanceof TripMateError && [401,403,404].includes(error.status)){
        feed.discard();feed.refresh();
      }
      setNotice('error');
    }finally{
      if(reading.current===controller){
        reading.current=null;
        timer.current=window.setTimeout(()=>setNotice(undefined),2600);
      }
    }
  }
  useEffect(()=>{
    function tapped(event:Event){event.preventDefault();void renew(true)}
    window.addEventListener('tripmate:renew-feed',tapped);
    return ()=>window.removeEventListener('tripmate:renew-feed',tapped);
  });
  const busy=notice==='busy' && !feed.refreshing && !feed.loading && !feed.more.pending;
  return <>
    {exhausted && <footer className="tm-feed-end">
      {!!feed.items.length && <span><Check size={18} aria-hidden/>{en?'You’re all caught up':'Bạn đã xem hết bài viết'}</span>}
      {showSources && sourceSummary(feed.items,dismissed,en)}
      <button type="button" className="tm-feed-refresh" onClick={()=>void renew(false)} disabled={busy||feed.refreshing}>
        <RefreshCw size={16} aria-hidden/>{busy?(en?'Checking…':'Đang kiểm tra…'):(en?'Load new posts':'Tải bài viết mới')}
      </button>
    </footer>}
    {notice && <div className="tm-feed-update" role="status" data-state={notice}>
      {busy?<RefreshCw size={16}/>:notice==='current'?<Check size={17}/>:notice==='changed'?<ArrowUp size={16}/>:null}
      {busy?(en?'Checking for posts…':'Đang tìm bài mới…'):notice==='changed'?(en?'New posts loaded':'Đã tải bài mới'):
        notice==='current'?(en?'No new posts yet':'Chưa có bài mới'):(en?'Couldn’t refresh. Try again.':'Chưa tải được bài mới. Thử lại nhé.')}
    </div>}
  </>;
}
