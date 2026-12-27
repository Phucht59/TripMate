import {useId} from 'react';
import {Check,ClockAlert} from 'lucide-react';
import {dayMarks,inks,type CoverInk} from './dayCover';
import type {Stop} from './journey';

export function CoverPalette({ink,change,en}:{ink:CoverInk;change:(ink:CoverInk)=>void;en:boolean}){
  const name=useId();
  const names=en?['Automatic','Dawn','Midday','Sunset','Night']:['Tự động','Bình minh','Trưa','Hoàng hôn','Đêm'];
  return <fieldset className="tm-agenda-palette">
    <legend>{en?'Day cover on this device':'Màu bìa trên máy này'}</legend>
    <div>{inks.map((option,index)=><label key={option} data-ink={option} title={names[index]}>
      <input type="radio" name={name} value={option} checked={option===ink}
        aria-label={names[index]} onChange={()=>change(option)}/>
      <span>{option===ink && <Check size={16} aria-hidden/>}</span>
    </label>)}</div>
    <small>{ink==='auto'?(en?'Follows the first start time':'Theo giờ hẹn đầu ngày'):names[inks.indexOf(ink)]}</small>
  </fieldset>;
}

export function DayTicket({rows,jump,en,next}:{rows:Stop[];jump:(stop:Stop)=>void;en:boolean;next?:string}){
  const marks=dayMarks(rows);
  return <div className="tm-day-ticket" data-pair={marks.length===2||undefined}
    role="group" aria-label={en?'Jump to an activity':'Đến hoạt động trong ngày'}
    onKeyDown={event=>{
      if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)return;
      const buttons=Array.from(event.currentTarget.querySelectorAll('button'));
      const index=buttons.indexOf(event.target as HTMLButtonElement);
      const to=event.key==='ArrowRight'?index+1:event.key==='ArrowLeft'?index-1:
        event.key==='Home'?0:event.key==='End'?buttons.length-1:undefined;
      if(index<0 || to===undefined)return;
      event.preventDefault();buttons[to]?.focus();
    }}>
    {marks.map(item=>{
      const title=item.time?item.time+' · '+item.title:en?'Unscheduled':'Chưa xếp giờ';
      return <button key={item.id} type="button" data-next={item.id===next||undefined} data-pending={!item.time||undefined}
        aria-label={(en?'Go to ':'Đến ')+title} title={title} onClick={()=>jump(item)}>
        <i aria-hidden="true"/>
        {item.time?<span><time>{item.time}</time>
          {marks.length===2 && <b>{item.title}</b>}
        </span>:<ClockAlert size={15} aria-hidden/>}
      </button>
    })}
  </div>;
}
