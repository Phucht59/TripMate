import {useState} from 'react';
import {LockKeyhole} from 'lucide-react';
import type {z} from 'zod';
import {memoryPin,type memory} from '@tripmate/api-contract/journey';
import {Message,Modal} from '@/components/tripmate/Controls';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {api,TripMateError,useMutation} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {hasCoordinates} from '@/lib/placeCoordinates';
import {useTripDenial} from './useTripDenial';

type Memory=z.infer<typeof memory>;
type Point=[number,number];
type Props={
  entry:Memory;catalog:ReadonlyMap<string,CatalogPlace>;close:()=>void;
  refresh:()=>void;saved:(row:Memory)=>void;
};

function decimal(value:string) {
  const number=value.trim().replace(',','.');
  return /^[+-]?\d+(?:\.\d+)?$/.test(number) ? Number(number) : NaN;
}

export function MemoryPin({entry,catalog,close,refresh,saved}:Props) {
  const t=useTranslate();
  const [lat,setLat]=useState(entry.privatePin?.[0].toString()??'');
  const [lon,setLon]=useState(entry.privatePin?.[1].toString()??'');
  const [source,select]=useState('');
  const point:Point=[decimal(lat),decimal(lon)];
  const valid=memoryPin.safeParse({privatePin:point,baseRevision:entry.revision}).success;
  const write=useMutation((privatePin:Point|null)=>api<Memory>('/v1/memories/'+entry.id+'/pin',{
    method:'PUT',body:{baseRevision:entry.revision,privatePin},
  }));
  const unavailable=useTripDenial(refresh,write.error);
  if(unavailable)return null;
  const conflict=write.error instanceof TripMateError && write.error.status===409;
  const submit=async(value:Point|null)=>{
    if(write.pending || conflict)return;
    const result=await write.run(value);
    if(result)saved(result);
  };
  return <Modal title={t('Ghim riêng')} close={close} busy={write.pending} sheet>
    <form className="tm-form tm-memory-pin" onSubmit={event=>{event.preventDefault();if(valid)void submit(point)}}>
      <strong>{entry.title}</strong>
      <small><LockKeyhole size={15} aria-hidden="true"/> {t('Chỉ bạn xem được ghim này. Lịch chung và địa điểm công cộng giữ nguyên.')}</small>
      <label>{t('Lấy tọa độ từ danh mục')}<select name="source" value={source} disabled={write.pending}
        onChange={event=>{
          const id=event.target.value;
          select(id);
          const coordinates=catalog.get(id)?.coordinates;
          setLat(coordinates?.[0].toString()??'');setLon(coordinates?.[1].toString()??'');
        }}>
        <option value="">{t('Nhập tọa độ')}</option>
        {[...catalog.values()].filter(place=>hasCoordinates(place.coordinates)).map(place=>
          <option value={place.id} key={place.id}>{place.name} · {place.destination}</option>)}
      </select></label>
      <div className="tm-round-pair">
        <label>{t('Vĩ độ')}<input name="latitude" required maxLength={24} inputMode="text" disabled={write.pending}
          autoComplete="off" value={lat} onChange={event=>{setLat(event.target.value);select('')}}/></label>
        <label>{t('Kinh độ')}<input name="longitude" required maxLength={24} inputMode="text" disabled={write.pending}
          autoComplete="off" value={lon} onChange={event=>{setLon(event.target.value);select('')}}/></label>
      </div>
      {!valid && !!lat && !!lon && <small role="alert">{t('Vĩ độ từ −85 đến 85, kinh độ từ −180 đến 180. Hai giá trị không thể cùng bằng 0.')}</small>}
      {conflict ? <div role="alert">{t('Kỷ niệm này đã thay đổi.')}
        <button type="button" className="tm-text-button" onClick={refresh}>{t('Tải lại')}</button>
      </div> : <Message error={write.error}/>}
      <button className="tm-button tm-primary" type="submit" disabled={!valid || write.pending || conflict}>{t('Lưu ghim riêng')}</button>
      {entry.privatePin && <button className="tm-text-button tm-danger-action" type="button" disabled={write.pending || conflict}
        onClick={()=>void submit(null)}>{t('Bỏ ghim')}</button>}
    </form>
  </Modal>;
}
