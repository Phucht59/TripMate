import {cafeCurrent,cafeListing,WalkingLink} from './CafeFacts';
import {usePageLayer} from '@/lib/pageLayer';
import {useId,useState} from 'react';
import {MoneyInput} from './MoneyInput';
import {comparisonLimit,compareRange,displayedLimit} from './venueBudget';
import {Link} from 'react-router-dom';
import {ArrowUpRight,ChevronDown,MapPin,Plus,Scale,Route} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates,metres} from '@/lib/placeCoordinates';
import {useLanguage,useTranslate} from '@/lib/language';
import {companionEnabled} from '@/lib/companion';
import {distance} from './driving';
import {placeArea} from './nearby/neighbourhood';
import {CompareEvidence,useComparisonPlace} from './VisitEvidence';

type Pin=CatalogPlace & {coordinates:[number,number]};

export function ComparePlaces({places,focus,add,directory,chosen,choose,sideMap,initialLimit,strict=false}:{
  strict?:boolean;
  initialLimit?:number;
  sideMap?:boolean;
  chosen:string[];choose:(ids:string[])=>void;
  places:CatalogPlace[];focus:(id:string)=>void;add?:(place:CatalogPlace)=>void;directory?:boolean
}){
  const t=useTranslate();
  const en=useLanguage(s=>s.language==='en');
  const {open,change:show}=usePageLayer('compare');
  const [arrival,setArrival]=useState('');
  const admission=useState('');
  const servings=useState(initialLimit===undefined?'':String(displayedLimit(initialLimit,strict)));
  const spending=useState(initialLimit===undefined?'':String(displayedLimit(initialLimit,strict)));
  const amountError=useId();
  const [expanded,setExpanded]=useState<boolean>();
  const pins=places.filter((p):p is Pin=>!p.match && hasCoordinates(p.coordinates));
  const unpinned=companionEnabled?places.length-pins.length:0;
  const mapNotice=unpinned>0 && <small className="tm-unmapped-results">
    {en?unmappedLabel(unpinned):unpinned+' kết quả chưa có ghim riêng nên chỉ hiện trong danh sách.'}
  </small>;
  // Keep only IDs in state. A visibility change must remove a pin from the sheet immediately.
  // Prefer a meaningful comparison in a mixed city directory. Never replace
  // a user's own choice or break distance order around a selected landmark.
  const candidates=!chosen.length && companionEnabled && cafeCurrent() && !pins.some(p=>p.nearby) ?
    pins.filter(p=>p.category==='Cà phê' && cafeListing(p.id)):[];
  const first=candidates[0];
  const pair=first && candidates.find(p=>p!==first && p.destination===first.destination);
  const a=pins.find(p=>p.id===chosen[0])??(pair ? first : pins[0]);
  const b=pins.find(p=>p.id!==a.id && p.id===chosen[1])??pair??pins.find(p=>p.id!==a.id);
  const read=companionEnabled && open && !!b;
  const left=useComparisonPlace(read?a.id:undefined);
  const right=useComparisonPlace(read?b.id:undefined);
  if(!a || !b)return mapNotice || null;
  const cafes=companionEnabled && a.category==='Cà phê' && b.category==='Cà phê';
  const menusCurrent=companionEnabled && cafeCurrent();
  const firstMenu=menusCurrent && left.missing && !!cafeListing(a.id);
  const secondMenu=menusCurrent && right.missing && !!cafeListing(b.id);
  const listings=cafes && firstMenu && secondMenu;
  // Changing venue type must never reinterpret a drinks budget as admission.
  const meal=a.category==='Ẩm thực' && b.category==='Ẩm thực';
  const [limit,setLimit]=meal ? servings : listings ? spending : admission;
  const priceLabel=meal?(en?'Budget per serving (VND)':'Mức chi mỗi phần (₫)'):
    listings?(en?'Budget per person (VND)':'Mức chi mỗi người (₫)'):
      en?'Admission limit (VND)':'Phí vào cửa tối đa (₫)';
  const lessThan=strict && (meal || listings);
  const invalidLimit=!!limit && (!/^\d{1,12}$/.test(limit) || (lessThan && Number(limit)===0));
  const effective=invalidLimit?'':comparisonLimit(limit,lessThan);
  const sharedMissing=cafes && !firstMenu && !secondMenu && left.missing && right.missing;
  const origin=a.nearby && b.nearby && a.nearby.anchor===b.nearby.anchor?a.nearby.anchor:null;
  const maxDistance=Math.max(a.nearby?.meters??0,b.nearby?.meters??0);
  const checking=cafes && (left.loading || right.loading);
  const showCriteria=sharedMissing ? (expanded ?? Boolean(arrival || limit)) : !checking;
  const close=()=>{show(false);setExpanded(undefined)};
  const location=(place:Pin)=>{
    const area=cafes && a.destination===b.destination && placeArea(place);
    return area?t(area):place.destination+' · '+t(place.category);
  };
  const cafeCity=cafes && pins.every(p=>p.category==='Cà phê' && p.destination===a.destination)?a.destination:null;
  const counts=initialLimit!==undefined && directory && pins.every(p=>p.category==='Cà phê')
    ?pins.filter(p=>['within','depends'].includes(compareRange(menusCurrent?cafeListing(p.id):undefined,initialLimit))).length:undefined;
  const ceiling=initialLimit===undefined?'':displayedLimit(initialLimit,strict).toLocaleString(en?'en-US':'vi-VN')+' ₫';
  return <div className="tm-pin-count">
    {directory?<h2>{counts!==undefined?<>{counts} {en?'cafés with options':'quán có món'} {strict?(en?'under':'dưới'):(en?'up to':'tối đa')} {ceiling}</>
       :cafeCity?<>{pins.length} {en?'cafés in':'quán ở'} {cafeCity}</>:<>{pins.length} {t(cafes?'quán cà phê':'địa điểm',pins.length)}</>}</h2>:
      <span>{pins.length} {t('điểm có ghim')}</span>}
    <button type="button" aria-haspopup="dialog" aria-label={t('So sánh')} title={t('So sánh')} onClick={()=>show(true)}><Scale size={18} aria-hidden/><span>{t('So sánh')}</span></button>
    {mapNotice}
    {open && <Modal sheet title={t('So sánh địa điểm')} close={close} className="tm-compare-sheet">
      <div className="tm-compare-intro" data-cafes={cafes || undefined}>
        <div className="tm-compare-distance">
          <Route size={21} aria-hidden="true"/>
          <strong role="status">{cafes?(en?'Between cafés · ':'Giữa hai quán · '):origin && (en?'Between places · ':'Giữa hai điểm · ')}<span>{distance(metres(a.coordinates,b.coordinates),document.documentElement.lang)}</span> {t('theo đường thẳng')}</strong>
          {companionEnabled && <WalkingLink key={a.id+'/'+b.id} from={a} to={b}/>}
        </div>
        {companionEnabled && <div className="tm-compare-options">
          {sharedMissing && <button type="button" className="tm-compare-disclosure" aria-expanded={showCriteria}
            onClick={()=>setExpanded(!showCriteria)}>
            <span>{en?'Hours and prices':'Giờ mở cửa và giá'}</span>
            <span>{en?'Unknown':'Chưa rõ'}</span><ChevronDown size={16} aria-hidden/>
          </button>}
          {showCriteria && <div className="tm-compare-criteria">
            <label>{en?'Arrival (local time)':cafes?'Giờ địa phương':'Giờ ghé (giờ địa phương)'}
              <input type="time" aria-label={!en && cafes?'Giờ địa phương khi ghé quán':undefined} value={arrival} onChange={event=>setArrival(event.currentTarget.value)}/>
            </label>
            {!sharedMissing && <label>{lessThan?(meal?(en?'Under · per serving (₫)':'Dưới · mỗi phần (₫)'):(en?'Under · per person (₫)':'Dưới · mỗi người (₫)')):priceLabel}
              <MoneyInput currency="VND" amount={limit} onChange={setLimit} maxVnd={999_999_999_999}
                allowUnits aria-invalid={invalidLimit}
                aria-label={priceLabel+(lessThan?(en?' · Under':' · Dưới'):'')}
                aria-describedby={invalidLimit?amountError:undefined}/>
              {invalidLimit && <small id={amountError} role="alert">{en?'Enter up to 12 digits, e.g. 50k.':'Nhập tối đa 12 chữ số, ví dụ 50k.'}</small>}
            </label>}
            {cafes && !listings && <small className="tm-drink-note" role="status" data-both-missing={sharedMissing || undefined}>
              {sharedMissing
                ? en?'Neither café has confirmed hours, admission or drink prices.':'Chưa rõ giờ mở cửa, phí vào cửa và giá đồ uống của cả hai quán.'
                : firstMenu || secondMenu ? (en?'Only one café lists prices.':'Chỉ một quán có giá tham khảo.')
                : en?'Drink prices unavailable.':'Chưa có giá đồ uống.'}
            </small>}
          </div>}
        </div>}
      </div>
      {[a,b].some(pin=>(pin.destination==='Hạ Long' && pin.category==='Thiên nhiên') || /(?:vịnh|đảo|làng chài|bến tàu|du thuyền|kayak)/iu.test([pin.name,...pin.aliases??[]].join(' '))) &&
        <small className="tm-over-water">{t('Nếu đi đường thủy, hãy kiểm tra bến, tuyến và giờ tàu trước khi xếp lịch.')}</small>}
      {origin && <div className="tm-compare-landmark">
        <MapPin size={18} aria-hidden/>
        <div><small>{en?'Straight-line distances from':'Khoảng cách theo đường thẳng từ'}</small><strong>{origin}</strong></div>
      </div>}
      {listings && <div className="tm-compare-glance">
        {[a,b].map(pin=>{
          const row=cafeListing(pin.id);
          return row && <div key={pin.id}>
            <strong>{pin.name}</strong><span>{row.from} – {row.to}</span>
            <span>{row.low}.000–{row.high}.000 ₫</span>
          </div>;
        })}
      </div>}
      <div className="tm-compare-pair" data-cafes={listings || undefined}>{[a,b].map((p,i)=><section key={i} aria-label={p.name}>
        <div className="tm-compare-head">
          <label>
            {p.photo && !p.photo.startsWith('/assets/pins/') && <img src={p.photo} alt=""/>}
            <span aria-hidden="true"><strong>{p.name}</strong><small>{location(p)}</small></span>
            <ChevronDown size={17} aria-hidden="true"/>
            <select value={p.id} aria-label={t('Địa điểm')+' '+(i+1)} onChange={e=>choose(i?[a.id,e.target.value]:[e.target.value,b.id])}>
              {pins.map(pin=><option key={pin.id} value={pin.id} disabled={pin.id===(i?a:b).id}>{pin.name} · {pin.destination}</option>)}
            </select>
          </label>
          <Link to={'/places/'+p.id} state={{fromExplore:true}} aria-label={(en?'View ':'Xem ')+p.name} title={p.name}>
            <ArrowUpRight size={20} aria-hidden="true"/>
          </Link>
        </div>
        {origin && p.nearby && <div className="tm-compare-origin" data-closer={p.nearby.meters<maxDistance}>
          <span className="tm-compare-range" aria-hidden><i style={{transform:'scaleX('+p.nearby.meters/(maxDistance||1)+')'}}/></span>
          <b>{distance(p.nearby.meters,document.documentElement.lang)}</b>
        </div>}
        {companionEnabled && <CompareEvidence place={i?right:left} arrival={arrival} meal={p.category==='Ẩm thực'}
          limit={listings || !(i?secondMenu:firstMenu)?effective:''} sharedMissing={sharedMissing}/>}
        <div className="tm-compare-description">{p.lead && !p.nearby && <p>{p.lead}</p>}</div>
        <div className="tm-actions">
          <button type="button" className="tm-button" aria-label={t('Xem bản đồ')+' · '+p.name} onClick={()=>{if(sideMap)close();focus(p.id)}}><MapPin size={16} aria-hidden/>{cafes?t('Bản đồ'):t('Xem bản đồ')}<span className="tm-map-venue">{p.name}</span></button>
          {add && <button type="button" className="tm-button" onClick={()=>{close();add(p)}}><Plus size={16} aria-hidden/>{cafes?(en?'Add to trip':'Thêm vào chuyến'):t('Thêm vào chuyến đi')}</button>}
        </div>
      </section>)}</div>
    </Modal>}
  </div>;
}

function unmappedLabel(count:number){
  return count===1?'1 result has no separate pin and only appears in the list.':
    count+' results have no separate pin and only appear in the list.';
}

export function MapCredits(){
  return <small className="tm-pin-credits">
    <span className="tm-credit-osm"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> ·{' '}</span>
    <a href="https://en.wikivoyage.org/wiki/Vietnam" target="_blank" rel="noreferrer">Wikivoyage</a>{' '}
    (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>)
  </small>;
}
