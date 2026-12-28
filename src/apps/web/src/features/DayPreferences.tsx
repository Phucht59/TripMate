import {useEffect,useMemo,useState} from 'react';
import {Moon} from 'lucide-react';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {companionEnabled} from '@/lib/companion';
import {useLanguage} from '@/lib/language';
import {useSession} from '@/lib/session';
import {useAskOnly} from './assistant/useAskOnly';
import './dayPreferences.css';

type Preferences={version:string;askOnly:boolean;rest:string[];muted:string[];prepareThrough?:string|null};
type Change={kind:'askOnly'|'prepare';enabled:boolean}|{kind:'rest'|'muted';day:string;enabled:boolean}|{kind:'reset'};
type Controls=ReturnType<typeof useDayPreferences>;

export function useDayPreferences(tripId:string,revision:number,canEdit:boolean,day:string|undefined,recheck:()=>void,
  windowDates?:{end?:string|null;today:string}){
  const en=useLanguage(s=>s.language==='en');
  const globalAsk=useAskOnly();
  const enabled=companionEnabled && canEdit;
  const path=enabled ? '/v1/trips/'+tripId+'/day-preferences' : null;
  const {data,refresh,adopt,error}=useResource<Preferences>(path,undefined,false,revision);
  const generation=useSession(s=>s.generation);
  const scope=useMemo(()=>({path,generation}),[path,generation]);
  // A one-off request belongs only to this visit, even on a return to the same day.
  const visit=useMemo(()=>({scope,day,globalAsk}),[scope,day,globalAsk]);
  const [requested,request]=useState<{visit:typeof visit;version:string}>();
  const [problem,report]=useState<{scope:typeof scope;conflict:boolean}>();
  // Never send the preference or identity to a second tab. Recheck its own
  // membership and current preferences when that tab is visible again.
  useEffect(()=>{
    if(!path)return;
    const check=()=>{if(!document.hidden)refresh()};
    document.addEventListener('visibilitychange',check);
    return ()=>document.removeEventListener('visibilitychange',check);
  },[path,refresh]);
  const save=useMutation(async(change:Change)=>{
    if(!path || !data)return;
    report(undefined);
    try{
      const result=await api<Preferences>(path,{method:'POST',generation,body:{
        change,baseRevision:revision,expected:data.version,operationId:operationKey(),
      }});
      adopt(result);
    }catch(reason){
      if(generation!==useSession.getState().generation)return;
      const conflict=reason instanceof TripMateError && reason.status===409;
      report({scope,conflict});
      // A lost response may already have been committed. Read before editing again.
      refresh();
      if(reason instanceof TripMateError && [403,404,409].includes(reason.status))recheck();
    }
  });
  const askOnly=globalAsk || !!data?.askOnly;
  const resting=!!day && !!data?.rest.includes(day);
  const muted=!!day && !!data?.muted.includes(day);
  const asked=!!day && requested?.visit===visit && requested.version===data?.version;
  const suggest=!enabled || !!data && !resting && (asked || (!muted && !askOnly));
  const through=windowDates?.end && windowDates.end>=windowDates.today ? windowDates.end : null;
  const prepare=!!(enabled && through && day && windowDates && day>=windowDates.today && day<=through &&
    data?.prepareThrough===through && !askOnly && !muted && !resting && !error &&
    !save.pending && problem?.scope!==scope);
  return {en,enabled,day,globalAsk,askOnly,muted,resting,suggest,asked,data,error,through,prepare,
    problem:problem?.scope===scope?problem:undefined,busy:save.pending,
    retry:()=>{report(undefined);refresh()},
    showOnce:()=>{if(day && data)request({visit,version:data.version})},
    change:(value:Change)=>void save.run(value)};
}

export function DayPreferenceMenu({controls:c}:{controls:Controls}){
  const {en,data,day,busy}=c;
  if(!data)return null;
  return <>
    {!c.globalAsk && <button type="button" disabled={busy} aria-pressed={data.askOnly}
      onClick={()=>c.change({kind:'askOnly',enabled:!data.askOnly})}>
      {data.askOnly ? (en?'Resume tips for this trip':'Bật lại gợi ý chuyến này') :
        (en?'Only when I ask on this trip':'Chỉ khi tôi hỏi trong chuyến này')}
    </button>}
    {(data.prepareThrough || (c.through && !c.askOnly && !c.resting && !c.error && !c.problem)) &&
      <button type="button" disabled={busy} aria-pressed={!!data.prepareThrough}
        aria-label={data.prepareThrough ? (en?'Stop preparing':'Dừng chuẩn bị') : (en?'Prepare for me':'Chuẩn bị giúp tôi')}
        aria-describedby="tm-prepare-about" onClick={()=>c.change({kind:'prepare',enabled:!data.prepareThrough})}>
        <span>{data.prepareThrough ? (en?'Stop preparing':'Dừng chuẩn bị') : (en?'Prepare for me':'Chuẩn bị giúp tôi')}
          <small id="tm-prepare-about" className="tm-prepare-about">
            {c.globalAsk ? (en?'Paused on this device':'Đang tạm dừng trên máy này') :
              (en?'Private drafts from saved places through ':'Nháp riêng từ điểm đã lưu đến ')+
              (data.prepareThrough || c.through)?.split('-').reverse().join('/')}
          </small></span>
      </button>}
    {day && !c.resting && (!c.askOnly || c.muted) && <button type="button" disabled={busy}
      onClick={()=>c.change({kind:'muted',day,enabled:!c.muted})}>
      {c.muted?(en?'Unmute this day':'Bỏ ẩn gợi ý ngày này'):(en?'Mute tips for this day':'Đừng nhắc ngày này')}
    </button>}
    {day && c.resting && <button type="button" disabled={busy} onClick={()=>c.change({kind:'rest',day,enabled:false})}>
      {en?'Remove rest day':'Bỏ đánh dấu ngày nghỉ'}
    </button>}
    {(data.rest.length>0 || data.muted.length>0 || data.askOnly || data.prepareThrough) && <button type="button" disabled={busy} onClick={()=>{
      if(window.confirm(en?'Reset your rest days and suggestion preferences for this trip?':'Bỏ đánh dấu ngày nghỉ và đặt lại gợi ý riêng của bạn cho chuyến này?'))
        c.change({kind:'reset'});
    }}>{en?'Reset my day preferences':'Đặt lại tùy chọn ngày của tôi'}</button>}
  </>;
}

export function DayPreferenceStatus({controls:c}:{controls:Controls}){
  if(!c.enabled)return null;
  const {en}=c;
  if(c.error || c.problem)return <div className="tm-private-day" role="status">
    <span>{c.error?(en?'Day settings unavailable.':'Chưa tải được tùy chọn ngày.') :
      c.problem?.conflict?(en?'The plan or settings changed. Check again.':'Lịch hoặc tùy chọn vừa thay đổi. Hãy kiểm tra lại.') :
      (en?'Could not confirm. Check your day settings.':'Chưa xác nhận được. Hãy kiểm tra lại tùy chọn ngày.')}</span>
    <button type="button" onClick={c.retry}>{en?'Check again':'Kiểm tra lại'}</button>
  </div>;
  if(c.busy)return <small role="status">{en?'Saving your choice…':'Đang lưu lựa chọn của bạn…'}</small>;
  return null;
}

export function RestDay({controls:c}:{controls:Controls}){
  const {en,day,busy}=c;
  if(!day || !c.data)return null;
  if(c.resting)return <div className="tm-private-day" role="status">
    <Moon size={18} aria-hidden/><strong>{en?'Rest day':'Ngày nghỉ'} · </strong>
    <button type="button" disabled={busy} onClick={()=>c.change({kind:'rest',day,enabled:false})}>{en?'Change':'Đổi'}</button>
    <small>{en?'Only visible to you. The group itinerary is unchanged.':'Chỉ bạn thấy dấu này. Lịch chung vẫn giữ nguyên.'}</small>
  </div>;
  return <div className="tm-private-day">
    <button type="button" disabled={busy} onClick={()=>c.change({kind:'rest',day,enabled:true})}>
      <Moon size={16} aria-hidden/>{en?'Mark as rest day':'Đánh dấu ngày nghỉ'}
    </button>
    {c.suggest && !c.askOnly && !c.muted && <button type="button" disabled={busy}
      onClick={()=>c.change({kind:'muted',day,enabled:true})}>{en?'Mute tips for this day':'Đừng nhắc ngày này'}</button>}
    {!c.suggest && <button type="button" disabled={busy} onClick={c.showOnce}>{en?'Show ideas once':'Xem gợi ý lần này'}</button>}
    {c.muted && <small role="status">{en?'Tips muted for this day.':'Đã tắt nhắc riêng cho ngày này.'}</small>}
  </div>;
}
