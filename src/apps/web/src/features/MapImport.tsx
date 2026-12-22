import { useState } from 'react';
import { Modal } from '@/components/tripmate/Controls';
import { useTranslate } from '@/lib/language';
import { useAddressField } from './useAddressField';
import type { MapPinDraft } from './ideaLink';
import { AddPlaceToTrip, type StopSource } from './AddPlaceToTrip';

export function MapImport({pin,close}:{pin:MapPinDraft|null;close:()=>void}){
  const t=useTranslate();
  const [title,setTitle]=useState(pin?.name??'');
  const address=useAddressField(title,setTitle);
  const [region,setRegion]=useState('');
  const [include,setInclude]=useState(true);
  const [draft,next]=useState<StopSource>();
  if(draft)return <AddPlaceToTrip place={draft} close={()=>next(undefined)}/>;
  return <Modal sheet title={t('Kiểm tra địa điểm')} close={close}>
    <form className="tm-form tm-map-import" onSubmit={event=>{
      event.preventDefault();
      if(!address.label || !region.trim())return;
      next({name:address.label,destination:region.trim(),fromMap:true,manualPoint:include?pin?.coordinates:undefined});
    }}>
      {pin ? <div className="tm-pin-preview">
        <strong>{pin.source} · {t('Chưa xác minh')}</strong>
        <small>{pin.coordinates?t('Tọa độ lấy từ liên kết. Chưa biết tên và tỉnh thành.'):t('Chỉ có từ khóa tìm kiếm. Chưa có tọa độ xác nhận.')}</small>
      </div>:<p role="alert">{t('Không đọc được liên kết này. Hãy dán đường dẫn đầy đủ hoặc nhập tay.')}</p>}
      <label>{t('Tên và địa chỉ')}<input name="location" required {...address.input}/></label>
      {address.notice}
      <label>{t('Tỉnh, thành hoặc khu vực')}<input name="region" required maxLength={120} value={region} onChange={e=>setRegion(e.target.value)}/></label>
      {pin?.coordinates && <label className="tm-check-row">
        <input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>
        <span>{t('Giữ tọa độ')} · {pin.coordinates.join(', ')}</span>
      </label>}
      <small>{t('Chưa lưu. Bạn sẽ chọn chuyến và xem ai nhận thông tin trước khi xác nhận.')}</small>
      <button className="tm-button tm-primary" disabled={!address.label || !region.trim()}>{t('Chọn chuyến đi')}</button>
    </form>
  </Modal>;
}
