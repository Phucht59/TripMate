import {ChevronDown,Clock3} from 'lucide-react';
import {useLanguage} from '@/lib/language';
import {firstClock,type DayClock} from './savedClock';
import './savedDayClock.css';

export function SavedDayClock({value,onChange,label,date,invalid,count}:{
  value?:DayClock;onChange:(clock?:DayClock)=>void;label:string;date:string;invalid:boolean;count:number;
}){
  const en=useLanguage(state=>state.language==='en');
  const action=value?(en?'Remove times':'Bỏ giờ'):(en?'Add times':'Thêm giờ');
  const unit=en?'min':'phút';
  return <section className="tm-saved-clock">
    <div>
      <h3>{label}<time>{date}</time></h3>
      <button type="button" aria-expanded={!!value} aria-label={action+' · '+label}
        onClick={()=>onChange(value?undefined:{...firstClock})}>
        {!value&&<Clock3 size={16} aria-hidden/>}{action}
      </button>
    </div>
    {value&&<>
      <div className="tm-saved-hours" role="group" tabIndex={-1} aria-label={label}>
        <label>{en?'Start':'Bắt đầu'}
          <input type="time" required value={value.start} aria-invalid={invalid}
            onChange={event=>onChange({...value,start:event.currentTarget.value})}/>
        </label>
        <label>{en?'Each stop':'Mỗi điểm'}
          <span>{value.minutes} {unit}<ChevronDown size={14} aria-hidden/></span>
          <select aria-label={en?'Time at each stop':'Thời gian mỗi điểm'} value={value.minutes}
            onChange={event=>onChange({...value,minutes:Number(event.currentTarget.value)})}>
            {[15,30,45,60,75,90,120,150,180,240].map(n=><option key={n} value={n}>{n} {unit}</option>)}
          </select>
        </label>
        {count>1&&<label>{en?'Between stops':'Giữa hai điểm'}
          <span>{value.buffer} {unit}<ChevronDown size={14} aria-hidden/></span>
          <select aria-label={en?'Time between stops':'Thời gian giữa hai điểm'} value={value.buffer}
            onChange={event=>onChange({...value,buffer:Number(event.currentTarget.value)})}>
            {[0,5,10,15,20,30,45,60,90,120].map(n=><option key={n} value={n}>{n} {unit}</option>)}
          </select>
        </label>}
      </div>
      {invalid&&<p role="alert">{en?'Check local time or shorten the day.':'Kiểm tra giờ địa phương hoặc rút ngắn lịch trong ngày.'}</p>}
    </>}
  </section>;
}
