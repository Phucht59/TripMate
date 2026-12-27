import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUp,Camera,Check,ChevronRight,ImagePlus,MapPin,PanelTop,UsersRound,X} from 'lucide-react';
import type {z} from 'zod';
import type {profileContact,profileDisplay} from '@tripmate/api-contract/social';
import {api,TripMateError,useMutation,usePaged,useVisiblePages} from '@/lib/api';
import {useSession} from '@/lib/session';
import {useTranslate} from '@/lib/language';
import {Avatar} from '@/components/tripmate/Avatar';
import {Empty,Message,More,Modal} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import type {Post} from './PostCard';
import {TravelMap} from './TravelMap';

export type Display=z.infer<typeof profileDisplay>;
type EditorProps={display:Display;refresh:()=>void;close:()=>void};
type Direction='followers'|'following';
const stages={followers:'Người theo dõi',following:'Đang theo dõi'} as const;

function Directory({direction,close}:{direction:Direction;close:()=>void}){
  const t=useTranslate();
  const page=usePaged<z.infer<typeof profileContact>>('/v1/account/relationships/'+direction);
  const visible=useVisiblePages(page,!page.items.length);
  const people=Array.from(new Map(page.items.map(person=>[person.handle,person])).values());
  return <Modal title={t(stages[direction])} close={close} sheet>
    <div className="tm-studio-contacts">
      {direction==='followers' && <p className="tm-muted">{t('Danh sách ghi nhận các lượt theo dõi từ khi tính năng này ra mắt.')}</p>}
      <Message error={page.error} loading={page.loading || visible.searching} retry={page.refresh}/>
      {!visible.denied && people.map(person=><Link key={person.handle} to={'/u/'+person.handle} onClick={event=>{
        if(!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey)close();
      }}>
        <Avatar handle={person.handle} name={person.displayName}/>
        <span><strong>{person.displayName}</strong><small>@{person.handle}</small></span>
        <ChevronRight size={17} aria-hidden/>
      </Link>)}
      {page.data && !page.cursor && !people.length && <Empty>{t('Chưa có ai trong danh sách này.')}</Empty>}
      <Message error={page.more.error} retry={visible.retry}/>
      <More cursor={visible.searching || visible.denied ? null : page.cursor} pending={page.more.pending} onMore={()=>void page.more.run(undefined)}/>
    </div>
  </Modal>;
}

export function ProfileNetwork(){
  const t=useTranslate();
  const [show,setShow]=useState<Direction>();
  return <div className="tm-studio-network">
    <UsersRound size={16} aria-hidden/>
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
    if(await change.run(remove)){close();refresh();}
  };
  const preview=source || (display.avatar?'data:image/webp;base64,'+display.avatar:'');
  return <Modal title={t('Ảnh đại diện')} close={close} busy={change.pending} sheet>
    <div className="tm-studio-edit tm-stack">
      {preview && <div className="tm-studio-crop"><img src={preview} alt={t('Ảnh đại diện')}
        style={{transform:'scale('+zoom+')',objectPosition:x+'% '+y+'%',transformOrigin:x+'% '+y+'%'}}
        onError={()=>{setSource('');setInvalid(true);}}/></div>}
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
      <button className="tm-button" type="button" disabled={change.pending} onClick={()=>input.current?.click()}><ImagePlus size={18}/>{t('Chọn ảnh')}</button>
      {source && <button className="tm-button tm-primary" type="button" disabled={change.pending || invalid} onClick={()=>void submit(false)}>{t('Lưu ảnh đại diện')}</button>}
      {!source && display.avatar && <button type="button" className="tm-text-button tm-danger-action" disabled={change.pending} onClick={()=>void submit(true)}>{t('Gỡ ảnh đại diện')}</button>}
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

function ArrangeGrid({display,posts,refresh,close}:EditorProps & {posts:Post[]}){
  const t=useTranslate();
  const [order,arrange]=useState(display.grid);
  const choices=posts.filter(p=>p.kind==='photo' && p.mediaIds.length && p.canDelete && p.visibility==='public' && !p.groupId);
  const items=order.map(id=>choices.find(p=>p.id===id));
  const save=useMutation(async()=>api<Display>('/v1/account/display',{method:'PUT',body:{version:display.version,grid:order}}));
  const move=(from:number,to:number)=>{
    const next=[...order];
    next.splice(to,0,...next.splice(from,1));arrange(next);
  };
  const preview=(p?:Post)=>p?<PrivatePhoto publicPost path={'/v1/posts/'+p.id+'/media/'+p.mediaIds[0]} alt=""/>:<span><PanelTop size={20}/></span>;
  return <Modal title={t('Sắp xếp lưới ảnh')} close={close} busy={save.pending} sheet>
    <div className="tm-studio-edit tm-stack">
      <p className="tm-muted">{t('Chọn tối đa 9 bài ảnh công khai để xếp lên đầu hồ sơ.')}</p>
      {order.length>0 && <ol className="tm-studio-ordered">{items.map((p,i)=><li key={order[i]}>
        <span>{i+1}</span>{preview(p)}
        <strong>{p?.body || p?.location || t('Ảnh chuyến đi')}</strong>
        <button type="button" className="tm-icon-button" disabled={!i} aria-label={t('Đưa lên')+' · '+(i+1)} onClick={()=>move(i,i-1)}><ArrowUp size={17}/></button>
        <button type="button" className="tm-icon-button" disabled={i===order.length-1} aria-label={t('Đưa xuống')+' · '+(i+1)} onClick={()=>move(i,i+1)}><ArrowDown size={17}/></button>
        <button type="button" className="tm-icon-button" aria-label={t('Bỏ ghim')+' · '+(i+1)} onClick={()=>arrange(order.filter(id=>id!==order[i]))}><X size={17}/></button>
      </li>)}</ol>}
      <div className="tm-studio-choices">{choices.map((p,index)=>{
        const active=order.includes(p.id);
        return <button type="button" key={p.id} aria-pressed={active} disabled={!active && order.length>=9}
          aria-label={(p.body || p.location || t('Ảnh chuyến đi'))+' · '+(index+1)}
          onClick={()=>arrange(active ? order.filter(id=>id!==p.id):[...order,p.id])}>
          {preview(p)}{active && <Check size={19} aria-hidden/>}
        </button>;
      })}</div>
      <Message error={save.error} retry={save.error instanceof TripMateError && save.error.status===409?()=>{close();refresh();}:undefined}/>
      <button type="button" className="tm-button tm-primary" disabled={save.pending}
        onClick={async()=>{if(await save.run(undefined)){close();refresh();}}}>{t('Lưu thứ tự')}</button>
    </div>
  </Modal>;
}

export function GridOrder({display,posts,refresh}:Omit<EditorProps,'close'> & {posts:Post[]}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  if(!display.grid.length && !posts.some(p=>p.kind==='photo' && p.mediaIds.length && p.canDelete && p.visibility==='public' && !p.groupId))return null;
  return <>
    <button className="tm-icon-button tm-studio-arrange" type="button" aria-label={t('Sắp xếp lưới ảnh')} title={t('Sắp xếp lưới ảnh')} onClick={()=>setOpen(true)}><PanelTop size={19}/></button>
    {open && <ArrangeGrid display={display} refresh={refresh} posts={posts} close={()=>setOpen(false)}/>}
  </>;
}

export function SharedVisits({posts,places,render}:{posts:Post[];places:CatalogPlace[];render:(post:Post)=>ReactNode}){
  const t=useTranslate();
  const [chosen,choose]=useState('');
  const ids=Array.from(new Set(posts.map(p=>p.sharedVisit)));
  const pins=ids.flatMap(id=>places.filter(place=>place.id===id));
  const place=pins.find(p=>p.id===chosen)??pins[0];
  const hits=place?posts.filter(p=>p.sharedVisit===place.id):posts;
  return <section className="tm-studio-map">
    <p className="tm-muted">{t('Chỉ hiện địa điểm tác giả đánh dấu đã ghé trong bài viết bạn được xem.')}</p>
    {pins.some(p=>p.coordinates) && <TravelMap places={pins} selected={place?.id} choose={choose} localOnly/>}
    {place && <div className="tm-studio-places">
      {pins.map(p=><button type="button" key={p.id} aria-pressed={p.id===place.id} onClick={()=>choose(p.id)}>{p.name}</button>)}
    </div>}
    {place && <Link className="tm-studio-place" to={'/places/'+place.id}><MapPin size={17}/>{place.name}<ChevronRight size={17}/></Link>}
    <div className="tm-profile-grid">{hits.map(render)}</div>
  </section>;
}
