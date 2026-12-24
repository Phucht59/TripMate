import {useTranslate} from '@/lib/language';
import {travelText} from '@tripmate/api-contract/search';

// Only literal phrases in the reader's current page set. No inferred ratings.
const topics:Record<string,string[]>={
  'Chi phí':['vé','giá vé','giá cả','chi phí','đồng','miễn phí','tiền','vnd','đắt','rẻ'],
  'Thời điểm':['buổi sáng','sáng sớm','buổi tối','chiều tối','đông người','mở cửa','đóng cửa','giờ','mùa'],
  'Đi lại':['đi bộ','bến xe','gửi xe','thuê xe','xe buýt','xe đạp','taxi','bến tàu','xe máy'],
  'Ăn uống':['đồ ăn','quán ăn','nhà hàng','cà phê','ăn sáng','bữa trưa','bữa tối','món ăn'],
};
export function matchesTopic(text:string,topic:string){
  if(!topic)return true;
  const line=' '+travelText(text)+' ';
  // Folding tones conflates đông (crowded) with đồng (currency), and về with vé.
  const exact=' '+text.normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu,' ')+' ';
  return topics[topic]?.some(word=>word.includes(' ')
    ?line.includes(' '+travelText(word)+' ')
    :exact.includes(' '+word+' '))??false;
}
type Props={texts:string[];value:string;onChange:(value:string)=>void;title:string};
export function PlaceTopics({texts,value,onChange,title}:Props){
  const t=useTranslate();
  const available=Object.keys(topics).filter(key=>key===value || texts.some(text=>matchesTopic(text,key)));
  if(!value && (texts.length<3 || !available.length))return null;
  return <div className="tm-place-topics" role="group" aria-label={t(title)}>
    {['',...available].map(topic=><button key={topic} type="button" className="tm-chip" aria-pressed={topic===value}
      onClick={()=>onChange(topic)}>{t(topic||'Tất cả')}</button>)}
    {value && <small role="status">{t('Khớp từ khóa trong nội dung đã tải')} · {texts.filter(text=>matchesTopic(text,value)).length}/{texts.length}</small>}
  </div>;
}
