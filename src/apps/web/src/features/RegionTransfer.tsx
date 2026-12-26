import { transferIssue, transferModes, type Transfer } from '@tripmate/api-contract/journey';
import { useTranslate } from '@/lib/language';
import { shiftDate } from './civilDates';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

type Stop = {place:CatalogPlace;day:number};
const labels:Record<Transfer['mode'],string>={
  unknown:'Chưa chốt',coach:'Xe khách',flight:'Máy bay',train:'Tàu hỏa',car:'Ô tô',
  motorcycle:'Xe máy',boat:'Tàu thủy',other:'Khác',
};
const warning={
  day:'Ngày đi không còn nằm giữa hai điểm. Hãy chọn lại ngày.',
  late:'Bạn sẽ đến sau ngày đã xếp. Hãy sửa chặng hoặc chuyển ngày của điểm đến.',
  clock:'Giờ này bị đổi hoặc lặp trong múi giờ chuyến đi. Hãy chọn giờ khác.',
};

export function transferFor(from:Stop | undefined,to:Stop,entries:Record<string,Transfer>){
  if(!from?.day || !to.day || from.place.destination.trim().toLocaleLowerCase()===to.place.destination.trim().toLocaleLowerCase())return;
  const key=from.place.id+'>'+to.place.id;
  const value:Transfer=entries[key]??{from:from.place.id,day:to.day,mode:'unknown',booked:false};
  return {key,value,from};
}

export function RegionTransfer({from,to,value,change,idea,start,zone}:{
  from:Stop;to:Stop;value:Transfer;change:(value:Transfer)=>void;idea:()=>void;start:string|null;zone:string;
}){
  const t=useTranslate();
  const issue=transferIssue(value,from.day,to.day,start,zone);
  const label=(day:number)=>t('Ngày')+' '+day+(start?' · '+shiftDate(start,day-1).slice(5).split('-').reverse().join('/'):'');
  return <fieldset className="tm-region-transfer">
    <legend>{t('Di chuyển')} · {from.place.destination} → {to.place.destination}</legend>
    <div>
      <label>{t('Phương tiện')}
        <select value={value.mode} onChange={event=>{
          const mode=event.target.value as Transfer['mode'];
          change({...value,mode,booked:mode!=='unknown' && value.booked});
        }}>
          {transferModes.map(mode=><option key={mode} value={mode}>{t(labels[mode])}</option>)}
        </select>
      </label>
      <label>{t('Ngày đi')}
        <select value={value.day} aria-invalid={issue==='day'} onChange={event=>change({...value,day:Number(event.target.value)})}>
          {issue==='day' && <option value={value.day} disabled>{t('Chọn lại')}</option>}
          {Array.from({length:to.day-from.day+1},(_,i)=>from.day+i).map(day=>
            <option key={day} value={day}>{label(day)}</option>)}
        </select>
      </label>
      <label>{t('Giờ đi')}
        <input type="time" value={value.time??''} onChange={event=>change({...value,time:event.target.value||undefined})}/>
      </label>
      <label>{t('Thời lượng (phút)')}
        <input type="number" inputMode="numeric" min={1} max={1440} placeholder={t('Chưa rõ')} value={value.minutes??''}
          onChange={event=>change({...value,minutes:event.target.value?Number(event.target.value):undefined})}/>
      </label>
    </div>
    {value.mode!=='unknown' && <label className="tm-check">
      <input type="checkbox" checked={value.booked} onChange={event=>change({...value,booked:event.target.checked})}/>
      {t('Đã có vé')}
    </label>}
    {issue?<p role="alert">{t(warning[issue])}</p>:
      <p className="tm-muted">{t(!value.time || !value.minutes || value.mode==='unknown'
        ?'Chưa đủ thông tin để kiểm tra chặng này. Bạn có thể bổ sung trong lịch.'
        :'Lịch dùng giờ và thời lượng bạn nhập. Hãy tính cả thời gian nối chuyến.')}</p>}
    <button type="button" className="tm-inline-action" onClick={idea}>
      {t('Để điểm đến trong Ý tưởng')}
    </button>
  </fieldset>;
}
