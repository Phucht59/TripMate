import {useRef,useState} from 'react';
import {delayIntent,delayedDay} from '@tripmate/api-contract/journey';
import {localClockValue} from '@tripmate/api-contract';
import {Modal,Message} from '@/components/tripmate/Controls';
import {operationKey} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import type {Stop,TripMutation} from './journey';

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
type DelayWrite=Extract<TripMutation,{action:'delay-day'}>;
type Props={rows:Stop[];zone:string;revision:number;initial?:string;close:()=>void;
  save:(value:DelayWrite)=>Promise<boolean>;busy:boolean;error?:Error;refreshing:boolean};
export function DelayDay({rows,revision,zone,initial,close,save,busy,error,refreshing}:Props){
  const t=useTranslate();
  const [base,review]=useState(()=>({rows,revision,zone,now:Date.now()}));
  const stale=revision!==base.revision;
  const [first,select]=useState(()=>initial??rows.find(row=>{
    const at=localClockValue(zone,row.date,row.time);
    return row.time && (typeof at!=='number'||at+(row.visit?.minutes??60)*60000>base.now);
  })?.id??rows[0]?.id);
  const [minutes,setMinutes]=useState('45');
  const [travel,setTravel]=useState('');
  const [strategy,pick]=useState<'absorb'|'shift'>('absorb');
  const attempt=useRef<{key:string;id:string}|null>(null);
  const legs=base.rows.slice(1).map((row,i)=>{
    const prev=base.rows[i];
    const same=(row.placeId && row.placeId===prev.placeId) || (row.coordinates && String(row.coordinates)===String(prev.coordinates));
    return same?0:travel.trim()?Number(travel):NaN;
  });
  const input=delayIntent.safeParse({first,minutes:Number(minutes),travel:legs,strategy}).data;
  const output=input && delayedDay(base.rows,base.zone,input,base.now);
  const changes=output && 'times' in output?output:undefined;
  const blocked=!changes || !input || stale || refreshing || busy;
  return <Modal sheet title={t('Tính lại khi trễ')} busy={busy} close={close}>
    <form className="tm-form tm-delay-day" onSubmit={async event=>{
      event.preventDefault();
      if(blocked || !changes || !input)return;
      const expected=base.rows.map(({id},i)=>({id,time:changes.times[i]}));
      const key=JSON.stringify([base.revision,input,expected]);
      if(attempt.current?.key!==key)attempt.current={key,id:operationKey()};
      if(await save({action:'delay-day',baseRevision:base.revision,intent:input,expected,operationId:attempt.current.id}))close();
    }}>
      <small>{base.zone} · {t('Áp dụng cho lịch chung. Giữ thứ tự, thời lượng và giờ khóa.')}</small>
      <label>{t('Trễ từ hoạt động')}
        <select name="delayFrom" disabled={busy || stale} value={first} onChange={event=>select(event.target.value)}>
          {!base.rows.some(row=>row.id===first) && <option value={first}>{t('Chọn lại hoạt động')}</option>}
          {base.rows.map(row=><option key={row.id} value={row.id}>{row.time??'—'} · {row.title}</option>)}
        </select>
      </label>
      <label>{t('Trễ bao nhiêu phút?')}
        <input name="lateMinutes" type="number" required min={1} max={720} disabled={busy} value={minutes} onChange={event=>setMinutes(event.target.value)}/>
      </label>
      {base.rows.length>1 && <label>{t('Dự trù mỗi chặng khác điểm (phút)')}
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
      {stale?<div role="alert">
        <p>{t('Lịch đã thay đổi. Giữ số phút đã nhập và xem lại trước khi lưu.')}</p>
        <button className="tm-button" type="button" disabled={refreshing} onClick={()=>review({rows,revision,zone,now:Date.now()})}>{t('Tính lại theo lịch mới')}</button>
      </div>:<>
        {!input && <p role="status">{t('Nhập số phút trễ và dự trù di chuyển để xem trước.')}</p>}
        {output && 'issue' in output && <p role="alert"><b>{base.rows[output.index]?.title}</b> · {t(issues[output.issue])}</p>}
        {changes && <ol className="tm-delay-preview">
          {base.rows.map((row,index)=><li key={row.id} data-moved={changes.changed.includes(index)}>
            <span>{row.title} {row.timeLocked?'· '+t('Khóa giờ'):''}</span>
            <span>{row.time}{row.time!==changes.times[index] && <b> → {changes.times[index]}</b>}</span>
          </li>)}
        </ol>}
        <Message error={error}/>
      </>}
      <button className="tm-button tm-primary" disabled={blocked}>{t('Xác nhận dời giờ')}{changes && !stale?' · '+changes.changed.length:''}</button>
    </form>
  </Modal>;
}
