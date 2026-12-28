import { localClockCandidates } from '@tripmate/api-contract';
import { useLanguage } from '@/lib/language';

// Derive each UTC offset from the matched instant, never from the device.
export function occurrenceLabel(date:string,time:string,instant:number) {
  const mins=(Date.parse(date+'T'+time+':00Z')-instant)/60000;
  const two=(value:number)=>String(value).padStart(2,'0');
  return 'UTC'+(mins<0?'-':'+')+two(Math.floor(Math.abs(mins)/60))+':'+two(Math.abs(mins)%60);
}

export function repeatedTimes(zone:string,date:string,time:string){
  const candidates=localClockCandidates(zone,date,time);
  return Array.isArray(candidates) && candidates.length>1 ? candidates : [];
}
export function ClockChoice({zone,date,time,options,value,change,locked}:{
  zone:string;date:string;time:string;options:number[];value?:number;change:(instant:number)=>void;locked:boolean;
}){
  const en=useLanguage(state=>state.language==='en');
  return <fieldset className="tm-clock-choice" disabled={locked}>
    <legend>{en?'This time occurs twice. Which one?':'Giờ này xuất hiện hai lần. Bạn muốn chọn lần nào?'}</legend>
    <small>{zone} · {date.split('-').reverse().join('/')}</small>
    {options.map((instant,i)=><label key={instant} className="tm-check-row" style={{minHeight:44}}>
      <input type="radio" name="clockOccurrence" value={instant} required={!locked}
        checked={instant===value} onChange={()=>change(instant)}/>
      <span>{en?'Occurrence':'Lần'} {i+1} · {time} ({occurrenceLabel(date,time,instant)})</span>
    </label>)}
  </fieldset>;
}
