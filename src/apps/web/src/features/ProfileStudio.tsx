import { usePanelMotion } from '@/components/tripmate/useNavigationMotion';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUp,Camera,Check,ChevronRight,Grid3X3,ImagePlus,LockKeyhole,Move,PanelTop,RotateCcw,Search,X} from 'lucide-react';
import type {z} from 'zod';
import type {profileContact,profileDisplay} from '@tripmate/api-contract/social';
import {api,TripMateError,useMutation,usePaged,useVisiblePages} from '@/lib/api';
import {refreshPortraits} from '@/lib/portraits';
import {useSession} from '@/lib/session';
import {useLanguage,useTranslate} from '@/lib/language';
import {useNearTile} from '@/lib/useNearTile';
import {Avatar} from '@/components/tripmate/Avatar';
import {Message,More,Modal} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import type {Post} from './PostCard';
import {TravelMap} from './TravelMap';

export type Display=z.infer<typeof profileDisplay>;
type EditorProps={display:Display;refresh:()=>void;close:()=>void};
type Direction='followers'|'following';
const stages={followers:'Người theo dõi',following:'Đang theo dõi'} as const;

function Directory({direction:initial,close}:{direction:Direction;close:()=>void}){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const [query,search]=useState('');
  const [direction,choose]=useState(initial);
  const page=usePaged<z.infer<typeof profileContact>>('/v1/account/relationships/'+direction);
  const visible=useVisiblePages(page,!page.items.length);
  const people=Array.from(new Map(page.items.map(person=>[person.handle,person])).values());
  const clean=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim();
  const matches=people.filter(person=>clean(person.displayName+' @'+person.handle).includes(clean(query)));
  return <Modal title={en?'Connections':'Kết nối'} className="tm-people-sheet" close={close} sheet>
    <div className="tm-studio-contacts">
      <div className="tm-contact-kind" role="group" aria-label={en?'Connections':'Kết nối'}>
        {(['followers','following'] as const).map(value=><button type="button" aria-pressed={value===direction}
          key={value} onClick={()=>{choose(value);search('')}}>{t(stages[value])}
          {value===direction && page.data && !visible.denied && <b>{people.length}{page.cursor?'+':''}</b>}</button>)}
      </div>
      <label className="tm-contact-filter"><Search size={18}/><input type="search" value={query} onChange={e=>search(e.target.value)}
        placeholder={en?'Search name or @handle':'Tìm tên hoặc @tài_khoản'} aria-label={en?'Search people':'Tìm người'}/></label>
      <Message error={page.error} loading={page.loading || visible.searching} retry={page.refresh}/>
      {!visible.denied && matches.map(person=><Link key={person.handle} to={'/u/'+person.handle} onClick={event=>{
        if(!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey)close();
      }}>
        <Avatar handle={person.handle} name={person.displayName}/>
        <span><strong>{person.displayName}</strong><small>@{person.handle}</small></span>
        <ChevronRight size={17} aria-hidden/>
      </Link>)}
      {page.data && !visible.denied && !matches.length && <p className="tm-people-empty" role="status">
        {!query?t('Chưa có ai trong danh sách này.'):page.cursor?(en?'No matches yet. Load more people below.':'Chưa có kết quả trong danh sách đã tải. Hãy xem thêm bên dưới.'):(en?'No one matches your search.':'Không tìm thấy người phù hợp.')}</p>}
      <Message error={page.more.error} retry={visible.retry}/>
      <More cursor={visible.searching || visible.denied ? null : page.cursor} pending={page.more.pending} onMore={()=>void page.more.run(undefined)}/>
      {direction==='followers' && <p className="tm-muted">{t('Danh sách ghi nhận các lượt theo dõi từ khi tính năng này ra mắt.')}</p>}
    </div>
  </Modal>;
}

export function ProfileNetwork({posts,more}:{posts?:number;more:boolean}){
  const t=useTranslate();
  const [show,setShow]=useState<Direction>();
  return <div className="tm-studio-network">
    {posts!==undefined && <span><b>{posts}{more?'+':''}</b> {t('Bài viết').toLowerCase()}</span>}
    {(['followers','following'] as const).map(id=>
      <button key={id} type="button" aria-haspopup="dialog" onClick={()=>setShow(id)}>{t(stages[id])}</button>)}
    {show && <Directory direction={show} close={()=>setShow(undefined)}/>}
  </div>;
}

// Crop locally before making the signed-in write. No original file or
// metadata is uploaded. The server performs a second bounded decode.
async function cropPortrait(src:string,zoom:number,x:number,y:number){
  const image=new Image();
  image.src=src;
  try {await image.decode();}catch{throw new TripMateError(422,'media-format');}
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w || !h || w*h>60000000) throw new TripMateError(422,'media-format');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx) throw new TripMateError(422,'media-format');
  const side=Math.min(w,h)/zoom;
  for(const size of [240,192,144]){
    canvas.width=canvas.height=size;
    ctx.imageSmoothingQuality='high';
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,size,size);
    ctx.drawImage(image,(w-side)*x/100,(h-side)*y/100,side,side,0,0,size,size);
    const webp=canvas.toDataURL('image/webp',.8);
    const data=(webp.startsWith('data:image/webp;')?webp:canvas.toDataURL('image/jpeg',.8)).split(',')[1];
    if(data?.length && data.length<=20480)return data;
  }
  throw new TripMateError(422,'media-format');
}

function PortraitEditor({display,close,refresh}:EditorProps){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const start=useRef<{pointer:number;cx:number;cy:number;x:number;y:number} | undefined>(undefined);
  const [source,setSource]=useState('');
  const [invalid,setInvalid]=useState(false);
  const [zoom,setZoom]=useState(1),[x,setX]=useState(50),[y,setY]=useState(50);
  const input=useRef<HTMLInputElement>(null);
  const generation=useSession(state=>state.generation);
  useEffect(()=>()=>{if(source)URL.revokeObjectURL(source);},[source]);
  const change=useMutation(async (remove:boolean)=>{
    const avatar=remove?null:await cropPortrait(source,zoom,x,y);
    return api<Display>('/v1/account/display',{method:'PUT',generation,body:{version:display.version,avatar}});
  });
  const submit=async(remove:boolean)=>{
    if(await change.run(remove)){refreshPortraits();close();refresh();}
  };
  const preview=source || (display.avatar?'data:image/webp;base64,'+display.avatar:'');
  return <Modal title={t('Ảnh đại diện')} className="tm-portrait-sheet" close={close} busy={change.pending} sheet>
    <div className="tm-studio-edit tm-stack">
      <div className="tm-portrait-pad" data-can-pan={!!source}>
        {preview?<div className="tm-studio-crop" onPointerDown={e=>{
          if(!source||e.button!==0||start.current)return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current={pointer:e.pointerId,cx:e.clientX,cy:e.clientY,x,y};
        }} onPointerMove={e=>{
          const grip=start.current,img=e.currentTarget.querySelector('img');if(!grip||grip.pointer!==e.pointerId||!img?.naturalHeight)return;
          const {naturalWidth:w,naturalHeight:h}=img;
          const travel=(pixels:number)=>e.currentTarget.clientWidth*(zoom*pixels/Math.min(w,h)-1);
          const shift=(value:number,delta:number,distance:number)=>distance<1?value:Math.min(100,Math.max(0,value-delta*100/distance));
          setX(shift(grip.x,e.clientX-grip.cx,travel(w)));setY(shift(grip.y,e.clientY-grip.cy,travel(h)));
        }} onLostPointerCapture={()=>{start.current=undefined}}>
        <img src={preview} draggable={false} alt={t('Ảnh đại diện')}
        style={{transform:'scale('+zoom+')',objectPosition:x+'% '+y+'%',transformOrigin:x+'% '+y+'%'}}
        onError={()=>{setSource('');setInvalid(true);}}/></div>:<button type="button" onClick={()=>input.current?.click()} aria-label={en?'Select portrait':'Chọn ảnh chân dung'}><Camera size={38}/></button>}
        {source && <small>{en?'Drag to position your photo':'Kéo ảnh để căn khung'}</small>}
      </div>
      {source && <div className="tm-studio-sliders">
        <label>{t('Thu phóng')}<input type="range" min={1} max={3} step={.01} value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
        <label>{t('Trái và phải')}<input type="range" min={0} max={100} value={x} onChange={e=>setX(+e.target.value)}/></label>
        <label>{t('Trên và dưới')}<input type="range" min={0} max={100} value={y} onChange={e=>setY(+e.target.value)}/></label>
      </div>}
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden ref={input} onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';
        if(!file)return;
        const bad=file.size>15*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type);
        setInvalid(bad);setSource(bad?'':URL.createObjectURL(file));setX(50);setY(50);setZoom(1);
      }}/>
      <p className="tm-muted">{t('Ảnh đại diện hiển thị công khai trên hồ sơ của bạn.')}</p>
      {invalid && <p role="alert">{t('Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB.')}</p>}
      <Message error={change.error} retry={change.error instanceof TripMateError && change.error.status===409?()=>{close();refresh();}:undefined}/>
      <div className="tm-portrait-actions">
      <button className="tm-button" type="button" disabled={change.pending} onClick={()=>input.current?.click()}><ImagePlus size={18}/>{t('Chọn ảnh')}</button>
      {source && <button className="tm-button tm-primary" type="button" disabled={change.pending || invalid} onClick={()=>void submit(false)}>{t('Lưu ảnh đại diện')}</button>}
      {!source && display.avatar && <button type="button" className="tm-text-button tm-danger-action" disabled={change.pending} onClick={()=>void submit(true)}>{t('Gỡ ảnh đại diện')}</button>}
      </div>
    </div>
  </Modal>;
}

export function ProfilePortrait({handle,name,isSelf,display,refresh}:{handle:string;name:string;isSelf:boolean;display?:Display;refresh:()=>void}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const portrait=display?.avatar?<img alt={name} className="tm-profile-avatar" src={'data:image/webp;base64,'+display.avatar}/>:
    <Avatar name={name} handle={handle} className="tm-profile-avatar"/>;
  return <div className="tm-studio-portrait">
    {isSelf && display ? <button type="button" onClick={()=>setOpen(true)} aria-label={t('Đổi ảnh đại diện')}>
      {portrait}<span className="tm-studio-camera"><Camera size={15} aria-hidden/></span>
    </button>:portrait}
    {open && isSelf && display && <PortraitEditor display={display} refresh={refresh} close={()=>setOpen(false)}/>}
  </div>;
}

function GridPreview({path}:{path:string}){
  const {tile,visible}=useNearTile<HTMLSpanElement>(true);
  return <span className="tm-order-thumb" ref={tile}>{visible && <PrivatePhoto publicPost tile feedPriority="low" path={path} alt=""/>}</span>;
}

type GridSource={posts:Post[];more?:()=>void;loading?:boolean};
function ArrangeGrid({display,posts,refresh,close,more,loading}:EditorProps & GridSource){
  const t=useTranslate();
  const en=useLanguage(state=>state.language==='en');
  const [order,arrange]=useState(display.grid);
  const [passportTheme,theme]=useState(display.passportTheme??'classic');
  const [defaultView,chooseView]=useState(display.defaultView??'all');
  const [covers,setCovers]=useState(()=>new Map(display.covers?.map(c=>[c.postId,c.index])));
  const [selected,setSelected]=useState(0);
  const [target,setTarget]=useState<number>();
  const drag=useRef<number|undefined>(undefined);
  const [discard,confirm]=useState(false);
  const choices=posts.filter(p=>p.kind==='photo' && p.mediaIds.length && p.canDelete && p.visibility==='public' && !p.groupId);
  const items=order.map(id=>choices.find(p=>p.id===id));
  const save=useMutation(async()=>api<Display>('/v1/account/display',{method:'PUT',body:{version:display.version,defaultView,passportTheme,grid:order,covers:order.map(postId=>({postId,index:covers.get(postId)??0}))}}));
  const move=(from:number,to:number)=>{
    if(from<0 || to<0 || from>=order.length || to>=order.length)return;
    setSelected(to);
    const next=[...order];
    next.splice(to,0,...next.splice(from,1));arrange(next);
  };
  const current=Math.min(selected,order.length-1),album=items[current];
  const preview=(p?:Post,index?:number)=>p?<GridPreview path={'/v1/posts/'+p.id+'/media/'+(p.mediaIds[index??covers.get(p.id)??0]??p.mediaIds[0])}/>:<span><PanelTop size={20}/></span>;
  const dirty=passportTheme!==(display.passportTheme??'classic') || defaultView!==(display.defaultView??'all') || display.grid.length!==order.length || order.some((id,index)=>
    display.grid[index]!==id || (covers.get(id)??0)!==(display.covers?.find(c=>c.postId===id)?.index??0));
  function reset(){
    arrange(display.grid);setCovers(new Map(display.covers?.map(c=>[c.postId,c.index])));
    theme(display.passportTheme??'classic');
    chooseView(display.defaultView??'all');setSelected(0);
  }
  function pointAt(parent:HTMLElement,cx:number,cy:number){
    const button=document.elementFromPoint(cx,cy)?.closest<HTMLElement>('[data-position]');
    return button && parent.contains(button)?Number(button.dataset.position):undefined;
  }
  return <Modal title={t('Sắp xếp lưới ảnh')} className="tm-order-sheet" close={()=>dirty?confirm(true):close()} busy={save.pending} sheet
    headerAction={<button type="button" aria-label={en?'Reset layout':'Đặt lại bố cục'} disabled={!dirty||save.pending}
      className="tm-order-reset" onClick={reset}><RotateCcw size={18}/></button>}
    footer={<button type="button" className="tm-order-save" disabled={save.pending || !dirty}
      onClick={async()=>{if(await save.run(undefined)){close();refresh();}}}>{t('Lưu thứ tự')}</button>}>
    <div className="tm-studio-edit tm-stack">
      <div className="tm-grid-start">
        <strong>{t('Khi mở hồ sơ')}</strong>
        <div role="group" aria-label={t('Nội dung hiển thị đầu tiên')}>
          {([['all','Tự động'],['photos','Ảnh'],['text','Bài chữ'],['visits',en?'Passport':'Hộ chiếu']] as const).map(([id,name])=>
            <button type="button" key={id} aria-pressed={defaultView===id} onClick={()=>chooseView(id)}>{t(name)}</button>)}
        </div>
        {defaultView==='all' && <small className="tm-muted">{t('Ưu tiên ảnh, sau đó đến bài chữ và cẩm nang đã chia sẻ.')}</small>}
      </div>
      <div className="tm-grid-start">
        <strong>{en?'Passport palette':'Màu hộ chiếu'}</strong>
        <div role="group" aria-label={en?'Passport palette':'Màu hộ chiếu'} className="tm-pass-chooser">
          {([['classic','Mộc','Classic','#ae6945'],['ocean','Biển','Ocean','#2186ba'],['pine','Thông','Pine','#278063'],['sunset','Hoàng hôn','Sunset','#c95568']] as const).map(([id,name,label,ink])=>
            <button type="button" key={id} aria-pressed={passportTheme===id} onClick={()=>theme(id)}>
              <i style={{background:ink}}/>{en?label:name}
            </button>)}
        </div>
        {defaultView==='visits' && <small className="tm-muted">{en?'Visitors only see memories shared with them.':'Khách chỉ thấy kỷ niệm bạn đã chia sẻ với họ.'}</small>}
      </div>
      <header className="tm-order-title"><strong>{en?'Top of profile':'Đầu trang ảnh'}</strong><span>{order.length} / 9</span></header>
      <p className="tm-muted">{order.length>1?(en?'Drag to reorder. Tap an album to choose its cover.':'Kéo để đổi vị trí. Chạm vào album để chọn ảnh bìa.'):t('Chọn tối đa 9 bài ảnh công khai để xếp lên đầu hồ sơ.')}</p>
      {!order.length && choices.length>0 && <div className="tm-order-empty" aria-hidden>
        {[1,2,3].map(i=><span key={i}>{i}</span>)}
      </div>}
      {!choices.length && !order.length && more && <small className="tm-muted">{t('Chưa có ảnh công khai để ghim trong các bài đã tải.')}</small>}
      {!choices.length && !order.length && !more && <p className="tm-muted">{t('Đăng một bài ảnh công khai để bắt đầu. Ảnh riêng tư và bài chỉ dành cho người theo dõi không thể ghim.')}</p>}
      {order.length>0 && <>
        <div className="tm-studio-choices tm-pin-preview" aria-label={t('Xem trước lưới ảnh')}>
          {items.map((item,i)=><button type="button" data-position={i} data-target={target===i} key={order[i]} aria-pressed={i===current} aria-label={t('Vị trí')+' '+(i+1)}
            onClick={e=>{if(e.detail===0)setSelected(i)}} onPointerDown={e=>{
              if(e.button!==0)return;
              drag.current=i;setSelected(i);e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e=>{if(drag.current!==undefined)setTarget(pointAt(e.currentTarget.parentElement!,e.clientX,e.clientY))}}
            onLostPointerCapture={()=>{drag.current=undefined;setTarget(undefined)}}
            onPointerUp={e=>{
              const destination=pointAt(e.currentTarget.parentElement!,e.clientX,e.clientY);
              if(drag.current!==undefined && destination!==undefined)move(drag.current,destination);
              drag.current=undefined;setTarget(undefined);
            }}>
            {preview(item)}<b>{i+1}</b>{i===current && <Move size={20} aria-hidden/>}
          </button>)}
        </div>
        <div className="tm-pin-controls">
          <strong>{t('Vị trí')} {current+1}/{order.length}</strong>
          <button type="button" className="tm-icon-button" disabled={!current} aria-label={t('Đưa lên')} onClick={()=>move(current,current-1)}><ArrowUp size={18}/></button>
          <button type="button" className="tm-icon-button" disabled={current===order.length-1} aria-label={t('Đưa xuống')} onClick={()=>move(current,current+1)}><ArrowDown size={18}/></button>
          <button type="button" className="tm-icon-button" aria-label={t('Bỏ ghim')} onClick={()=>arrange(order.filter((_,i)=>i!==current))}><X size={18}/></button>
        </div>
        {album && album.mediaIds.length>1 && <>
          <strong>{t('Ảnh bìa bài viết')}</strong>
          <div className="tm-studio-choices">{album.mediaIds.map((id,i)=><button type="button" key={id}
            aria-label={t('Ảnh')+' '+(i+1)} aria-pressed={i===(covers.get(album.id)??0)}
            onClick={()=>setCovers(new Map(covers).set(album.id,i))}>{preview(album,i)}</button>)}</div>
        </>}
      </>}
      {choices.length>0 && <header className="tm-order-title"><strong>{en?'Public photos':'Ảnh công khai'}</strong><span>{en?'Tap to pin or unpin':'Chạm để ghim hoặc bỏ ghim'}</span></header>}
      <div className="tm-studio-choices tm-order-source">{choices.map((p,index)=>{
        const active=order.includes(p.id);
        return <button type="button" key={p.id} aria-pressed={active} disabled={!active && order.length>=9}
          aria-label={(p.body || p.location || t('Ảnh chuyến đi'))+' · '+(index+1)}
          onClick={()=>{if(!active)setSelected(order.length);arrange(active ? order.filter(id=>id!==p.id):[...order,p.id])}}>
          {preview(p)}{active && <Check size={19} aria-hidden/>}
        </button>;
      })}</div>
      <Message error={save.error} retry={save.error instanceof TripMateError && save.error.status===409?()=>{close();refresh();}:undefined}/>
      {more && <button type="button" className="tm-inline-action" disabled={loading || save.pending} onClick={more}>{t(loading?'Đang tải…':'Tải thêm bài ảnh')}</button>}
      {discard && <Modal title={en?'Discard this layout?':'Bỏ bố cục mới?'} close={()=>confirm(false)} alert
        footer={<><button type="button" className="tm-button" onClick={()=>confirm(false)}>{en?'Keep editing':'Chỉnh tiếp'}</button>
        <button type="button" className="tm-button tm-destructive" onClick={close}>{en?'Discard':'Bỏ thay đổi'}</button></>}>
        <p>{en?'Your published grid will stay as it is.':'Lưới ảnh trên hồ sơ sẽ giữ nguyên như trước.'}</p></Modal>}
    </div>
  </Modal>;
}

export function GridOrder({display,posts,refresh,more,loading}:Omit<EditorProps,'close'> & GridSource){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const [open,setOpen]=useState(false);
  const canArrange=display.grid.length>0 || more || posts.some(p=>p.kind==='photo' && p.canDelete && p.visibility==='public' && !p.groupId);
  const label=canArrange?t('Sắp xếp lưới ảnh'):(en?'Profile layout':'Bố cục hồ sơ')+' · '+t('Sắp xếp lưới ảnh');
  return <>
    <button className="tm-studio-arrange" type="button" aria-label={label} title={label} onClick={()=>setOpen(true)}>
      {canArrange?<Grid3X3 size={16} aria-hidden/>:<PanelTop size={16} aria-hidden/>}{canArrange?t("Sửa lưới"):(en?'Layout':'Bố cục')}
    </button>
    {open && <ArrangeGrid more={more} loading={loading} display={display} refresh={refresh} posts={posts} close={()=>setOpen(false)}/>}
  </>;
}

// Public and follower visits are derived only from posts that passed the
// reader's audience checks. Never merge in the owner's private footprint list.
export function SharedVisits({posts,places,render,more,openPrivate}:{
  posts:Post[];places:CatalogPlace[];render:(post:Post,photo?:number)=>ReactNode;more:boolean;openPrivate?:()=>void;
}){
  const t=useTranslate();
  const [chosen,choose]=useState('');
  const rail=useRef<HTMLDivElement>(null);
  const byId=new Map(places.map(place=>[place.id,place]));
  const groups=new Map<string,{posts:Post[];photos:number}>();
  let total=0;
  for(const post of posts){
    if(!post.sharedVisit)continue;
    const row=groups.get(post.sharedVisit)??{posts:[],photos:0};
    row.posts.push(post);
    row.photos+=post.mediaIds.length;
    total+=post.mediaIds.length;
    groups.set(post.sharedVisit,row);
  }
  const ids=[...groups.keys()];
  const selected=groups.has(chosen)?chosen:ids[0];
  const pins=ids.flatMap(id=>byId.get(id)??[]);
  const place=byId.get(selected);
  const current=groups.get(selected);
  const photos=useRef<HTMLDivElement>(null);
  const gallery=useRef<HTMLDivElement>(null);
  const selectPin=(id:string)=>{
    choose(id);
    if(window.matchMedia('(max-width: 767px)').matches){
      requestAnimationFrame(()=>gallery.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}));
    }
  };
  usePanelMotion(photos,selected,'visits');
  useEffect(()=>{
    const strip=rail.current;
    const active=strip?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(!strip || !active)return;
    const box=strip.getBoundingClientRect(),button=active.getBoundingClientRect();
    if(button.left<box.left || button.right>box.right)
      strip.scrollBy({left:button.left-box.left+(button.width-box.width)/2,behavior:'instant'});
  },[selected]);
  if(!current)return null;
  return <section className="tm-studio-map" aria-label={t('Check-in đã chia sẻ')}>
    <header className="tm-visit-summary">
      <span>{groups.size} {t('địa điểm',groups.size)} · {total} {t('ảnh',total)}{more?' +':''}</span>
      {openPrivate && <button type="button" className="tm-text-button" onClick={openPrivate}><LockKeyhole size={15}/>{t('Bản đồ riêng')}</button>}
    </header>
    {more && <small className="tm-muted">{t('Thống kê chỉ tính những lần ghé đã tải.')}</small>}
    <div className="tm-visit-stage">
      {place?.coordinates && <TravelMap places={pins} selected={selected} choose={selectPin} localOnly/>}
      <div className="tm-visit-gallery" ref={gallery}>
        {ids.length>1 && <div ref={rail} role="group" aria-label={t('Chọn địa điểm')} className="tm-studio-places">
          {ids.map((id,index)=><button type="button" key={id} aria-pressed={id===selected} onClick={()=>choose(id)}>
            {byId.get(id)?.name??(t('Địa điểm')+' '+(index+1))}
          </button>)}
        </div>}
        <div className="tm-studio-place" aria-live="polite" aria-atomic="true">
          <strong>{place?.name??t('Check-in đã chia sẻ')}</strong>
          <small>{current.posts.length} {t('bài viết',current.posts.length)} · {current.photos} {t('ảnh',current.photos)}</small>
        </div>
        <div ref={photos} className="tm-profile-grid" key={selected}>
          {current.posts.map(post=>post.mediaIds.length ? post.mediaIds.map((_,i)=>render(post,i)) : render(post))}
        </div>
      </div>
    </div>
  </section>;
}
