import {useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ArrowDown,ArrowUp,ArrowRight,Plus,Minus,ChevronDown,MapPinned} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import {useLanguage} from '@/lib/language';
import {usePageLayer} from '@/lib/pageLayer';
import {readGuestPlan,rememberGuestPlan} from '@/state/guestPlans';
import {cardPhotos,compactPhoto} from './catalogPreview';
import {dayCities,dayPlan,dayStops,initialOuting,maxOutingStops} from './dayPlan';
import './firstOuting.css';

export function OutingSummary({plan}:{plan:NonNullable<ReturnType<typeof dayPlan>>}){
  const en=useLanguage(s=>s.language==='en');
  const {key}=useLocation();
  return <section className="tm-resume-outing" aria-label={en?'Your morning':'Lịch một buổi'}>
    <header>
      <strong>{plan.city} · {plan.stops.length} {en?(plan.stops.length===1?'stop':'stops'):'điểm'}</strong>
      <Link to="/auth" replace state={{tmLayer:{path:'/auth',entry:key,stack:['outing']}}}
        onClick={()=>rememberGuestPlan('outing',{order:plan.places,extra:plan.key})}>
        {en?'Edit plan':'Sửa lịch'}
      </Link>
    </header>
    <ol>{plan.stops.map(([,time,,name,id])=>
      <li key={id}><time>{time}</time><span>{name}</span></li>)}</ol>
    <small>{en?'Sign in to choose a date and save.':'Đăng nhập để chọn ngày và lưu.'}</small>
  </section>;
}

export function FirstOuting(){
  const en=useLanguage(s=>s.language==='en');
  const {open,change}=usePageLayer('outing');
  const [{city,ids,edited},update]=useState(()=>initialOuting(readGuestPlan('outing')));
  const [undo,setUndo]=useState<string[]>([]);
  const cover=cardPhotos[city];
  const options=dayStops(city);
  function choose(next:string[],area=city){
    setUndo(area===city && next.length<ids.length?ids:[]);
    update({city:area,ids:next,edited:true});
    rememberGuestPlan('outing',next.length?{order:next,extra:area}:undefined);
  }
  const draft=dayPlan(city,ids);
  function select(key:string){
    choose(dayStops(key).slice(0,2).map(s=>s[4]!),key);
  }
  function move(index:number){
    const next=ids.slice(),other=index?index-1:1;
    [next[index],next[other]]=[next[other],next[index]];
    choose(next);
  }
  return <div className="tm-outing">
    <button type="button" className="tm-outing-cover" onClick={()=>change(true)} aria-haspopup="dialog">
      {cover?<img width="72" height="72" src={compactPhoto(cover)} alt=""/>:<MapPinned size={32} aria-hidden/>}
      {edited && draft?<span><strong>{en?'Continue planning':'Tiếp tục lên lịch'} · {draft.city}</strong>
        <small>{draft.stops[0][1]} · {draft.stops.length} {en?(ids.length===1?'stop':'stops'):'điểm dừng'}</small></span>
        :<span><strong>{en?'Plan a morning':'Thử xếp lịch một buổi'}</strong>
        <small>{en?'No account needed':'Không cần tài khoản'}</small></span>}
      <ArrowRight size={19} aria-hidden/>
    </button>
    {open && <Modal title={en?'A morning out':'Một buổi đi chơi'} sheet className="tm-outing-sheet" close={()=>change(false)}
      footer={draft && <Link className="tm-button tm-primary" to="/auth" replace state={{returnTo:'/trips/new?sample='+city+'&destination='+encodeURIComponent(draft.city),dayPicks:ids}}>{en?'Sign in to save':'Đăng nhập để lưu'}</Link>}>
      <label className="tm-outing-city"><select aria-label={en?'City':'Thành phố'} value={city} onChange={e=>select(e.target.value)}>
        {dayCities.map(c=><option value={c.key} key={c.key}>{c.city}</option>)}
      </select><ChevronDown size={18} aria-hidden/></label>
      {draft && <ol aria-live="polite">{draft.stops.map(([,time,minutes,name,id],i)=>
        <li key={id}><time>{time}</time><span><strong>{name}</strong><small>{minutes} {en?'min':'phút'}</small></span>
          {ids.length>1 && <button className="tm-icon-button" type="button" aria-label={(en?'Move ':'Đổi vị trí ')+name} onClick={()=>move(i)}>{i?<ArrowUp size={17}/>:<ArrowDown size={17}/>}</button>}
          <button className="tm-icon-button" type="button" aria-label={(en?'Remove ':'Bỏ ')+name} onClick={()=>choose(ids.filter(s=>s!==id))}><Minus size={17}/></button>
        </li>)}</ol>}
      {ids.length<maxOutingStops && <div className="tm-outing-choices">{options.filter(s=>!ids.includes(s[4]!)).map(s=>
        <button type="button" key={s[4]} onClick={()=>choose([...ids,s[4]!])}><Plus size={17} aria-hidden/>{s[3]}</button>)}</div>}
      <p>{en?'Suggested times only. Check travel and opening hours.':'Giờ gợi ý, chưa tính đường đi và giờ mở cửa.'}</p>
      <div className="tm-outing-next">
        {undo.length>0 && <button type="button" className="tm-button" onClick={()=>choose(undo)}>{en?'Undo removal':'Hoàn tác xóa'}</button>}
        {draft && <button type="button" className="tm-text-button" onClick={()=>choose([])}>{en?'Clear':'Xóa lịch'}</button>}
      </div>
    </Modal>}
  </div>;
}
