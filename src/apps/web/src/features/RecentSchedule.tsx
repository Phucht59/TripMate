import {useState} from 'react';
import {useTripGrantSignal} from '@/lib/chatSignal';
import {useTranslate} from '@/lib/language';
import type {Stop} from './journey';
import './todayReview.css';
import './tripOperations.css';

type Copy={at:number;zone:string;rows:Pick<Stop,'time'|'date'|'title'>[]};

// Keep only the schedule text on the active screen. The caller remounts this
// component on an account, trip, role, grant or visibility change.
export function RecentSchedule({id,actor,role,at,zone,rows,failed,recheck}:{
  id:string;actor:string;role:string;at?:number;zone:string;rows:Stop[];failed:boolean;recheck:()=>void;
}){
  const t=useTranslate();
  const [copy,remember]=useState<Copy>();
  if(at && at!==copy?.at && !failed){
    remember({at,zone,rows:rows.map(({time,date,title})=>({time,date,title}))});
  }
  // The regular subscription ends when the plan endpoint fails. Keep listening
  // for revocation even while this non-interactive fallback is on screen.
  useTripGrantSignal(failed && copy ? id : undefined,role,actor,recheck);
  if(!failed || !copy)return null;
  return <section className="tm-last-schedule">
    <p role="status">{t('Lịch đã tải gần nhất. Tải lại trước khi thay đổi.')}</p>
    <div className="tm-last-plan">
      <small>{t('Lần tải lịch')} · <time dateTime={new Date(copy.at).toISOString()}>
        {new Intl.DateTimeFormat('en-GB',{timeZone:copy.zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(copy.at)}
      </time> · {copy.zone}</small>
    </div>
    <ol>{copy.rows.map(({time,date,title},i)=><li key={i}>
      <small>{date && date.slice(5).split('-').reverse().join('/')+' · '}{time ?? t('Chưa xếp giờ')}</small>
      <span>{title}</span>
    </li>)}</ol>
  </section>;
}
