import {useEffect,useState} from 'react';
import {api,operationKey} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import type {PrepEntry} from '@tripmate/api-contract/journey';

export type ConfirmationChange={action:'confirmation';id:string;source?:{file:File;intent:string}};
export function BookingPhoto({entry,endpoint,generation,disabled,save}:{
  entry:PrepEntry;endpoint:string;generation:number;disabled:boolean;save:(change:ConfirmationChange)=>Promise<void>;
}){
  const t=useTranslate();
  const [preview,setPreview]=useState('');
  const [failed,fail]=useState(false);
  const [remove,confirm]=useState(false);
  const [source,select]=useState<ConfirmationChange['source']>();
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!entry.confirmationId)return;
    let url='';
    const controller=new AbortController();
    api<Blob>(endpoint+'/'+entry.id+'/confirmation',{generation,binary:true,signal:controller.signal})
      .then(blob=>{
        if(controller.signal.aborted)return;
        url=URL.createObjectURL(blob);
        setPreview(url);
      }).catch(()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>{controller.abort();if(url)URL.revokeObjectURL(url)};
  },[entry.id,entry.confirmationId,endpoint,generation,attempt]);
  return <section className="tm-booking-photo tm-stack">
    <strong>{entry.title}</strong>
    <small>{t('Chỉ bạn xem được. Ảnh không xuất hiện trong PDF, album hoặc bài đăng.')}</small>
    {entry.confirmationId?<>
      {preview?<img src={preview} alt={t('Ảnh xác nhận đặt chỗ')}/>:failed?
        <button className="tm-text-button" onClick={()=>{fail(false);retry(attempt+1)}}>{t('Chưa mở được ảnh. Thử lại')}</button>
        :<small role="status">{t('Đang mở ảnh…')}</small>}
      {!disabled && (remove?<button className="tm-button tm-danger-action" onClick={()=>void save({action:'confirmation',id:entry.id})}>
        {t('Xác nhận gỡ ảnh')}</button>:<button className="tm-text-button" onClick={()=>confirm(true)}>{t('Gỡ ảnh')}</button>)}
    </>:<>
      <label className="tm-confirmation-file"><span>{t('Chọn một ảnh xác nhận')}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled}
          onChange={event=>{const file=event.target.files?.[0];select(file?{file,intent:operationKey()}:undefined)}}/>
      </label>
      {source && <small>{source.file.name}</small>}
      <small>{t('Ảnh sẽ được nén. Hãy giữ bản gốc để xuất trình khi cần.')}</small>
      <button className="tm-button tm-primary" disabled={!source||disabled} onClick={()=>void save({action:'confirmation',id:entry.id,source})}>
        {t('Lưu ảnh riêng')}
      </button>
    </>}
  </section>;
}
