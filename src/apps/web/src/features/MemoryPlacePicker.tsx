import {useState} from 'react';
import {ChevronDown, MapPin} from 'lucide-react';
import {Message, More} from '@/components/tripmate/Controls';
import {usePaged} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useDisconnected, usePageVisibility} from '@/lib/pageVisibility';

type Place = {id:string; name:string; destination:string};
export function MemoryPlacePicker({choose}:{choose:(id:string)=>void}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const offline=useDisconnected();
  usePageVisibility(hidden=>{if(hidden)setOpen(false)});
  const feed=usePaged<Place>(open && !offline ? '/v1/account/memory-places':null,'checked');
  const choices=new Map(feed.items.map(place=>[place.id,place]));
  return <div className="tm-memory-places">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <MapPin size={18} aria-hidden="true"/>{t('Chọn điểm từ album riêng')}
      <ChevronDown size={16} aria-hidden="true"/>
    </button>
    {open && <>
      <p>{t('Chỉ gắn địa điểm bạn chọn. Ảnh, ghi chú và ngày ghé vẫn riêng tư.')}</p>
      {offline && <p role="status">{t('Kết nối lại để xem địa điểm trong album.')}</p>}
      <Message loading={feed.loading} error={feed.error??feed.more.error}
        retry={feed.error?feed.refresh:()=>void feed.more.run(undefined)}/>
      {feed.data && !choices.size && !feed.cursor && <p role="status">{t('Album chưa có địa điểm để gắn.')}</p>}
      {[...choices.values()].map(place=><button key={place.id} type="button"
        onClick={()=>choose(place.id)}>{place.name} · {place.destination}</button>)}
      <More cursor={feed.cursor} pending={feed.more.pending} onMore={()=>void feed.more.run(undefined)}/>
    </>}
  </div>;
}
