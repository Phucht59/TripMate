import type { z } from 'zod';
import type { notification } from '@tripmate/api-contract/connection';

type Entry=z.infer<typeof notification>;
type Priority='schedule'|'task'|'invite'|undefined;
type Decorated={item:Entry;priority:Priority;title?:string;distance?:number};
const minutes=(value:string)=>Number(value.slice(0,2))*60+Number(value.slice(3));
const validTime=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const score=(row:Decorated)=>row.priority==='schedule'?0:row.priority==='task'?1:row.priority==='invite'?2:3;
const compare=(a:Decorated,b:Decorated)=>score(a)-score(b) || (a.distance??0)-(b.distance??0);

// The quiet window follows the recipient's device. The actual deadline
// remains a civil date in the trip's timezone, including on DST boundaries.
export function quietNow(now:Date,start:string,end:string){
  const minute=now.getHours()*60+now.getMinutes();
  return start<end ? minute>=minutes(start) && minute<minutes(end) : minute>=minutes(start) || minute<minutes(end);
}

// Group only after live permissions and device-specific mutes have been
// applied. The server's chronological cursor stays independent of this view.
export function orderNotices(entries:Entry[], now:Date, at:string,taskPolicy?:{quiet:boolean;history:boolean}):Decorated[]{
  const byZone=new Map<string,{date:string;time:string}>();
  const groups=new Map<string,Decorated[]>();
  function prioritize(row:Decorated){
    const {item}=row;
    if(!item.read && item.type==='invite' && item.href?.startsWith('/invites/'))row.priority='invite';
    const slot=item.schedule;
    if(!slot?.date || item.type!=='schedule' || item.read || !item.href)return;
    if(!byZone.has(slot.zone)){
      try{
        const parts=new Intl.DateTimeFormat('en-GB',{timeZone:slot.zone,year:'numeric',month:'2-digit',day:'2-digit',
          hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
        const local=Object.fromEntries(parts.map(({type,value})=>[type,value]));
        byZone.set(slot.zone,{date:local.year+'-'+local.month+'-'+local.day,time:local.hour+':'+local.minute});
      }catch{return;}
    }
    const current=byZone.get(slot.zone)!;
    if(item.taskId){
      if(taskPolicy && (taskPolicy.quiet || slot.date<current.date))return taskPolicy.history ? undefined : 'skip';
      if(slot.date<current.date || (slot.date===current.date && current.time>=at))row.priority='task';
    }else if(slot.time && validTime.test(slot.time) && slot.date===current.date){
      // A delayed departure can still matter just after the planned time.
      // Break ties by the existing chronological order within the page.
      row.priority='schedule';
      row.distance=Math.abs(minutes(slot.time)-minutes(current.time));
    }
  }
  for(const item of entries){
    const group=item.href && item.schedule ? 'trip:'+item.schedule.tripId : 'event:'+item.id;
    const rows=groups.get(group)??[];
    const row={item,priority:undefined};
    if(taskPolicy?.quiet && !taskPolicy.history && item.taskId)continue;
    if(prioritize(row)==='skip')continue;
    rows.push(row);
    groups.set(group,rows);
  }
  const result=[...groups.values()];
  for(const group of result){
    group.sort(compare);
    const first=group[0];
    if(first.item.href && first.item.schedule)first.title=first.item.schedule.title;
  }
  result.sort((a,b)=>compare(a[0],b[0]));
  return result.flat();
}
