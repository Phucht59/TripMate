import {Link} from 'react-router-dom';
import {useState} from 'react';
import {ArrowUpRight,ArrowRight,MapPin,Compass} from 'lucide-react';
import type {discoveryTopics} from '@tripmate/api-contract/social';
import {searchText,tripIntent} from '@tripmate/api-contract/search';
import {useTranslate} from '@/lib/language';
import {Modal} from '@/components/tripmate/Controls';

type Stop=[day:number,time:string,minutes:number,title:string];
type Sample={key:string;city:string;name:string;note:string;source:string;pin?:string;topics:(typeof discoveryTopics)[number][];places:string[];stops:Stop[]};
const vn='https://vietnam.travel/';
const samples:Sample[]=[
  {key:'danang',topics:["Biển đảo","Văn hóa","Thiên nhiên","Đi bộ"],places:["son-tra","bao-tang-cham"],city:'Đà Nẵng',name:'Từ bán đảo ra phố biển',pin:'son-tra',
    note:'Lịch 3 ngày, 2 đêm. Tự chọn chỗ ở và kiểm tra giờ mở cửa trước khi đi.',
    source:vn+'things-to-do/da-nang-itinerary/',stops:[
      [1,'08:00',90,'Bán đảo Sơn Trà'],[1,'16:00',60,'Đi bộ dọc sông Hàn'],
      [2,'08:00',120,'Ngũ Hành Sơn'],[2,'16:30',60,'Bãi biển Mỹ Khê'],
      [3,'09:00',90,'Bảo tàng Điêu khắc Chăm'],[3,'11:30',60,'Ăn trưa trước khi về']]},
  {key:'dalat',topics:["Cà phê","Ẩm thực","Đi bộ"],places:["da-lat","la-viet","ca-phe","an-sang"],city:'Đà Lạt',name:'Một ngày quanh hồ',pin:'da-lat',
    note:'Gợi ý đi bộ và cà phê. Chưa tính vé xe, phòng nghỉ hay giá tại quán.',
    source:vn+'things-to-do/cool-cafes-vietnam/',stops:[
      [1,'07:00',45,'Hồ Xuân Hương'],[1,'08:15',45,'Ăn sáng ở khu Hòa Bình'],[1,'10:00',60,'Là Việt Coffee, 200 Nguyễn Công Trứ']]},
  {key:'rain',topics:["Văn hóa","Đi bộ"],places:["hoi-an","gom-su"],city:'Hội An',name:'Một buổi trong nhà ở phố cổ',
    note:'Ưu tiên hoạt động trong nhà. Kiểm tra giờ đón khách và đường đến khi trời mưa.',
    source:'https://hoianheritage.net/uploads/download/files/ban-tin-3-2015.pdf#page=58',stops:[
      [1,'09:00',60,'Bảo tàng Gốm sứ Mậu dịch, 80 Trần Phú'],[1,'10:30',45,'Nghỉ uống trà trong nhà ở phố cổ']]},
  {key:'family',topics:["Đi nhóm","Biển đảo"],places:["bai-sao","gia-dinh"],city:'Phú Quốc',name:'Ngày đi chơi cùng gia đình',
    note:'Dành khoảng nghỉ giữa các hoạt động. Kiểm tra vé, giới hạn chiều cao và giờ phục vụ theo ngày.',
    source:vn+'things-to-do/beachy-beautiful-phu-quoc/',stops:[
      [1,'10:00',90,'Khu vui chơi VinWonders Phú Quốc'],[1,'12:00',90,'Cả nhà ăn trưa và nghỉ'],[1,'14:00',120,'Công viên nước VinWonders Phú Quốc']]},
  {key:'coast',topics:["Biển đảo","Đi bộ"],places:["vung-tau"],city:'Vũng Tàu',name:'Từ TP. Hồ Chí Minh đi Vũng Tàu',
    note:'Gợi ý biển để cân nhắc từ TP. Hồ Chí Minh. Chưa tính đường từ vị trí của bạn. Đặt lại giờ theo phương tiện.',
    source:vn+'things-to-do/essential-vung-tau-guide/',stops:[
      [1,'09:00',60,'Dạo Bãi Trước, Vũng Tàu'],[1,'11:30',60,'Ăn trưa ở Vũng Tàu'],[1,'15:30',90,'Đi bộ ở Bãi Sau, Vũng Tàu']]},
  {key:'sapa',topics:["Thiên nhiên","Đi bộ"],places:["sa-pa","cat-cat"],city:'Sa Pa',name:'Buổi sáng ở Cát Cát',
    note:'Lịch đi bộ tham khảo. Kiểm tra tình trạng đường và giờ tham quan trước khi khởi hành.',
    source:vn+'place-to-go/northern-midlands-mountains/sapa/',stops:[
      [1,'08:30',120,'Bản Cát Cát, Sa Pa'],[1,'11:30',60,'Ăn trưa ở trung tâm Sa Pa']]}
];
export const sampleByKey=(key:string|null)=>samples.find(s=>s.key===key);
export function sampleFor(query:string){
  const intent=tripIntent(query,[...samples.map(s=>s.city),'TP. Hồ Chí Minh']);
  const city=intent.locations[0],text=searchText(query);
  if(intent.locations.length>1 || intent.perPerson)return;
  if(intent.near && /\bbien\b/.test(text) && /(sai gon|saigon|ho chi minh|hcm)/.test(text))return sampleByKey('coast');
  if(city==='Đà Nẵng' && intent.days===3 && (intent.nights===undefined||intent.nights===2))return sampleByKey('danang');
  if(city==='Đà Lạt' && intent.max!==undefined)return sampleByKey('dalat');
  if(city==='Hội An' && intent.rain)return sampleByKey('rain');
  if(city==='Phú Quốc' && /gia dinh|tre (em|nho)|em be/.test(text))return sampleByKey('family');
  if(text==='sa pa'||text==='sapa')return sampleByKey('sapa');
}
export function SampleTimeline({sample}:{sample:Sample}){
  const t=useTranslate();
  return <ol className="tm-sample-times">{sample.stops.map(([day,time,minutes,title],i)=>
    <li key={day+time}><time>{time}</time><span>{sample.stops[i-1]?.[0]!==day && <small>{t('Ngày')} {day}</small>}
      <strong>{title}</strong> <small>{minutes} {t('phút')}</small></span></li>)}</ol>;
}
export function SampleCard({sample=samples[0],compact=false,budget=false}:{sample?:Sample;compact?:boolean;budget?:boolean}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const days=sample.stops.at(-1)![0];
  return <div className={'tm-trip-sample'+(compact?' compact':'')}>
    <button type="button" onClick={()=>setOpen(true)} className="tm-sample-open">
      {sample.pin?<img src={'/assets/catalog/'+sample.pin+'-thumb.webp'} alt=""/>:<Compass aria-hidden="true"/>}
      <span><small>{t('Lịch mẫu')} · {sample.city} · {days} {t('ngày')}</small><strong>{sample.name}</strong>
      {!compact && <small>{budget?t('Chưa xác minh tổng chi phí'):sample.note}</small>}</span>
      <ArrowRight size={18} aria-hidden="true"/>
    </button>
    {open && <Modal sheet title={sample.city+' · '+days+' '+t('ngày')} close={()=>setOpen(false)} className="tm-sample-sheet">
      <h3>{sample.name}</h3><p>{sample.note}</p>
      {budget && <p>{t('Chưa có giá để xác nhận lịch này phù hợp với ngân sách của bạn.')}</p>}
      {sample.key==='danang' && <section className="tm-sample-budget">
        <strong>{t('Ví dụ chia ngân sách cho một người')} · 1.800.000 ₫</strong>
        <small>{t('Hai đêm ở')} 800.000 ₫ · {t('Ăn uống')} 600.000 ₫ · {t('Đi lại và vé')} 400.000 ₫</small>
        <small>{t('Số tiền minh họa, chưa gồm vé đến Đà Nẵng. Bạn tự đặt ngân sách khi tạo xong chuyến.')}</small>
      </section>}
      <SampleTimeline sample={sample}/>
      <p className="tm-muted">{t('Giờ và thời lượng do TripMate gợi ý. Bạn có thể đổi sau khi tạo chuyến.')}</p>
      <a href={sample.source} target="_blank" rel="noopener noreferrer" className="tm-inline-action"><MapPin size={16}/>{t('Nguồn địa điểm')} · {new URL(sample.source).hostname} <ArrowUpRight size={16}/></a>
      <Link className="tm-button tm-primary" to={'/trips/new?sample='+sample.key+'&destination='+encodeURIComponent(sample.city)}>{t('Dùng lịch này')}</Link>
    </Modal>}
  </div>;
}
