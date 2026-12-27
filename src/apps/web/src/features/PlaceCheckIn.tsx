import {lazy,Suspense,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Stamp,LockKeyhole,Search,ChevronRight,Check} from 'lucide-react';
import type {PostcardView,CardDesign} from '@tripmate/api-contract/journey';
import type {CardPlace} from './postcardArt';
import {api} from '@/lib/api';
import {useSession} from '@/lib/session';
import {useLanguage} from '@/lib/language';
import {Modal,Message} from '@/components/tripmate/Controls';
import './postmark.css';

const Desk=lazy(()=>import('./PostcardStudio').then(m=>({default:m.StampDesk})));
type Stop=Omit<CardPlace,'placeId'>&{id:string;aliases?:string[]};
const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
export function PlaceCheckIn({place,places,onChange,initial}:{place?:Stop;places?:Stop[];onChange?:()=>void;initial?:CardDesign}){
  const generation=useSession(s=>s.generation);
  return <CheckIn key={generation+':'+place?.id} place={place} places={places} onChange={onChange} initial={initial}/>;
}
function CheckIn({place,places,onChange,initial}:{place?:Stop;places?:Stop[];onChange?:()=>void;initial?:CardDesign}){
  const en=useLanguage(s=>s.language==='en');
  const signed=useSession(s=>!!(s.verified && s.user));
  const location=useLocation();
  const [dialog,open]=useState(false);
  const [selected,select]=useState(place);
  const [query,search]=useState('');
  const [card,set]=useState<PostcardView>();
  const [error,report]=useState<Error>();
  const [busy,wait]=useState(false);
  const [saved,finish]=useState(false);
  const [count,more]=useState(12);
  const list=dialog&&!selected?places?.filter(p=>plain([p.name,p.destination,...p.aliases??[]].join(' ')).includes(plain(query.trim())))??[]:[];
  async function confirm(){
    if(!selected || busy)return;
    wait(true);report(undefined);
    try{
      const view=await api<PostcardView>('/v1/check-ins/'+encodeURIComponent(selected.id),{method:'POST'});
      set(view);open(false);finish(true);
    }catch(e){report(e as Error)}finally{wait(false)}
  }
  function close(){
    if(busy)return;
    open(false);report(undefined);set(undefined);select(place);search('');more(12);
    if(card)onChange?.();
  }
  const label=place?(saved?(en?'Open postcard':'Mở bưu thiếp'):initial?(en?'Check in & design':'Check-in và thiết kế'):(en?'Check in':'Check-in')):(en?'Check in for a postcard':'Check-in nhận bưu thiếp');
  return <>
    <button type="button" className="tm-postmark-cta" onClick={()=>{if(saved&&place&&selected&&signed)void confirm();else open(true)}} disabled={busy}>
      {saved&&place?<Check size={18}/>:<Stamp size={18}/>}{busy?'…':label}
    </button>
    {initial && saved && !card && <Link className="tm-postmark-collection" to="/profile?view=visits">{en?'View my postcards':'Xem bộ bưu thiếp của tôi'} ↗</Link>}
    {!dialog && error && <Message error={error} retry={()=>void confirm()}/>}
    {dialog && <Modal title={selected?(en?'Check in for a postcard':'Check-in nhận bưu thiếp'):(en?'Where did you go?':'Bạn đã ghé đâu?')}
      className="tm-postmark-dialog" close={close} busy={busy}>
      {selected?<div className="tm-postmark-confirm">
        {selected.photo && <img src={selected.photo} alt=""/>}
        <h3>{selected.name}</h3><p>{selected.destination}</p>
        <p className="tm-stamp-note"><LockKeyhole size={18}/>{en?'Only you can see this check-in. If you already have a postcard here, it will reopen.':'Check-in này chỉ mình bạn thấy. Nếu đã có bưu thiếp ở đây, bạn sẽ mở lại tấm cũ.'}</p>
        <Message error={error} retry={()=>void confirm()}/>
        {signed?<button className="tm-postmark-cta" type="button" disabled={busy} onClick={()=>void confirm()}><Stamp size={18}/>{busy?'…':en?'I visited this place':'Tôi đã ghé nơi này'}</button>:
        <Link to="/auth" className="tm-postmark-cta" state={{returnTo:location.pathname+'?chapter=postcard'}}>{en?'Sign in to check in':'Đăng nhập để check-in'}</Link>}
        {!place && <button type="button" className="tm-text-button" disabled={busy} onClick={()=>{select(undefined);report(undefined)}}>{en?'Choose another place':'Chọn nơi khác'}</button>}
      </div>:<div className="tm-postmark-picker">
        <label><Search size={19}/><input type="search" value={query} onChange={e=>{search(e.target.value);more(12)}} placeholder={en?'Find a place or city':'Tìm địa điểm hoặc thành phố'} aria-label={en?'Search places':'Tìm địa điểm'}/></label>
        {list.slice(0,count).map(p=><button type="button" key={p.id} onClick={()=>select(p)}>
          {p.photo && <img loading="lazy" alt="" src={p.photo.replace('.webp','-thumb.webp')} onError={e=>{if(e.currentTarget.getAttribute('src')!==p.photo)e.currentTarget.src=p.photo!}}/>}
          <span>{p.name}<small>{p.destination}</small></span><ChevronRight size={17}/>
        </button>)}
        {!list.length && <p role="status">{en?'Try a different place name.':'Thử tên địa điểm hoặc khu vực khác.'}</p>}
        {count<list.length && <button type="button" onClick={()=>more(count+24)}>{en?'More places':'Xem thêm địa điểm'}</button>}
      </div>}
    </Modal>}
    {card && selected && <Suspense fallback={<Message loading/>}><Desk stamp={card} initial={initial} place={{...selected,placeId:selected.id}}
      close={close} onRemove={()=>finish(false)}/></Suspense>}
  </>;
}
