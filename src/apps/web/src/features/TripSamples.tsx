import {cardPhotos,compactPhoto} from './catalogPreview';
import {Link} from 'react-router-dom';
import {useState} from 'react';
import {ActionMenu} from '@/components/tripmate/ActionMenu';
import {ArrowUpRight,ArrowRight,MapPin,Compass,Ellipsis,Check} from 'lucide-react';
import type {discoveryTopics} from '@tripmate/api-contract/social';
import {circuits,type Stop} from './cityPlans';
import {tripIntent} from '@tripmate/api-contract/search';
import {useTranslate} from '@/lib/language';
import {Modal} from '@/components/tripmate/Controls';

type Sample={key:string;party?:number;mode?:'rain'|'family'|'coast';city:string;name:string;note:string;source:string;pin?:string;topics:(typeof discoveryTopics)[number][];places:string[];stops:Stop[]};
const vn='https://vietnam.travel/';
const samples:Sample[]=circuits.flatMap(({key,city,name,days,mode})=>days.map((_,i):Sample=>{
  const stops=days.slice(0,i+1).flat();
  const count=i+1;
  const standard=key==='danang'?3:1;
  const source=({danang:'things-to-do/da-nang-itinerary/',dalat:'things-to-do/8-things-to-do-in-dalat/',
    hagiang:'place-to-go/northern-midlands-mountains/ha-giang/',coast:'things-to-do/essential-vung-tau-guide/',
    sapa:'place-to-go/northern-midlands-mountains/sapa/'} as Record<string,string>)[key];
  const topics:Sample['topics']=mode==='family'?['Đi nhóm']:mode==='coast'?['Biển đảo']:
    city==='Đà Lạt'?['Cà phê','Ẩm thực','Đi bộ']:city==='Đà Nẵng'?['Biển đảo','Văn hóa','Thiên nhiên','Đi bộ']:['Văn hóa','Đi bộ'];
  return {key:count===standard?key:key+'-'+count,city,name:count>1 && key==='dalat'?'Từ hồ Xuân Hương đến khu Hòa Bình':name,
    note:mode==='coast'?'Gợi ý đi biển từ TP. Hồ Chí Minh. Chưa đo đường đi từ chỗ bạn.':
      mode==='rain'?'Ưu tiên không gian trong nhà. Kiểm tra giờ mở cửa và thời tiết trước khi đi.':
      mode==='family'?'Có khoảng nghỉ giữa các hoạt động. Kiểm tra giới hạn độ tuổi trước khi đặt vé.':
      key==='hagiang'?'Xuất phát tại Đồng Văn. Chưa tính chặng từ thành phố Hà Giang.':
      'Các mốc giờ là gợi ý. Kiểm tra tuyến đi và giờ mở cửa trước khi chốt.',
    topics,source:!source?'https://en.wikivoyage.org/wiki/'+
      ({'Hà Nội':'Hanoi','TP. Hồ Chí Minh':'Ho_Chi_Minh_City'}[city]??city.normalize('NFD').replace(/\p{M}/gu,'').replaceAll('Đ','D').replaceAll(' ','_')):vn+source,
    pin:stops[0][4],places:stops.map(s=>s[4]!),stops,mode};
}));
// This itinerary references an activity rather than an independently confirmed entrance.
samples.push(
  {key:'family',mode:'family',topics:["Đi nhóm","Biển đảo"],places:["bai-sao","gia-dinh"],city:'Phú Quốc',name:'Ngày đi chơi cùng gia đình',
    note:'Dành khoảng nghỉ giữa các hoạt động. Kiểm tra vé, giới hạn chiều cao và giờ phục vụ theo ngày.',
    source:vn+'things-to-do/beachy-beautiful-phu-quoc/',stops:[
      [1,'10:00',90,'Khu vui chơi VinWonders Phú Quốc'],[1,'12:00',90,'Cả nhà ăn trưa và nghỉ'],[1,'14:00',120,'Công viên nước VinWonders Phú Quốc']]},
);
export const sampleByKey=(key:string|null)=>samples.find(s=>s.key===key);
export function sampleFor(query:string){
  const intent=tripIntent(query,[...samples.map(s=>s.city),'TP. Hồ Chí Minh']);
  const {days,nights,max,subject,locations,rain,near}=intent;
  if(locations.length!==1 || intent.perPerson || (nights!==undefined && nights!==Number(days)-1))return;
  if(near){
    if(locations[0]==='TP. Hồ Chí Minh' && /^(?:di )?bien$/.test(subject) &&
      !rain && max===undefined && (days===undefined || days===1))return sampleByKey('coast');
    return;
  }
  if(subject==='cuoi tuan' && !days && !rain && max===undefined)
    return samples.find(s=>s.city===locations[0] && !s.mode && s.stops.at(-1)![0]===2);
  const group=subject.match(/^(?:nhom |cho |di )?([1-9]|1[0-9]|20) nguoi$/);
  if(group){
    const schedule=samples.find(s=>s.city===locations[0] && s.mode===(rain?'rain':undefined) && s.stops.at(-1)![0]===(days??1));
    if(!schedule)return;
    return {...schedule,party:Number(group[1]),topics:[...new Set<Sample['topics'][number]>([...schedule.topics,'Đi nhóm'])]};
  }
  if(subject && subject!=='gia dinh' || rain && subject)return;
  const mode=rain?'rain':subject==='gia dinh'?'family':undefined;
  return samples.find(s=>s.city===locations[0] && s.mode===mode && s.stops.at(-1)![0]===(days??1));
}
export const defaultSample=sampleByKey('danang')!;
export const suggestedTrips=samples.filter(s=>!s.mode && s.stops.at(-1)![0]===2);
// Only summarize a single civil day with known start times and durations.
export function sampleWindow(stops:Stop[]){
  if(!stops.length || stops.some(([day])=>day!==1))return;
  const times=stops.map(([,time,minutes])=>{
    const [h,m]=time.split(':').map(Number);
    const start=h*60+m;
    return {start,end:start+minutes};
  });
  const start=Math.min(...times.map(t=>t.start));
  const end=Math.max(...times.map(t=>t.end));
  if(!Number.isFinite(end) || end>1440)return;
  const format=(value:number)=>[Math.floor(value/60),value%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {range:format(start)+'–'+format(end),morning:end<=720};
}
function freeTime([day,time,minutes]:Stop,next?:Stop){
  if(!next || day!==next[0])return;
  const toMinutes=(value:string)=>Number(value.slice(0,2))*60+Number(value.slice(3));
  const end=toMinutes(time)+minutes;
  if(toMinutes(next[1])-end>=120)return [Math.floor(end/60),end%60].map(n=>String(n).padStart(2,'0')).join(':')+'–'+next[1];
}
export function SampleTimeline({sample,creating=false}:{sample:Sample;creating?:boolean}){
  const t=useTranslate();
  const period=sampleWindow(sample.stops);
  return <>{period && <div className="tm-sample-period">
    <strong>{period.range}</strong>
    {creating && period.morning && <small>{t('Buổi chiều còn trống. Sau khi tạo chuyến, chọn Thêm hoạt động để xếp tiếp.')}</small>}
  </div>}<ol className="tm-sample-times">{sample.stops.map((stop,i)=>{
    const [day,time,minutes,title,pin]=stop;
    const gap=freeTime(stop,sample.stops[i+1]);
    return <li key={day+time}><time>{time}</time><span>{sample.stops[i-1]?.[0]!==day && <small>{t('Ngày')} {day}</small>}
      {pin?<Link state={{fromTripSample:true}} to={'/places/'+pin}>{title}<ArrowUpRight size={16}/></Link>:<strong>{title}</strong>} <small>{minutes} {t('phút')}</small>
      {gap && <small className="tm-sample-gap">{gap} · {t('Chưa xếp lịch')}</small>}</span></li>})}</ol></>;
}
export function SampleCard({sample=defaultSample,compact=false,budget,showStart=false}:{sample?:Sample;compact?:boolean;budget?:number;showStart?:boolean}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const days=sample.stops.at(-1)![0];
  const period=sampleWindow(sample.stops);
  const [people,setPeople]=useState(sample.party??1);
  return <div className={'tm-trip-sample'+(compact?' compact':'')}>
    <button type="button" onClick={()=>setOpen(true)} className="tm-sample-open">
      {showStart && sample.stops.length ? <span className="tm-sample-start">
        <small>{t('Bắt đầu')}</small><time dateTime={sample.stops[0][1]}>{sample.stops[0][1]}</time>
      </span> : sample.pin && !sample.pin.startsWith('vn-')?<img width="176" height="176" decoding="async" src={compactPhoto(sample.pin)} alt=""/>:<Compass aria-hidden="true"/>}
      <span><small>{t('Lịch mẫu')} · {sample.city} · {period && !showStart?period.range:days+' '+t('ngày',days)}{sample.party && ' · '+sample.party+' '+t('người')}</small><strong>{t(sample.name)}</strong>
      {!compact && budget!==undefined && <small>{t('Chưa xác minh tổng chi phí')}</small>}</span>
      <ArrowRight size={18} aria-hidden="true"/>
    </button>
    {open && <Modal sheet title={period?sample.city+' · '+t('Lịch mẫu'):sample.city+' · '+days+' '+t('ngày',days)} close={()=>setOpen(false)} className="tm-sample-sheet">
      <h3>{t(sample.name)}</h3><p>{t(sample.note)}</p>
      <Link className="tm-button tm-primary" to={'/trips/new?sample='+sample.key+'&destination='+encodeURIComponent(sample.city)}>{t('Dùng lịch này')}</Link>
      {sample.party && <p>{sample.party} {t('người')} · {t('Lịch tham khảo cho nhóm. Chưa xác nhận chỗ trống và giá theo số người.')}</p>}
      {budget!==undefined && <section className="tm-sample-budget">
        <label>{t('Chia ngân sách cho nhóm')}
          <select value={people} onChange={e=>setPeople(Number(e.target.value))}>
            {Array.from({length:20},(_,i)=><option value={i+1} key={i}>{i+1} {t('người')}</option>)}
          </select>
        </label>
        <strong role="status">{Math.max(0,Math.floor(budget/people/days)).toLocaleString('vi-VN')} ₫ / {t('người')} / {t('ngày')}</strong>
        <small>{t('Đây là mức trần chia đều. Chưa có giá để xác nhận lịch này phù hợp với ngân sách của bạn.')}</small>
      </section>}
      {budget===undefined && sample.key==='danang' && <section className="tm-sample-budget">
        <strong>{t('Ví dụ chia ngân sách cho một người')} · 1.800.000 ₫</strong>
        <small>{t('Hai đêm ở')} 800.000 ₫ · {t('Ăn uống')} 600.000 ₫ · {t('Đi lại và vé')} 400.000 ₫</small>
        <small>{t('Số tiền minh họa, chưa gồm vé đến Đà Nẵng. Bạn tự đặt ngân sách khi tạo xong chuyến.')}</small>
      </section>}
      <SampleTimeline sample={sample}/>
      <p className="tm-muted">{t('Giờ và thời lượng do TripMate gợi ý. Bạn có thể đổi sau khi tạo chuyến.')}</p>
      <a href={sample.source} target="_blank" rel="noopener noreferrer" className="tm-inline-action"><MapPin size={16}/>{t('Nguồn địa điểm')} · {new URL(sample.source).hostname} <ArrowUpRight size={16}/></a>
    </Modal>}
  </div>;
}

type Allow=(sample:Sample)=>boolean;
type CommunityChoice={selected:string;select:(key:string)=>void;city?:string;day?:number};
export function SampleCollection({allow,community}:{allow?:Allow;community?:CommunityChoice}){
  const t=useTranslate();
  const [selection,pick]=useState(defaultSample);
  const choices=[defaultSample,...samples.filter(s=>s!==defaultSample && !s.mode && s.stops.at(-1)![0]===1)].filter(s=>!allow || allow(s));
  // Restore only an itinerary key. Reapply today's visibility preferences
  // to both the destination and the itinerary before showing any stops.
  const preferred=community ? sampleByKey(community.selected) : selection;
  const explicit=choices.find(s=>community ? s.city===preferred?.city : s===selection);
  // Change the opening destination at most once a day. Never undo an
  // explicit pick or reintroduce a dismissed stop from another variant.
  const daily=choices.filter(s=>cardPhotos[s.key.split('-')[0]]);
  const base=explicit ?? choices.find(s=>s.city===community?.city) ??
    (community?.day!==undefined && daily.length?daily[community.day%daily.length]:choices[0]);
  const options=community && base?samples.filter(item=>item.city===base.city && item.mode!=='coast' && (!allow || allow(item))):[];
  const sample=options.find(item=>item===preferred)??base;
  const select=(next:Sample)=>community?community.select(next.key):pick(next);
  if(!sample)return null;
  const cover=(s:Sample)=>cardPhotos[s.key.split('-')[0]];
  const marked=choices.filter(s=>!s.key.includes('-') && cover(s));
  const offset=community?.day!==undefined && marked.length?community.day%marked.length:0;
  const featured=[...marked.slice(offset),...marked.slice(0,offset)].slice(0,3);
  if(cover(base) && !featured.includes(base) && featured.length===3)featured[2]=base;
  return <>
    {community && <strong>{t('Gợi ý từ TripMate')}</strong>}
    {community && !!featured.length && <div className="tm-community-places" role="group" aria-label={t('Chọn điểm đến')}>
      {featured.map(s=><button type="button" key={s.key} onClick={()=>select(s)} aria-pressed={base===s}>
        <img src={'/assets/catalog/'+cover(s)+'-thumb.webp'} alt="" loading="lazy"/>
        <span>{s.city}</span>
      </button>)}
    </div>}
    {options.length>1 && <div className="tm-actions" role="group" aria-label={t('Cách khám phá')+' '+sample.city}>
      {options.map(s=><button key={s.key} className="tm-chip" type="button" aria-pressed={s===sample} onClick={()=>select(s)}>
        {s.mode?t(s.mode==='rain'?'Trời mưa':'Đi cùng trẻ nhỏ'):s.stops.at(-1)![0]+' '+t('ngày',s.stops.at(-1)![0])}
      </button>)}
    </div>}
    <div className="tm-sample-browser">
    <SampleCard key={sample.key} sample={sample} compact/>
    <ActionMenu trigger={<Ellipsis aria-hidden="true"/>} label={t('Đổi lịch mẫu')} className="tm-route-menu">
      {choices.map(item=><button key={item.key} type="button" aria-pressed={base===item} onClick={()=>select(item)}>
        {cover(item)?<img loading="lazy" src={compactPhoto(cover(item))} alt=""/>:<Compass size={20}/>}
        <span>{item.city}<small>{item.stops.at(-1)![0]} {t('ngày',item.stops.at(-1)![0])}</small></span>
        {base===item && <Check size={18}/>}
      </button>)}
    </ActionMenu>
  </div>
  {community && <div className="tm-community-stops" aria-live="polite" aria-atomic="true">
    {sample.stops.at(-1)![0]>1 && <small>{t('Ngày')} 1</small>}
    {sample.stops.filter(([day])=>day===1).map(([,time,,title,pin])=>{
      const label=<><time>{time}</time><span>{title}</span></>;
      return pin ? <Link key={time} state={{viaOverview:true}} to={'/places/'+pin}>
        {label}<ArrowUpRight aria-hidden="true" size={16}/>
      </Link> : <div key={time}>{label}</div>;
    })}
  </div>}</>;
}
