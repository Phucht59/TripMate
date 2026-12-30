import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDown,ArrowUp,ArrowRight,Plus,Minus,ChevronDown} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import {useLanguage} from '@/lib/language';
import {usePageLayer} from '@/lib/pageLayer';
import {compactPhoto} from './catalogPreview';
import {dayCities,dayPlan,dayStops} from './dayPlan';
import './firstOuting.css';

export function FirstOuting(){
  const en=useLanguage(s=>s.language==='en');
  const {open,change}=usePageLayer('outing');
  const [city,setCity]=useState('dalat');
  const options=dayStops(city);
  const [ids,choose]=useState<string[]>(()=>options.slice(0,2).map(stop=>stop[4]!));
  const draft=dayPlan(city,ids);
  function select(key:string){
    setCity(key);
    choose(dayStops(key).slice(0,2).map(s=>s[4]!));
  }
  function move(index:number){
    const next=ids.slice(),other=index?index-1:1;
    [next[index],next[other]]=[next[other],next[index]];
    choose(next);
  }
  return <div className="tm-outing">
    <button type="button" className="tm-outing-cover" onClick={()=>change(true)} aria-haspopup="dialog">
      <img width="72" height="72" src={compactPhoto('da-lat')} alt=""/>
      <span><strong>{en?'Plan a morning':'Thử xếp lịch một buổi'}</strong>
        <small>{en?'Pick your stops · No account needed':'Tự chọn điểm · Chưa cần tài khoản'}</small></span>
      <ArrowRight size={19} aria-hidden/>
    </button>
    {open && <Modal title={en?'A morning out':'Một buổi đi chơi'} sheet className="tm-outing-sheet" close={()=>change(false)}>
      <label className="tm-outing-city"><select aria-label={en?'City':'Thành phố'} value={city} onChange={e=>select(e.target.value)}>
        {dayCities.map(c=><option value={c.key} key={c.key}>{c.city}</option>)}
      </select><ChevronDown size={18} aria-hidden/></label>
      {draft && <ol aria-live="polite">{draft.stops.map(([,time,minutes,name,id],i)=>
        <li key={id}><time>{time}</time><span><strong>{name}</strong><small>{minutes} {en?'min':'phút'}</small></span>
          {ids.length>1 && <button className="tm-icon-button" type="button" aria-label={(en?'Move ':'Đổi vị trí ')+name} onClick={()=>move(i)}>{i?<ArrowUp size={17}/>:<ArrowDown size={17}/>}</button>}
          <button className="tm-icon-button" type="button" aria-label={(en?'Remove ':'Bỏ ')+name} onClick={()=>choose(ids.filter(s=>s!==id))}><Minus size={17}/></button>
        </li>)}</ol>}
      {ids.length<3 && <div className="tm-outing-choices">{options.filter(s=>!ids.includes(s[4]!)).map(s=>
        <button type="button" key={s[4]} onClick={()=>choose([...ids,s[4]!])}><Plus size={17} aria-hidden/>{s[3]}</button>)}</div>}
      <p>{en?'Suggested times only. Check travel and opening hours.':'Giờ gợi ý, chưa tính đường đi và giờ mở cửa.'}</p>
      <div className="tm-outing-next">
        <button type="button" className="tm-text-button" onClick={()=>choose([])}>{en?'Clear':'Xóa lịch'}</button>
        {draft && <Link className="tm-button tm-primary" to="/auth" replace state={{returnTo:'/trips/new?sample='+city+'&destination='+encodeURIComponent(draft.city),dayPicks:ids}}>{en?'Sign in to save':'Đăng nhập để lưu'}</Link>}
      </div>
    </Modal>}
  </div>;
}