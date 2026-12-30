import {useEffect,useState} from 'react';
import {HighlightEditor} from './HighlightEditor';
import {Star,MapPin} from 'lucide-react';
import {ChooseStoryTrip,useAlbumPins,type StoryLink} from './PersonalAlbum';
import type {z} from 'zod';
import type {profileMoment} from '@tripmate/api-contract/connection';
import {useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {usePageVisibility} from '@/lib/pageVisibility';
import {api,useMutation,usePaged,type Page} from '@/lib/api';
import {storyDeadline} from '@/lib/storyTime';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {Message,Modal,More} from '@/components/tripmate/Controls';
import {StoryStrip,StoryView} from './Stories';
import './moments.css';

type Moment=z.infer<typeof profileMoment>;
async function loadLive(path:string,signal:AbortSignal){
  const start=performance.now(),wall=Date.now();
  const list=await api<Page<Moment>&{serverNow:number}>(path,{signal});
  return {...list,items:list.items.map(row=>({...row,deadline:storyDeadline(row.expiresAt,list.serverNow,start,wall)}))
    .filter(row=>row.deadline>performance.now())};
}
type Choice={id:string;source:'archive'|'live'|'highlights';title?:string};
type Props={handle:string;isSelf:boolean;library:boolean;show:(open:boolean)=>void};

export function ProfileHighlights({handle,isSelf,library,show}:Props){
  const session=useSession();
  const [hidden,hide]=useState(document.hidden);
  usePageVisibility(hide);
  if(!session.user || !session.verified || hidden)return null;
  return <Moments key={session.generation+handle} handle={handle} isSelf={isSelf} library={library} show={show}/>;
}

function Moments({handle,isSelf,library,show}:Props){
  const t=useTranslate();
  const [setTitle,editSet]=useState<string>();
  const [creating,setCreating]=useState(false);
  const [link,linkTrip]=useState<string>();
  const pins=useAlbumPins();
  const linked=(id:string)=>pins.list.find((pin):pin is StoryLink=>pin.kind==='story' && pin.item===id);
  const createStory=()=>{editSet(undefined);show(false);setCreating(true)};
  const [choice,select]=useState<Choice>();
  const [paused,pause]=useState(true);
  const [edit,rename]=useState<Moment>();
  const [title,name]=useState('');
  const [drafts,write]=useState<Record<string,{text:string;replyId:string;messageId:string}>>({});
  const path='/v1/profiles/'+encodeURIComponent(handle)+'/moments?view=';
  const highlights=usePaged<Moment>(path+'highlights');
  const live=usePaged<Moment & {deadline:number}>(path+'live',false,0,loadLive);
  const archive=usePaged<Moment>(library && isSelf?path+'archive':null);
  const groups=new Map<string,Moment[]>();
  for(const row of highlights.items){
    if(row.highlight)groups.set(row.highlight,[...(groups.get(row.highlight)??[]),row]);
  }
  for(const group of groups.values())group.sort((a,b)=>(a.highlightOrder??100)-(b.highlightOrder??100));
  const [expired,expire]=useState<string[]>([]);
  const active=live.items.filter(item=>!expired.includes(item.id));
  const rows=choice?.source==='archive'?archive.items:choice?.source==='live'?active:groups.get(choice?.title??'')??[];
  const index=rows.findIndex(item=>item.id===choice?.id);
  const current=rows[index];
  const refresh=()=>{select(undefined);live.refresh();highlights.refresh();if(library)archive.refresh()};
  const save=useMutation(async (value:string|null)=>{
    if(!edit)return;
    await api('/v1/stories/'+edit.id+'/highlight',{method:'PUT',body:{title:value}});
    return true;
  },edit);
  const commit=async(value:string|null)=>{
    if(await save.run(value)){rename(undefined);refresh()}
  };
  const open=(item:Moment,source:Choice['source'])=>{
    pause(source==='archive'||matchMedia('(prefers-reduced-motion:reduce)').matches);
    select({id:item.id,source,title:item.highlight??undefined});
  };
  const end=Math.min(...active.map(item=>item.deadline));
  useEffect(()=>{
    if(!Number.isFinite(end))return;
    const timer=window.setTimeout(()=>{
      const ids=live.items.filter(row=>row.deadline<=end).map(row=>row.id);
      expire(list=>list.concat(ids));
      select(prev=>prev?.source==='live' && ids.includes(prev.id)?undefined:prev);
    },Math.max(0,end-performance.now()+1));
    return ()=>clearTimeout(timer);
  },[end,live.items]);
  function thumbnail(item:Moment){
    return <PrivatePhoto path={'/v1/stories/'+item.id+'/photo'} storyPortrait alt="" feedPriority="low" onDenied={()=>select(undefined)}/>;
  }
  if(!isSelf&&!active.length&&!groups.size&&!highlights.cursor)return null;
  return <section className="tm-profile-moments" aria-label={t('Khoảnh khắc')}>
    <div className="tm-moment-list">
      {isSelf&&<StoryStrip profileEntry={refresh} quickClose={creating?()=>setCreating(false):undefined}/>}
      {active[0]&&<button className="tm-moment-chip" data-recent="" onClick={()=>open(active[0],'live')}>
        <span>{thumbnail(active[0])}</span>{t('Khoảnh khắc')}</button>}
      {[...groups].map(([label,items])=><button className="tm-moment-chip" key={label} title={label}
        onClick={()=>open(items[0],'highlights')}><span>{thumbnail(items.find(item=>item.highlightCover)??items[0])}</span><strong>{label}</strong></button>)}
      {isSelf&&<button className="tm-moment-chip" aria-label={t('Tạo bộ nổi bật')} onClick={()=>editSet('')}><span><Star size={21} strokeWidth={1.6}/></span>{t('Nổi bật')}</button>}
      <More cursor={highlights.cursor} pending={highlights.more.pending} onMore={()=>void highlights.more.run(undefined)}/>
    </div>
    <Message error={highlights.error??highlights.more.error??live.error} retry={refresh}/>
    {isSelf && setTitle!==undefined && <HighlightEditor createStory={createStory} path={path+'archive'} original={setTitle}
      initial={groups.get(setTitle)??[]} close={()=>editSet(undefined)} done={()=>{editSet(undefined);refresh()}}/>}
    {library&&isSelf&&<Modal title={t('Kho khoảnh khắc')} className="tm-moment-library" sheet close={()=>show(false)}>
      {!!archive.items.length && <p>{t('Sau 24 giờ, chỉ bạn xem được các tin chưa ghim. Chọn ngôi sao để ghim tin lên hồ sơ.')}</p>}
      <div className="tm-moment-tiles">{archive.items.map(item=><article key={item.id}>
        <button className="tm-moment-thumb" aria-label={item.caption||t('Xem tin')} onClick={()=>open(item,'archive')}>
          {thumbnail(item)}<span>{new Date(item.createdAt).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</span>
        </button>
        <div className="tm-archive-choices">
        <button className="tm-moment-star" aria-label={item.highlight?t('Sửa tin nổi bật'):t('Ghim tin nổi bật')}
          onClick={()=>{rename(item);name(item.highlight??'')}}>
          <Star size={17} fill={item.highlight?'currentColor':'none'}/><span>{item.highlight||t('Ghim')}</span>
        </button>
        <button className="tm-archive-pin" type="button" aria-label={document.documentElement.lang==='en'?'Pin to your trip':'Ghim vào chuyến'}
          aria-pressed={!!linked(item.id)} onClick={()=>linkTrip(item.id)}><MapPin size={17} aria-hidden/></button>
        </div>
      </article>)}</div>
      {!archive.items.length && archive.data && !archive.cursor && !archive.error && !archive.loading && <div className="tm-archive-empty">
        <strong>{document.documentElement.lang==='en'?'No stories yet':'Chưa có khoảnh khắc'}</strong>
        <p>{document.documentElement.lang==='en'?'After 24 hours, only you can see stories you haven’t highlighted.':'Sau 24 giờ, chỉ bạn xem được những tin chưa ghim.'}</p>
        <button type="button" className="tm-button tm-primary" onClick={createStory}>{t('Tạo tin')}</button>
      </div>}
      <Message loading={archive.loading} error={archive.error??archive.more.error} retry={archive.refresh}/>
      <More cursor={archive.cursor} pending={archive.more.pending} onMore={()=>void archive.more.run(undefined)}/>
    </Modal>}
    {isSelf && library && link && archive.items.some(row=>row.id===link) && <ChooseStoryTrip id={link} prior={linked(link)} onSave={pins.change} error={pins.error} close={()=>linkTrip(undefined)}/>}
    {edit&&<Modal title={t('Tin nổi bật')} sheet close={()=>rename(undefined)} busy={save.pending}>
      <form className="tm-form" onSubmit={event=>{event.preventDefault();if(title.trim())void commit(title.trim())}}>
        <label>{t('Tên bộ tin')}<input required maxLength={32} value={title} onChange={e=>name(e.target.value)} placeholder={t('Ví dụ, Mùa hè ở Huế')}/></label>
        <div className="tm-actions">{[...groups.keys()].map(key=><button className="tm-button" type="button" key={key} onClick={()=>name(key)}>{key}</button>)}</div>
        <small>{t('Thành viên TripMate có thể xem tin đã ghim trên hồ sơ cho đến khi bạn gỡ.')}</small>
        <button className="tm-button tm-primary" disabled={!title.trim()||save.pending}>{t('Ghim lên hồ sơ')}</button>
        {edit.highlight&&<button type="button" className="tm-button" disabled={save.pending} onClick={()=>void commit(null)}>{t('Gỡ khỏi tin nổi bật')}</button>}
        <Message error={save.error}/>
      </form>
    </Modal>}
    {current&&choice&&<Modal className="tm-story-viewer" title={choice.title??t('Khoảnh khắc')} close={()=>select(undefined)}>
      <StoryView key={current.id} item={{...current,deadline:Infinity}} mine={isSelf} index={index} count={rows.length} paused={paused} pause={pause}
        draft={drafts[current.id]} update={draft=>write(prev=>({...prev,[current.id]:draft}))}
        manage={choice.source==='highlights'&&isSelf?()=>{select(undefined);editSet(choice.title)}:undefined}
        denied={refresh} deleted={refresh} move={step=>{
          const next=rows[index+step];select(next?{...choice,id:next.id}:undefined);
        }}/>
    </Modal>}
  </section>;
}
