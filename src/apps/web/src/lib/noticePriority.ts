import type { z } from 'zod';
import type { notification } from '@tripmate/api-contract/connection';

type Entry=z.infer<typeof notification>;
type Priority='schedule'|'task'|undefined;
type Decorated={item:Entry;priority:Priority;title?:string};

// Group only after live permissions and device-specific mutes have been
// applied. The server's chronological cursor stays independent of this view.
export function orderNotices(entries:Entry[], now:Date, at:string):Decorated[]{
  const byZone=new Map<string,{date:string;time:string}>();
  const groups=new Map<string,Decorated[]>();
  function rank(item:Entry):Priority{
    const slot=item.schedule;
    if(!slot?.date || item.read || !item.href)return;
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
      if(slot.date<current.date || (slot.date===current.date && current.time>=at))return 'task';
    }else if(slot.time && slot.date===current.date)return 'schedule';
  }
  for(const item of entries){
    const group=item.href && item.schedule ? 'trip:'+item.schedule.tripId : 'event:'+item.id;
    const rows=groups.get(group)??[];
    rows.push({item,priority:rank(item)});
    groups.set(group,rows);
  }
  const score=(row:Decorated)=>row.priority==='schedule'?0:row.priority==='task'?1:2;
  const result=[...groups.values()];
  for(const group of result){
    group.sort((a,b)=>score(a)-score(b));
    const first=group[0];
    if(first.item.href && first.item.schedule)first.title=first.item.schedule.title;
  }
  result.sort((a,b)=>score(a[0])-score(b[0]));
  return result.flat();
}
