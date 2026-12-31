import {ListedVisit} from './CafeFacts';
import {useEffect,useRef,useState} from 'react';
import {modeName} from './driving';
import {usableQuote,type RouteQuote} from './delayRoads';
import {delayIntent,delayedDay,adjustDelay,delayAdjustment} from '@tripmate/api-contract/journey';
import {Link,useOutletContext} from 'react-router-dom';
import {companionEnabled} from '@/lib/companion';
import {useIntent,type IntentTask} from './assistant/intentCounter';
import {clock} from './visitTiming';
import {localClockValue,minuteOfDay} from '@tripmate/api-contract';
import {Modal,Message} from '@/components/tripmate/Controls';
import {operationKey} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import type {Stop,TripMutation} from './journey';
import {DelayOptions} from './assistant/SmartPlanner';
import {delayDetails,transferMinutes,type Change} from './assistant/delayIdeas';

const issues={
  missing:'Hoạt động đã thay đổi. Chọn lại điểm bắt đầu.',
  past:'Hoạt động này đã kết thúc theo giờ của chuyến đi. Chọn điểm sau.',
  untimed:'Cần xếp giờ cho điểm này trước khi tính lại.',
  locked:'Không kịp giờ cố định. Thử giảm độ trễ hoặc điều chỉnh hoạt động trước đó.',
  hours:'Không còn khung giờ phù hợp trong ngày.',
  clock:'Giờ này không xác định trong múi giờ chuyến đi.',
  travel:'Chặng di chuyển không đủ thời gian.',
  overnight:'Không đủ thời gian trong ngày. Cân nhắc chuyển điểm sang ngày sau.',
  count:'Kiểm tra lại thời gian di chuyển.',
};
const problems={
  missing:'Chọn một hoạt động từ lúc báo trễ trở đi.',
  protected:'Không thay đổi điểm ưu tiên, vé, giờ khóa hoặc hoạt động đã bắt đầu.',
  duration:'Nhập thời lượng ngắn hơn, tối thiểu 1 phút.',
  adjacent:'Không có điểm phù hợp ngay sau để đổi chỗ.',
  anchor:'Cần giữ điểm bắt đầu báo trễ và điểm có dự phòng. Hãy chọn điểm khác.',
  last:'Chưa có ngày tiếp theo trong khoảng ngày đã chốt.',
};
const options={shorten:'Rút ngắn',swap:'Đổi chỗ với điểm sau',skip:'Đưa về Ý tưởng',later:'Chuyển sang ngày sau'};
type DelayWrite=Extract<TripMutation,{action:'delay-day'}>;
type Props={quote?:RouteQuote;tripTitle?:string;rows:Stop[];endDate:string|null;zone:string;revision:number;initial?:string;minutesHint?:number;close:()=>void;
  save:(value:DelayWrite,task?:IntentTask)=>Promise<boolean>;busy:boolean;error?:Error;refreshing:boolean};
export function DelayDay({quote,tripTitle,rows,endDate,revision,zone,initial,minutesHint,close,save,busy,error,refreshing}:Props){
  const t=useTranslate();
  const qa=useIntent('delay');
  const context=useOutletContext<{planUpdating?:boolean;retryPlan?:()=>void}|null>();
  const en=useLanguage(s=>s.language==='en');
  const [base,review]=useState(()=>({rows,revision,zone,endDate,now:Date.now()}));
  const stale=revision!==base.revision;
  const [first,select]=useState(()=>initial??rows.find(row=>{
    const at=localClockValue(zone,row.date,row.time);
    return row.time && (typeof at!=='number'||at+(row.visit?.minutes??60)*60000>base.now);
  })?.id??rows[0]?.id);
  const [minutes,setMinutes]=useState(String(minutesHint??45));
  const [manualTravel,setTravel]=useState('');
  const [selectedQuote,acceptQuote]=useState<RouteQuote>();
  const [expired,expire]=useState<RouteQuote>();
  useEffect(()=>{
    if(!quote)return;
    const timer=window.setTimeout(()=>expire(quote),Math.max(0,quote.expires-Date.now()));
    return ()=>clearTimeout(timer);
  },[quote]);
  const [strategy,pick]=useState<'absorb'|'shift'>('absorb');
  const attempt=useRef<{key:string;id:string}|null>(null);
  const [kind,choose]=useState('');
  const [target,change]=useState('');
  const [duration,shorten]=useState('30');
  const adjustment=kind?delayAdjustment.safeParse({kind,id:target,...(kind==='shorten' && {minutes:Number(duration)})}).data:undefined;
  const adjusted=adjustDelay(base.rows,first,adjustment,base.zone,base.now,base.endDate);
  const projected=adjusted.rows??base.rows;
  const ids=projected.map(row=>row.id);
  const offer=!stale && !kind && quote && quote!==expired && usableQuote(quote,ids,base.now)?quote:undefined;
  const using=offer && selectedQuote===offer;
  const quoted=using?offer.legs.map(leg=>leg?.minutes??0):undefined;
  const travel=quoted?.length===1?String(quoted[0]):manualTravel;
  const legs=quoted??transferMinutes(projected,manualTravel);
  const delayError=!minutes.trim()?(en?'Enter the delay in minutes.':'Nhập số phút trễ.'):
    !/^\d+$/.test(minutes)||Number(minutes)<1||Number(minutes)>720?(en?'Use a whole number from 1 to 720.':'Nhập số nguyên từ 1 đến 720 phút.'):'';
  const travelError=!using && projected.length>1 && (travel.trim() || legs.some(Number.isNaN)) ?
    !travel.trim()?(en?'Enter travel time between stops.':'Nhập thời gian giữa các điểm.'):
    !/^\d+$/.test(travel)||Number(travel)>1440?(en?'Use a whole number from 0 to 1,440.':'Nhập số nguyên từ 0 đến 1.440 phút.'):'':'';
  const input=!delayError && !travelError && adjusted.rows && (!kind||adjustment)?delayIntent.safeParse({first,minutes:Number(minutes),travel:legs,strategy,adjustment}).data:undefined;
  const outcome=(mode:typeof strategy)=>input && delayedDay(projected,base.zone,{...input,strategy:mode,first:adjusted.first??first},base.now);
  const output=outcome(strategy);
  function finalTime(mode:typeof strategy){
    const result=mode===strategy?output:outcome(mode);
    if(!result || !('times' in result))return null;
    const time=result.times.at(-1);
    return time?clock(minuteOfDay(time)+(projected.at(-1)?.visit?.minutes??60)):null;
  }
  const changes=output && 'times' in output?output:undefined;
  const count=changes?projected.filter((row,i)=>{
    const prior=base.rows.find(old=>old.id===row.id);
    return prior?.time!==changes.times[i] || prior?.visit?.minutes!==row.visit?.minutes;
  }).length+(adjusted.removed?1:0):0;
  const blocked=!changes?.changed.length || !input || stale || refreshing || busy;
  const details=companionEnabled && !stale && output && input ?
    delayDetails(projected,base.zone,base.now,base.endDate,{...input,first:adjusted.first??first},output):undefined;
  const anchor=base.rows.find(row=>row.id===first);
  const date=anchor?.date?.split('-').reverse().join('/')??
    (anchor?.dayIndex?t('Ngày')+' '+anchor.dayIndex:undefined);
  const chooseChange=(opt:Change)=>{
    qa.begin();
    choose(opt.kind);
    change(opt.id);
    if(opt.kind==='shorten')shorten(String(opt.minutes));
  };
  const precise=details?.kind==='locked'?details.choice:undefined;
  const differences=companionEnabled && stale?[
    ...base.rows.filter(old=>!rows.some(row=>row.id===old.id)).map(old=>
      <li key={old.id}><bdi>{old.title}</bdi> · {en?'No longer on this day':'Không còn trong ngày này'}</li>),
    ...rows.flatMap(row=>{
      const old=base.rows.find(stop=>stop.id===row.id);
      if(!old)return [<li key={row.id}><bdi>{row.title}</bdi> · {en?'Added':'Đã thêm'} · {row.time??'—'}</li>];
      const duration=row.visit?.minutes??60;
      const previous=old.visit?.minutes??60;
      if(row.time===old.time && row.timeLocked===old.timeLocked && previous===duration && row.title===old.title)return [];
      return [<li key={row.id}>
        {row.title!==old.title && <><bdi>{old.title}</bdi> → </>}<bdi>{row.title}</bdi>
        {row.time!==old.time && <> · {old.time??'—'} → <strong>{row.time??'—'}</strong></>}
        {previous!==duration && <> · {previous} → {duration} {en?'min':'phút'}</>}
        {row.timeLocked!==old.timeLocked && (row.timeLocked?(en?' · Locked':' · Đã khóa'):(en?' · Unlocked':' · Đã mở khóa'))}
      </li>];
    }),
  ]:[];
  return <Modal sheet title={t('Tính lại khi trễ')} busy={busy} close={close}>
    <form className="tm-form tm-delay-day" onChange={qa.change} onBlurCapture={qa.blur} onSubmit={async event=>{
      event.preventDefault();
      if(blocked || !changes || !input)return;
      if(using && !usableQuote(offer,ids)){expire(offer);return;}
      const expected=projected.map(({id},i)=>({id,time:changes.times[i]}));
      const key=JSON.stringify([base.revision,input,expected]);
      if(attempt.current?.key!==key)attempt.current={key,id:operationKey()};
      if(await save({action:'delay-day',baseRevision:base.revision,intent:input,expected,operationId:attempt.current.id},qa.begin()))close();
    }}>
      {companionEnabled && <strong><bdi>{tripTitle}</bdi>{tripTitle && date?' · ':''}{date}</strong>}
      <small>{base.zone} · {t('Áp dụng cho lịch chung. Giữ giờ khóa và vé có khung giờ cố định.')}</small>
      <label>{t('Trễ từ hoạt động')}
        <select name="delayFrom" disabled={busy || stale} value={first} onChange={event=>select(event.target.value)}>
          {!base.rows.some(row=>row.id===first) && <option value={first}>{t('Chọn lại hoạt động')}</option>}
          {base.rows.map(row=><option key={row.id} value={row.id}>{row.time??'—'} · {row.title}</option>)}
        </select>
      </label>
      <label>{t('Trễ bao nhiêu phút?')}
        <input name="lateMinutes" aria-invalid={!!delayError} aria-describedby={delayError?'delay-minutes-error':undefined} type="number" required min={1} max={720} disabled={busy} value={minutes} onChange={event=>setMinutes(event.target.value)}/>
      </label>
      {delayError && <small id="delay-minutes-error" role="status">{delayError}</small>}
      {projected.length>1 && !(quoted && quoted.length>1) && <label>{t('Dự trù mỗi chặng khác điểm (phút)')}
        <input name="delayTravel" aria-invalid={!!travelError} aria-describedby={travelError?'delay-travel-error':undefined} type="number" min={0} max={1440} placeholder={t('Nhập ước tính')} disabled={busy}
          value={travel} onChange={event=>{acceptQuote(undefined);setTravel(event.target.value)}}/>
      </label>}
      {offer && <div className="tm-transfer-quote">
        {offer.legs.map((leg,i)=>leg && <small key={ids[i]}>
          <bdi>{projected[i].title}</bdi> → <bdi>{projected[i+1].title}</bdi>
          <span>{t(modeName[leg.mode])} · {leg.source} · ≈ {leg.minutes} {en?'min':'phút'}</span>
        </small>)}
        <button className="tm-inline-action" type="button" disabled={busy} onClick={()=>{
          if(!using && !usableQuote(offer,ids)){expire(offer);return;}
          acceptQuote(using?undefined:offer);
        }}>{using?(en?'Enter my estimate':'Tự nhập thời gian'):(en?'Use route estimates':'Dùng ước tính từ Tối ưu')}</button>
      </div>}
      {selectedQuote && !using && <small role="status">{en?'Route changed or expired. Enter a new estimate.':'Tuyến đã đổi hoặc hết hạn. Nhập lại thời gian di chuyển.'}</small>}
      {travelError && !selectedQuote && <small id="delay-travel-error" role="status">{travelError}</small>}
      <small>{using?(en?'Rounded up to whole minutes, without live traffic.':'Làm tròn lên từng phút, chưa tính giao thông thực tế.'):companionEnabled?
        (en?'Use your travel estimate. Stops at the same place take 0 min between them.':
          'Dùng thời gian bạn dự trù. Hai hoạt động cùng địa điểm tính 0 phút di chuyển.'):
        t('Dùng số phút bạn nhập, không phải thời gian đo trên đường. Cùng vị trí tính 0 phút.')}</small>
      <div className="tm-actions" role="group" aria-label={t('Cách dời giờ')}>
        {(['absorb','shift'] as const).map(value=><button className="tm-chip" type="button" key={value}
          aria-describedby={input?'delay-finish-'+value:undefined} aria-label={t(value==='absorb'?'Tận dụng giờ trống':'Dời cả phần sau')} aria-pressed={strategy===value} disabled={busy} onClick={()=>{qa.begin();pick(value)}}>
          {t(value==='absorb'?'Tận dụng giờ trống':'Dời cả phần sau')}
          {input && <small className="tm-delay-finish" id={'delay-finish-'+value}>{finalTime(value)??(en?'Conflict':'Vướng giờ')}</small>}
        </button>)}
      </div>
      <details className="tm-delay-options" open={!!kind || undefined}>
        <summary>{t('Điều chỉnh một điểm tùy chọn')}</summary>
        <label>{t('Cách điều chỉnh')}
          <select name="delayKind" disabled={busy||stale} value={kind} onChange={event=>{acceptQuote(undefined);choose(event.target.value)}}>
            <option value="">{t('Giữ nguyên các điểm')}</option>
            {Object.entries(options).map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}
          </select>
        </label>
        {kind && <label>{t('Điểm cần điều chỉnh')}
          <select name="delayTarget" value={target} disabled={busy||stale} onChange={event=>change(event.target.value)}>
            <option value="">{t('Chọn hoạt động')}</option>
            {base.rows.slice(Math.max(0,base.rows.findIndex(row=>row.id===first))).map(row=>
              <option key={row.id} value={row.id}>{row.time} · {row.title}</option>)}
          </select>
        </label>}
        {kind==='shorten' && <label>{t('Thời lượng mới (phút)')}
          <input name="delayDuration" type="number" min={1} max={1439} value={duration} disabled={busy||stale} onChange={event=>shorten(event.target.value)}/>
        </label>}
        {kind && <small>{t('Kiểm tra lại chặng đi, việc nhóm và đặt chỗ. Không thay đổi khoản chi.')}</small>}
      </details>
      {companionEnabled && context?.planUpdating && !busy?<p role="status">
        {en?'Checking the new schedule…':'Đang kiểm tra lịch mới…'}
      </p>:stale?<div role="alert">
        <p>{t('Lịch đã thay đổi. Giữ số phút đã nhập và xem lại trước khi lưu.')}</p>
        {differences.length>0 && <ul>{differences}</ul>}
        <button className="tm-button" type="button" disabled={refreshing} onClick={()=>{acceptQuote(undefined);review({rows,revision,zone,endDate,now:Date.now()})}}>{t('Tính lại theo lịch mới')}</button>
      </div>:<>
        {kind && !adjustment?<p role="status">{t('Chọn điểm và kiểm tra thời lượng.')}</p>:
          adjusted.error?<p role="alert">{t(problems[adjusted.error])}</p>:
          !input && !delayError && !travelError && <p role="status">{t('Nhập số phút trễ và dự trù di chuyển để xem trước.')}</p>}
        {output && 'issue' in output && (details?.kind==='locked'?
          <p role="alert">
            <b><bdi>{details.to.title}</bdi> · {en?'Fixed time':'Giờ cố định'} {details.to.time}</b><br/>
            {en?'You are '+details.shortage+' min short. ':'Bạn thiếu '+details.shortage+' phút. '}
            {en?'Starting at ':'Bắt đầu lúc '}{details.at}{en?', allowing ':', trừ '}{details.travel}
            {en?' min for travel leaves at most ':' phút di chuyển, còn tối đa '}{details.limit}
            {en?' min at ':' phút ở '}<bdi>{details.from.title}</bdi>
            {en?' instead of ':' thay vì '}{details.stay}{en?' min.':' phút.'}
          </p>:<p role="alert"><b>{projected[output.index]?.title}</b> · {t(issues[output.issue])}</p>)}
        {precise?.kind==='shorten' && !busy && !refreshing &&
          <button type="button" className="tm-chip" onClick={()=>chooseChange(precise)}>
            {en?'Preview a shorter visit of ':'Xem thử nếu rút còn '}{precise.minutes}{en?' min':' phút'}
          </button>}
        {!using && !precise && !kind && !busy && !refreshing && output && 'issue' in output && ['hours','locked','travel','overnight'].includes(output.issue) &&
          <DelayOptions key={JSON.stringify([base.revision,first,minutes,travel,strategy])}
            rows={base.rows} first={first} zone={base.zone} now={base.now} endDate={base.endDate} minutes={minutes} travel={travel}
            strategy={strategy} pick={chooseChange}/>}
        {adjusted.removed && <p><b>{adjusted.removed.title}</b> → {adjusted.removed.date?.split('-').reverse().join('/')??
          (adjusted.removed.dayIndex?t('Ngày')+' '+adjusted.removed.dayIndex:t('Ý tưởng'))} · {t('Bỏ giờ hẹn và khung mở cửa cũ.')}</p>}
        {details?.kind==='leg' && <div role="status">
          <strong><bdi>{details.next.title}</bdi> · {details.arrival}</strong><br/>
          {details.travel}{en?' min to get there · ':' phút di chuyển · '}
          {details.buffer?(en?details.buffer+' min to spare':'Còn '+details.buffer+' phút dự phòng'):
            (en?'No buffer left':'Không còn thời gian dự phòng')}
          <ListedVisit id={details.next.placeId} time={details.arrival} date={details.next.date}
            zone={base.zone} minutes={details.next.visit?.minutes??60}/>
          {!details.next.visit?.windows && <small><br/>{en?'Hours on this date are unconfirmed.':'Chưa xác nhận giờ của ngày này.'}
            {details.next.placeId && <> <Link to={'/places/'+encodeURIComponent(details.next.placeId)} target="_blank" rel="noopener noreferrer">
              {en?'Check place in a new tab':'Kiểm tra địa điểm ở thẻ mới'}
            </Link></>}
          </small>}
        </div>}
        {changes && <ol className="tm-delay-preview">
          {projected.map((row,index)=>{
            const old=base.rows.find(item=>item.id===row.id)!;
            const different=row.visit?.minutes!==old.visit?.minutes;
            return <li key={row.id} data-moved={different || old.time!==changes.times[index]}>
              <span>{row.title} {row.timeLocked?'· '+t('Khóa giờ'):''}
                {different && <small> · {old.visit?.minutes??60} → {row.visit?.minutes} {t('phút')}</small>}</span>
              <span>{old.time}{old.time!==changes.times[index] && <b> → {changes.times[index]}</b>}
                {companionEnabled && <small>–{clock(minuteOfDay(changes.times[index])+(row.visit?.minutes??60))}</small>}
              </span>
            </li>;
          })}
        </ol>}
        {companionEnabled && changes && <small>{count}{en?' stops will change. The group can see the new times after you confirm.':
          ' hoạt động thay đổi. Nhóm sẽ thấy lịch mới sau khi bạn xác nhận.'}</small>}
        <Message error={error}/>
      </>}
      {companionEnabled && context?.retryPlan && <div role="alert">
        {en?'Could not load the updated schedule. Your inputs are still here.':'Chưa tải được lịch mới. Các số bạn nhập vẫn còn ở đây.'}
        <button type="button" className="tm-inline-action" onClick={context.retryPlan}>{t('Thử lại')}</button>
      </div>}
      <button className="tm-button tm-primary" disabled={blocked}>{t(adjustment?'Xác nhận đổi lịch':'Xác nhận dời giờ')}{changes && !stale?' · '+count:''}</button>
      {companionEnabled && <button type="button" className="tm-inline-action" disabled={busy} onClick={()=>{
        qa.begin()?.cancel();
        close();
      }}>
        {en?'Keep the current schedule':'Giữ lịch cũ'}
      </button>}
    </form>
  </Modal>;
}
