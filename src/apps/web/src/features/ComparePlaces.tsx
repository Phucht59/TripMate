import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowUpRight,MapPin,Plus,Scale,Route} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {hasCoordinates} from '@/lib/placeCoordinates';
import {useTranslate} from '@/lib/language';
import {distance} from './driving';

type Pin=CatalogPlace & {coordinates:[number,number]};
function metres([a,b]:Pin['coordinates'],[c,d]:Pin['coordinates']){
  const rad=Math.PI/180;
  const h=Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.min(1,Math.sqrt(h))));
}

export function ComparePlaces({places,focus,add}:{
  places:CatalogPlace[];focus:(id:string)=>void;add?:(place:CatalogPlace)=>void
}){
  const t=useTranslate();
  const [open,show]=useState(false);
  const [chosen,choose]=useState<string[]>([]);
  const pins=places.filter((p):p is Pin=>!p.match && hasCoordinates(p.coordinates));
  if(pins.length<2)return null;
  // Keep only IDs in state. A visibility change must remove a pin from the sheet immediately.
  const a=pins.find(p=>p.id===chosen[0])??pins[0];
  const b=pins.find(p=>p.id!==a.id && p.id===chosen[1])??pins.find(p=>p.id!==a.id)!;
  return <div className="tm-pin-count">
    <span>{pins.length} {t('điểm có ghim')}</span>
    <button type="button" aria-haspopup="dialog" onClick={()=>show(true)}><Scale size={17}/>{t('So sánh')}</button>
    {open && <Modal sheet title={t('So sánh địa điểm')} close={()=>show(false)} className="tm-compare-sheet">
      <p role="status"><Route size={20} aria-hidden="true"/>{t('Cách nhau khoảng')} {distance(metres(a.coordinates,b.coordinates),document.documentElement.lang)} {t('theo đường thẳng')}</p>
      {[a,b].some(pin=>(pin.destination==='Hạ Long' && pin.category==='Thiên nhiên') || /(?:vịnh|đảo|làng chài|bến tàu|du thuyền|kayak)/iu.test([pin.name,...pin.aliases??[]].join(' '))) &&
        <small className="tm-over-water">{t('Nếu đi đường thủy, hãy kiểm tra bến, tuyến và giờ tàu trước khi xếp lịch.')}</small>}
      {[a,b].map((p,i)=><section key={i}>
        <label>{t('Địa điểm')} {i+1}
          <select value={p.id} onChange={e=>choose(i?[a.id,e.target.value]:[e.target.value,b.id])}>
            {pins.map(pin=><option key={pin.id} value={pin.id} disabled={pin.id===(i?a:b).id}>{pin.name} · {pin.destination}</option>)}
          </select>
        </label>
        <Link to={'/places/'+p.id} state={{fromExplore:true}}>
          <img src={p.photo} alt=""/><span><strong>{p.name}</strong>{p.destination} · {t(p.category)}</span><ArrowUpRight size={18}/>
        </Link>
        {p.lead && <p>{p.lead}</p>}
        <div className="tm-actions">
          <button type="button" className="tm-button" onClick={()=>{show(false);focus(p.id)}}><MapPin size={16}/>{t('Xem bản đồ')}</button>
          {add && <button type="button" className="tm-button" onClick={()=>{show(false);add(p)}}><Plus size={16}/>{t('Thêm vào chuyến đi')}</button>}
        </div>
      </section>)}
    </Modal>}
  </div>;
}

export function MapCredits(){
  return <small className="tm-pin-credits">
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> ·{' '}
    <a href="https://en.wikivoyage.org/wiki/Vietnam" target="_blank" rel="noreferrer">Wikivoyage</a>{' '}
    (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>)
  </small>;
}
