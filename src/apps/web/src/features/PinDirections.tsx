import { useState } from 'react';
import { Check, Copy, Navigation, ArrowUpRight } from 'lucide-react';
import { Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';

export function PinDirections({ name, point }: { name:string; point:[number,number] }) {
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const [copied,setCopied]=useState<boolean>();
  const destination=point.join(',');
  async function copy(){
    try {
      await navigator.clipboard.writeText(destination);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return <>
    <button type="button" className="tm-button tm-directions" aria-label={t('Chỉ đường')} title={t('Chỉ đường')} aria-haspopup="dialog"
      onClick={()=>{setCopied(undefined);setOpen(true)}}>
      <Navigation size={17}/><span>{t('Chỉ đường')}</span>
    </button>
    {open && <Modal sheet title={t('Chỉ đường')} close={()=>setOpen(false)}>
      <h3>{name}</h3>
      <div className="tm-route-actions">
        <a className="tm-button" href={'https://maps.apple.com/?'+new URLSearchParams({daddr:destination})}
          target="_blank" rel="noreferrer">Apple Maps <ArrowUpRight size={17}/></a>
        <a className="tm-button" href={'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination})}
          target="_blank" rel="noreferrer">Google Maps <ArrowUpRight size={17}/></a>
        <input aria-label={t('Tọa độ điểm đến')} readOnly value={destination} onFocus={e=>e.currentTarget.select()}/>
        <button type="button" className="tm-button" onClick={copy}>
          {copied?<Check size={17}/>:<Copy size={17}/>}{t('Sao chép tọa độ')}
        </button>
        <span role="status">{copied!==undefined && t(copied?'Đã sao chép tọa độ.':'Chọn dòng tọa độ để sao chép thủ công.')}</span>
      </div>
    </Modal>}
  </>;
}
