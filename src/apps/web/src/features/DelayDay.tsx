import {useRef,useState} from 'react';
import {delayIntent,delayedDay,adjustDelay,delayAdjustment} from '@tripmate/api-contract/journey';
import {localClockValue} from '@tripmate/api-contract';
import {Modal,Message} from '@/components/tripmate/Controls';
import {operationKey} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import type {Stop,TripMutation} from './journey';
import {DelayOptions} from './assistant/SmartPlanner';
import {transferMinutes} from './assistant/delayIdeas';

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
type Props={rows:Stop[];endDate:string|null;zone:string;revision:number;initial?:string;minutesHint?:number;close:()=>void;
  save:(value:DelayWrite)=>Promise<boolean>;busy:boolean;error?:Error;refreshing:boolean};
export function DelayDay({rows,endDate,revision,zone,initial,minutesHint,close,save,busy,error,refreshing}:Props){
  const t=useTranslate();
  const [base,review]=useState(()=>({rows,revision,zone,endDate,now:Date.now()}));
  const stale=revision!==base.revision;
  const [first,select]=useState(()=>initial??rows.find(row=>{
    const at=localClockValue(zone,row.date,row.time);
    return row.time && (typeof at!=='number'||at+(row.visit?.minutes??60)*60000>base.now);
  })?.id??rows[0]?.id);
  const [minutes,setMinutes]=useState(String(minutesHint??45));
  const [travel,setTravel]=useState('');
  const [strategy,pick]=useState<'absorb'|'shift'>('absorb');
  const attempt=useRef<{key:string;id:string}|null>(null);
  const [kind,choose]=useState('');
  const [target,change]=useState('');
  const [duration,shorten]=useState('30');
  const adjustment=kind?delayAdjustment.safeParse({kind,id:target,...(kind==='shorten' && {minutes:Number(duration)})}).data:undefined;
  const adjusted=adjustDelay(base.rows,first,adjustment,base.zone,base.now,base.endDate);
  const projected=adjusted.rows??base.rows;
  const legs=transferMinutes(projected,travel);
  const input=adjusted.rows && (!kind||adjustment)?delayIntent.safeParse({first,minutes:Number(minutes),travel:legs,strategy,adjustment}).data:undefined;
  const output=input && delayedDay(projected,base.zone,{...input,first:adjusted.first??first},base.now);
  const changes=output && 'times' in output?output:undefined;
  const count=changes?projected.filter((row,i)=>{
    const prior=base.rows.find(old=>old.id===row.id);
    return prior?.time!==changes.times[i] || prior?.visit?.minutes!==row.visit?.minutes;
  }).length+(adjusted.removed?1:0):0;
  const blocked=!changes?.changed.length || !input || stale || refreshing || busy;
  return <Modal sheet title={t('Tính lại khi trễ')} busy={busy} close={close}>
    <form className="tm-form tm-delay-day" onSubmit={async event=>{
      event.preventDefault();
      if(blocked || !changes || !input)return;
      const expected=projected.map(({id},i)=>({id,time:changes.times[i]}));
      const key=JSON.stringify([base.revision,input,expected]);
      if(attempt.current?.key!==key)attempt.current={key,id:operationKey()};
      if(await save({action:'delay-day',baseRevision:base.revision,intent:input,expected,operationId:attempt.current.id}))close();
    }}>
      <small>{base.zone} · {t('Áp dụng cho lịch chung. Giữ giờ khóa và vé có khung giờ cố định.')}</small>
      <label>{t('Trễ từ hoạt động')}
        <select name="delayFrom" disabled={busy || stale} value={first} onChange={event=>select(event.target.value)}>
          {!base.rows.some(row=>row.id===first) && <option value={first}>{t('Chọn lại hoạt động')}</option>}
          {base.rows.map(row=><option key={row.id} value={row.id}>{row.time??'—'} · {row.title}</option>)}
        </select>
      </label>
      <label>{t('Trễ bao nhiêu phút?')}
        <input name="lateMinutes" type="number" required min={1} max={720} disabled={busy} value={minutes} onChange={event=>setMinutes(event.target.value)}/>
      </label>
      {projected.length>1 && <label>{t('Dự trù mỗi chặng khác điểm (phút)')}
        <input name="delayTravel" type="number" min={0} max={1440} placeholder={t('Nhập ước tính')} disabled={busy}
          value={travel} onChange={event=>setTravel(event.target.value)}/>
      </label>}
      <small>{t('Dùng số phút bạn nhập, không phải thời gian đo trên đường. Cùng vị trí tính 0 phút.')}</small>
      <div className="tm-actions" role="group" aria-label={t('Cách dời giờ')}>
        {(['absorb','shift'] as const).map(value=><button className="tm-chip" type="button" key={value}
          aria-pressed={strategy===value} disabled={busy} onClick={()=>pick(value)}>
          {t(value==='absorb'?'Tận dụng giờ trống':'Dời cả phần sau')}
        </button>)}
      </div>
      <details className="tm-delay-options" open={!!kind || undefined}>
        <summary>{t('Điều chỉnh một điểm tùy chọn')}</summary>
        <label>{t('Cách điều chỉnh')}
          <select name="delayKind" disabled={busy||stale} value={kind} onChange={event=>choose(event.target.value)}>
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
      {stale?<div role="alert">
        <p>{t('Lịch đã thay đổi. Giữ số phút đã nhập và xem lại trước khi lưu.')}</p>
        <button className="tm-button" type="button" disabled={refreshing} onClick={()=>review({rows,revision,zone,endDate,now:Date.now()})}>{t('Tính lại theo lịch mới')}</button>
      </div>:<>
        {kind && !adjustment?<p role="status">{t('Chọn điểm và kiểm tra thời lượng.')}</p>:
          adjusted.error?<p role="alert">{t(problems[adjusted.error])}</p>:
          !input && <p role="status">{t('Nhập số phút trễ và dự trù di chuyển để xem trước.')}</p>}
        {output && 'issue' in output && <p role="alert"><b>{projected[output.index]?.title}</b> · {t(issues[output.issue])}</p>}
        {!kind && !busy && !refreshing && output && 'issue' in output && ['hours','locked','travel','overnight'].includes(output.issue) &&
          <DelayOptions key={JSON.stringify([base.revision,first,minutes,travel,strategy])}
            rows={base.rows} first={first} zone={base.zone} now={base.now} endDate={base.endDate} minutes={minutes} travel={travel}
            strategy={strategy} pick={opt=>{choose(opt.kind);change(opt.id);if(opt.kind==='shorten')shorten(String(opt.minutes))}}/>}
        {adjusted.removed && <p><b>{adjusted.removed.title}</b> → {adjusted.removed.date?.split('-').reverse().join('/')??
          (adjusted.removed.dayIndex?t('Ngày')+' '+adjusted.removed.dayIndex:t('Ý tưởng'))} · {t('Bỏ giờ hẹn và khung mở cửa cũ.')}</p>}
        {changes && <ol className="tm-delay-preview">
          {projected.map((row,index)=>{
            const old=base.rows.find(item=>item.id===row.id)!;
            const different=row.visit?.minutes!==old.visit?.minutes;
            return <li key={row.id} data-moved={different || old.time!==changes.times[index]}>
              <span>{row.title} {row.timeLocked?'· '+t('Khóa giờ'):''}
                {different && <small> · {old.visit?.minutes??60} → {row.visit?.minutes} {t('phút')}</small>}</span>
              <span>{old.time}{old.time!==changes.times[index] && <b> → {changes.times[index]}</b>}</span>
            </li>;
          })}
        </ol>}
        <Message error={error}/>
      </>}
      <button className="tm-button tm-primary" disabled={blocked}>{t(adjustment?'Xác nhận đổi lịch':'Xác nhận dời giờ')}{changes && !stale?' · '+count:''}</button>
    </form>
  </Modal>;
}
