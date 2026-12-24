import {useEffect,useRef,useState} from 'react';
import {useTranslate} from '@/lib/language';

// Coordinates stay in this panel until the traveller explicitly opens directions.
export function DepartureOrigin({destination}:{destination:string}){
  const t=useTranslate();
  const [text,type]=useState('');
  const [point,locate]=useState('');
  const [status,report]=useState('');
  const turn=useRef(0);
  const busy=status==='Đang tìm vị trí…';
  useEffect(()=>()=>{turn.current++},[]);
  function request(){
    const id=++turn.current;
    const failed=()=>{if(id===turn.current)report('Không lấy được vị trí. Bạn có thể nhập điểm đi bên dưới.')};
    if(!navigator.geolocation)return failed();
    report('Đang tìm vị trí…');
    try{
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(id!==turn.current)return;
        if(!Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude))return failed();
        type('');locate(coords.latitude.toFixed(5)+','+coords.longitude.toFixed(5));
        report('Đã chọn vị trí thiết bị. Kiểm tra lại điểm đi khi mở bản đồ.');
      },failed,{timeout:8000,maximumAge:30000,enableHighAccuracy:false});
    }catch{failed()}
  }
  const origin=point||text.trim();
  return <div className="tm-origin">
    <button type="button" className="tm-inline-action" disabled={busy} onClick={request}>{t('Dùng vị trí hiện tại')}</button>
    {status && <small role="status">{t(status)}</small>}
    <label>{t('Điểm xuất phát')}
      <input type="text" maxLength={160} name="manualOrigin" autoComplete="off" placeholder={point?t('Vị trí thiết bị'):t('Nhập tên hoặc địa chỉ')}
        value={text} onChange={event=>{turn.current++;report('');locate('');type(event.target.value)}}/>
    </label>
    <small>{t('Chỉ gửi điểm đi và điểm đến cho Google Maps khi bạn mở chỉ đường. Nhóm không thấy vị trí của bạn.')}</small>
    {origin && <div>
      <button type="button" className="tm-text-button" onClick={()=>{turn.current++;type('');locate('');report('')}}>{t('Xóa điểm đi')}</button>
      <a target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',origin,destination})}>
        {t('Mở chỉ đường')}
      </a>
    </div>}
  </div>;
}
