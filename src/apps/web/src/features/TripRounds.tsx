import {recordReturn} from '@/lib/returnSignals';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ChevronLeft, Users, Vote } from 'lucide-react';
import './tripOperations.css';
import type { z } from 'zod';
import { calendarChange } from '@tripmate/api-contract/journey';
import { tripSpan } from '@tripmate/api-contract';
import { voteWindow, roundInput, type roundHistory, type roundOverview, type Answer } from '@tripmate/api-contract/rounds';
import { Modal, Message, More } from '@/components/tripmate/Controls';
import { api, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import { watchDecisions } from '@/lib/chatSignal';
import { useTranslate, useLanguage } from '@/lib/language';
import { useSession } from '@/lib/session';
import { PreparationChanges } from './Preparation';
import { RoundPlaces } from './RoundPlaces';
import {EstimateEditor,OptionEstimate,readEstimates} from './assistant/RoundEstimates';
import { TaskChanges } from './IdeaDiscussion';
import { useTrip } from './Trips';
import type { TripResult } from './journey';

type Poll=z.infer<typeof roundOverview>;
type Round=NonNullable<Poll['round']>;
type Payload=z.infer<typeof roundInput>;
type Send=(payload:Record<string,unknown>)=>void;

function displayDay(day:string) {
  const lang=useLanguage.getState().language;
  return new Date(day+'T00:00:00Z').toLocaleDateString(lang,{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'});
}

export function TripRounds(){
  const t=useTranslate();
  const [params,setParams]=useSearchParams();
  const [shown,setShown]=useState(()=>params.get('round')==='1');
  return <>
    <button aria-label={t('Bình chọn nhóm')} type="button" className="tm-text-button" onClick={()=>setShown(true)}><Vote size={17}/><span className="tm-tool-name">{t('Bình chọn nhóm')}</span><span className="tm-tool-compact" aria-hidden="true">{t('Bình chọn')}</span></button>
    {shown && createPortal(<RoundDialog close={()=>{
      setShown(false);
      if(params.has('round')) {const next=new URLSearchParams(params);next.delete('round');setParams(next,{replace:true});}
    }}/>,document.body)}
  </>;
}

function RoundDialog({close}:{close:()=>void}){
  const t=useTranslate();
  const {data,refresh,recheck}=useTrip();
  const {trip,role}=data;
  const uid=useSession(state=>state.user?.uid);
  const generation=useSession(state=>state.generation);
  const [edit,setEdit]=useState<{mode:'draft'|'answer'|'finalize'|'cancel';snapshot:Poll}>();
  const [showHistory,setShowHistory]=useState(false);
  const [invalid,setInvalid]=useState(false);
  const [receipt,setReceipt]=useState('');
  const path='/v1/trips/'+trip.id+'/rounds';
  const query=useResource<Poll>(path,undefined,true);
  const history=usePaged<z.infer<typeof roundHistory>>(showHistory ? path+'/history' : null);
  const poll=query.data;
  const round=poll?.round;
  const owner=role==='OWNER';
  const editable=trip.state==='OPEN';
  const pending=useRef<{intent:string;operationId:string}|undefined>(undefined);
  const [scope,setScope]=useState({});
  const mutation=useMutation(async(input:Payload)=>{
    const intent=JSON.stringify({...input,operationId:undefined});
    const operationId=pending.current?.intent===intent ? pending.current.operationId : input.operationId;
    pending.current={intent,operationId};
    const saved=await api<{ok:true}>(path,{method:'POST',generation,body:{...input,operationId}});
    pending.current=undefined;
    return saved;
  },edit??scope);
  const updating=query.refresh;
  // TripWorkspace suspends this dialog offline and rechecks access on return.
  // Keep unsent answers visible for review if a different ballot comes back.
  const changed=!!edit && !!poll && (edit.mode==='answer'
    ? edit.snapshot.round?.expected!==round?.expected || round?.state!=='open' || !round.eligible
    : edit.snapshot.version!==poll.version);
  const checking=!!query.error || changed;
  useEffect(()=>{
    if(!uid)return;
    let disposed=false;
    let cancel:(()=>void)|undefined;
    let timer:number|undefined;
    const refreshSoon=()=>{
      if(disposed)return;
      clearTimeout(timer);
      timer=window.setTimeout(updating,230);
    };
    void watchDecisions(trip.id,role,uid,refreshSoon,refreshSoon).then(stop=>{
      if(disposed)stop();else cancel=stop;
    },refreshSoon);
    return ()=>{disposed=true;cancel?.();clearTimeout(timer);};
  },[role,trip.id,uid,updating]);
  useEffect(()=>{
    if(!poll || (poll.round?.state!=='open' && poll.round?.state!=='draft') || !poll.round.setup.deadline || poll.round.setup.deadline<=poll.now)return;
    const timer=window.setTimeout(updating,Math.max(100,Math.min(2_000_000_000,poll.round.setup.deadline-poll.now+100)));
    return ()=>clearTimeout(timer);
  },[poll,updating]);
  const send:Send=async body=>{
    if(checking)return;
    const parsed=roundInput.safeParse({expected:(edit?.snapshot??poll)?.version,operationId:operationKey(),...body});
    setReceipt('');
    setInvalid(!parsed.success);
    if(!parsed.success)return;
    if(await mutation.run(parsed.data)){
      if(parsed.data.action==='answer' || parsed.data.action==='suggest')recordReturn('group-response');
      setEdit(undefined);
      setReceipt(parsed.data.action==='answer'?t('Đã lưu phiếu của bạn.'):t('Đã cập nhật bình chọn.'));
      // Do not render the previous ballot as if it were the saved result.
      query.discard();
      updating();
      if(parsed.data.action==='finalize')refresh();
    }
  };
  const begin=(mode:NonNullable<typeof edit>['mode'])=>{
    if(!poll)return;
    setEdit({mode,snapshot:poll});setReceipt('');setInvalid(false);
  };
  const reset=()=>{setScope({});setEdit(undefined);setShowHistory(false);setInvalid(false);updating();};
  const network=mutation.error instanceof TripMateError ? mutation.error : undefined;
  const stale=network && [403,404,409].includes(network.status);
  const locked=checking || mutation.pending || !!stale;
  const canDraft=editable && owner && (!round || ['final','cancelled','draft'].includes(round.state));
  return <Modal title={showHistory?t('Các vòng đã kết thúc'):t('Bình chọn nhóm')} close={close} busy={mutation.pending} className="tm-round-dialog">
    <div className="tm-stack tm-round">
      {(edit || showHistory) && <button className="tm-text-button tm-round-back" disabled={mutation.pending} onClick={reset}><ChevronLeft size={18} aria-hidden="true"/>{t('Quay lại')}</button>}
      <Message loading={query.loading} error={query.error} retry={recheck}/>
      {edit && query.refreshing && <small role="status">{t('Đang cập nhật bình chọn…')}</small>}
      {changed && <p role="alert">{t('Bình chọn đã thay đổi. Xem lại lựa chọn của bạn rồi quay lại để mở phiếu mới.')}</p>}
      {receipt && !showHistory && <p role="status">{receipt}</p>}
      {invalid && <p role="alert">{t('Kiểm tra lựa chọn, ngày và khoảng chi. Các phương án cần khác nhau.')}</p>}
      {stale ? <div role="alert">
        <p>{network.code==='stop-time-locked'?t('Hãy mở khóa các mốc giờ trước khi dời ngày.'):
          t('Quyền, phiếu hoặc lịch đã đổi. Xem lại dữ liệu mới trước khi tiếp tục.')}</p>
        <button type="button" className="tm-text-button" onClick={()=>{reset();refresh();}}>{t('Cập nhật')}</button>
      </div> : <Message error={mutation.error}/>}
      {showHistory ? <>
        <Message loading={history.loading} error={history.error??history.more.error} retry={history.refresh}/>
        {history.data && !history.items.length && <p>{t('Chưa có vòng nào kết thúc.')}</p>}
        {history.items.map(entry=><div className="tm-money-event" key={entry.id}>
          <strong>{entry.result?.choice ?? (entry.cause==='transfer'?t('Đã hủy khi chuyển chủ chuyến'):t('Đã hủy'))}</strong>
          <small>{entry.options.join(' · ')}</small>
          {entry.result && <p>{displayDay(entry.result.start)} – {displayDay(entry.result.end)} · {entry.result.reason}</p>}
        </div>)}
        <More cursor={history.cursor} pending={history.more.pending} onMore={()=>void history.more.run(undefined)}/>
      </> : poll && <fieldset className="tm-round-fields" disabled={locked}>
        {edit ? <RoundEditor mode={edit.mode} snapshot={edit.snapshot} data={data} send={send}/> : <>
          {!round && <p>{owner?t('Cùng chọn điểm đến hoặc hoạt động và tìm ngày phù hợp cho nhóm.'):t('Chủ chuyến chưa mở bình chọn.')}</p>}
          {round && <RoundStatus round={round} now={poll.now} zone={trip.timezone} owner={owner} editable={editable} send={send} begin={begin}/>}
          {canDraft && <button className="tm-button tm-primary" onClick={()=>begin('draft')}>{round?.state==='draft'?t('Sửa nháp'):t('Tạo vòng mới')}</button>}
          <button className="tm-text-button" onClick={()=>setShowHistory(true)}>{t('Các vòng đã kết thúc')}</button>
        </>}
      </fieldset>}
    </div>
  </Modal>;
}

function RoundStatus({round:r,now,zone,owner,editable,send,begin}:{
  now:number;zone:string;
  round:Round;owner:boolean;editable:boolean;send:Send;begin:(mode:'answer'|'finalize'|'cancel')=>void;
}){
  const t=useTranslate();
  const lang=useLanguage(state=>state.language);
  const {setup:s,state}=r;
  const blocked=state==='draft' && !voteWindow(s.start,zone,now).accepts(s.deadline);
  const [more,setMore]=useState(false);
  const running=state==='open';
  const ended=state==='final'||state==='cancelled';
  const label={draft:t('Bản nháp'),open:t('Đang mở'),closed:t('Đã đóng'),final:t('Đã chốt'),cancelled:t('Đã hủy')};
  const n=r.total-r.missing.length;
  return <>
    <div className="tm-round-caption"><strong>{label[state]}</strong> · {s.kind==='destination'?t('Điểm đến'):t('Hoạt động')}</div>
    {r.result ? <><h3>{r.result.choice}</h3><b>{displayDay(r.result.start)} – {displayDay(r.result.end)}</b><p>{r.result.reason}</p></> :
      blocked ? <small role="status">{lang==='en'?'Draft only. Set a deadline before the first travel date.':'Chỉ lưu nháp. Đặt hạn trước ngày đi sớm nhất để mở bình chọn.'}</small> :
      !ended && s.deadline!==null && <small>{t('Hạn trả lời')} · {new Date(s.deadline).toLocaleString(lang,{timeZone:zone,timeZoneName:'short'})}</small>}
    {running && editable && r.eligible && <button className="tm-button tm-primary" onClick={()=>begin('answer')}>
      {r.mine?t('Đổi phiếu'):t('Bỏ phiếu và chọn ngày rảnh')}</button>}
    {!ended && state!=='draft' && <>
      <strong>{n}/{r.total} {t('người đã trả lời')}</strong>
      {!!r.missing.length && <small>{t('Chưa trả lời')} · {r.missing.join(', ')}</small>}
      <small>{t('Tỷ lệ theo người đã trả lời')} · {s.multiple?t('Chọn nhiều'):t('Chọn một')}</small>
    </>}
    {!ended && s.options.map((name,i)=><div className="tm-round-option" key={i}>
      <span>{name}{r.mine?.choices.includes(i)?' ✓':''}</span>
      {state!=='draft' && <b>{r.counts[i]}/{n}</b>}
      <OptionEstimate comparison={s.comparison} option={name}/>
      {r.priceFit?.[i] && <small style={{gridColumn:'1/-1'}}>{t('Trong số người chia sẻ mức chi')} · {t(
        r.priceFit[i]==='mixed'?'Hai ý kiến ngang nhau':r.priceFit[i]==='most'?'Đa số thấy vừa sức':'Đa số thấy quá cao')}</small>}
      {n>0 && <progress value={r.counts[i]} max={n} aria-label={name}/>}
    </div>)}
    {running && editable && r.eligible && (owner||s.suggestions) && s.options.length<12 &&
      <form className="tm-round-pair" onSubmit={e=>{e.preventDefault();send({action:'suggest',option:new FormData(e.currentTarget).get('option')});}}>
        <input name="option" placeholder={t('Thêm phương án')} aria-label={t('Thêm phương án')} required maxLength={100}/>
        <button className="tm-text-button">{t('Đề xuất')}</button>
      </form>}
    {!ended && <>
      <h3>{t('Ngày phù hợp')} · {s.days} {t('ngày')}</h3>
      {n>0 ? <>
        {r.dates[0]?.available<r.total && <p>{t('Chưa có ngày đủ cả nhóm. Người chưa trả lời không được tính là bận.')}</p>}
        {r.dates.slice(0,more?undefined:3).map(d=><div key={d.start} className="tm-round-date">
          <span>{displayDay(d.start)} – {displayDay(d.end)}{d.weekend?' · '+t('Cuối tuần'):''}</span>
          <b>{d.available}/{r.total} {t('người rảnh')}</b>
          {!!d.possible && <small>{d.possible} {t('người có thể đi, chưa xác nhận')}</small>}
        </div>)}
        {r.dates.length>3 && <button className="tm-text-button" onClick={()=>setMore(!more)}>{more?t('Thu gọn'):t('Xem các ngày khác')}</button>}
        <small>{t('Ưu tiên nhiều người rảnh đủ số ngày, sau đó xét sở thích cuối tuần.')}</small>
      </> : <p>{displayDay(s.start)} – {displayDay(s.end)}</p>}
      <small>{t('Chủ chuyến chốt kết quả hoặc mở vòng mới sau khi kết thúc.')}</small>
      <small>{t('Chốt danh sách khi mở vòng. Người mới hoặc đổi quyền cần vòng mới. Phiếu hết quyền sẽ bị loại.')}</small>
      {owner && editable && <>
        {state==='draft' && <button className="tm-button tm-primary" disabled={blocked} onClick={()=>send({action:'open'})}>{t('Mở bình chọn')}</button>}
        {running && <button className="tm-button" onClick={()=>send({action:'close'})}>{t('Đóng nhận phiếu')}</button>}
        {state==='closed' && !!r.dates[0]?.available && <button className="tm-button tm-primary" onClick={()=>begin('finalize')}>{t('Xem trước khi chốt')}</button>}
        <button className="tm-text-button" onClick={()=>begin('cancel')}>{t('Hủy vòng này')}</button>
      </>}
    </>}
  </>;
}

function RoundEditor({mode,snapshot,data,send}:{
  mode:'draft'|'answer'|'finalize'|'cancel';snapshot:Poll;data:TripResult;send:Send;
}){
  const t=useTranslate();
  const r=snapshot.round;
  const en=useLanguage(state=>state.language)==='en';
  const initial=r?.state==='draft'?r.setup:undefined;
  const [start,setStart]=useState(initial?.start??data.trip.startDate??'');
  const [end,setEnd]=useState(initial?.end??data.trip.endDate??'');
  const span=start && end?tripSpan(start,end):0;
  const maxDays=Math.max(1,Math.min(14,span||14));
  const [days,setDays]=useState<string>();
  const length=days??String(initial?.days??Math.min(2,maxDays));
  const room=voteWindow(start,data.trip.timezone,snapshot.now);
  const [hours,setHours]=useState<string>();
  const duration=hours??String(Math.min(24,room.hours));
  const keep=hours===undefined && initial?.deadline && room.accepts(initial.deadline)?initial.deadline:null;
  const deadline=keep??(room.hours>0?snapshot.now+Number(duration)*3600000:null);
  const hasTime=room.accepts(deadline);
  const [options,changeOptions]=useState(()=>r?.setup.options.join('\n')??'');
  const available=[...new Set(data.activities.map(item=>item.title.trim()).filter(title=>title && title.length<=100))];
  if(mode==='cancel')return <>
    <p>{t('Phiếu sẽ ngừng được tính. Bạn có thể tạo vòng mới để bình chọn lại.')}</p>
    <button className="tm-button" onClick={()=>send({action:'cancel'})}>{t('Xác nhận hủy vòng')}</button>
  </>;
  if(mode==='draft'){
    const s=r?.setup;
    return <form className="tm-form" onSubmit={event=>{
      event.preventDefault();
      const f=new FormData(event.currentTarget);
      const labels=String(f.get('options')).split('\n').map(row=>row.trim()).filter(Boolean);
      const comparison=readEstimates(f,labels);
      send({action:'draft',setup:{kind:f.get('kind'),options:labels,...(comparison && {comparison}),
        start,end,days:Number(length),deadline,
        multiple:f.has('multiple'),suggestions:f.has('suggestions')}});
    }}>
      <label>{t('Cả nhóm chọn gì?')}<select name="kind" defaultValue={s?.kind}>
        <option value="destination">{t('Điểm đến')}</option><option value="activity">{t('Hoạt động')}</option>
      </select></label>
      <label>{t('Mỗi dòng một phương án, từ 2 đến 12')}<textarea name="options" rows={3} value={options} onChange={e=>changeOptions(e.target.value)} required/></label>
      <RoundPlaces options={options.split('\n').map(line=>line.trim()).filter(Boolean)}
        add={name=>changeOptions([options.trim(),name].filter(Boolean).join('\n'))}/>
      <EstimateEditor options={options.split('\n').map(line=>line.trim()).filter(Boolean)} initial={s?.comparison}/>
      {!!available.length && <details>
        <summary>{t('Chọn từ ý tưởng và lịch chung')}</summary>
        <small>{t('Chỉ lấy tên. Kiểm tra lại thông tin riêng trước khi mở vòng.')}</small>
        {available.map(title=><button type="button" key={title} className="tm-text-button"
          disabled={options.split('\n').map(line=>line.trim()).includes(title)||options.split('\n').filter(Boolean).length>=12}
          onClick={()=>changeOptions([options.trim(),title].filter(Boolean).join('\n'))}>+ {title}</button>)}
      </details>}
      <label className="tm-round-check"><input type="checkbox" name="multiple" defaultChecked={s?.multiple}/>{t('Cho chọn nhiều phương án')}</label>
      <label className="tm-round-check"><input type="checkbox" name="suggestions" defaultChecked={s?.suggestions}/>{t('Cho thành viên đề xuất thêm')}</label>
      <strong>{t('Tìm ngày trong khoảng tối đa 90 ngày')}</strong>
      <div className="tm-round-pair">
        <label>{t('Từ ngày')}<input name="start" type="date" required
          onInvalid={e=>{if(e.currentTarget.validity.valueMissing)e.currentTarget.setCustomValidity(t('Chọn ngày bắt đầu.'))}}
          onInput={e=>e.currentTarget.setCustomValidity('')} value={start} onChange={e=>setStart(e.currentTarget.value)}/></label>
        <label>{t('Đến ngày')}<input name="end" type="date" required
          onInvalid={e=>{if(e.currentTarget.validity.valueMissing)e.currentTarget.setCustomValidity(t('Chọn ngày kết thúc.'))}}
          onInput={e=>e.currentTarget.setCustomValidity('')} value={end} onChange={e=>setEnd(e.currentTarget.value)}/></label>
      </div>
      <div className="tm-round-pair">
        <label>{t('Số ngày đi')}<input name="days" type="number" min={1} max={maxDays} required value={length} onChange={e=>setDays(e.target.value)}/></label>
        <label>{t('Đóng sau (giờ)')}<input name="hours" type="number" min={1} max={room.hours||720} disabled={!room.hours} required={!keep} value={keep||!room.hours?'':duration} placeholder={keep?(en?'Keep deadline':'Giữ hạn cũ'):'—'} onChange={e=>setHours(e.target.value)}/></label>
      </div>
      {span>0 && Number(length)>maxDays && <button type="button" className="tm-inline-action" onClick={()=>setDays(String(maxDays))}>
        {en?'Use available days':'Giảm số ngày đi còn'} · {maxDays}</button>}
      {start && end && (span<1 || span>90) && <small role="alert">{en?'Choose a period of 1 to 90 days.':'Chọn khoảng từ 1 đến 90 ngày.'}</small>}
      {start && <small role="status">{hasTime && deadline!==null
        ? t('Hạn trả lời')+' · '+new Date(deadline).toLocaleString(en?'en':'vi',{timeZone:data.trip.timezone,timeZoneName:'short'})
        : room.hours ? (en?'Hours before departure, up to ':'Hạn trước ngày đi, số giờ tối đa là ')+room.hours
        : en?'No time to vote. Save a draft or choose a later date.':'Không còn đủ giờ để bình chọn. Lưu nháp hoặc chọn ngày muộn hơn.'}</small>}
      <small>{t('Hạn tính từ lúc bắt đầu soạn. Bản nháp chỉ chủ chuyến xem được.')}</small>
      <button className="tm-button tm-primary" disabled={!!start && !!end && (span<1 || span>90 || Number(length)>maxDays || (room.hours>0 && !hasTime))}>{t('Lưu nháp bình chọn')}</button>
    </form>;
  }
  if(!r)return null;
  return mode==='answer'?<AnswerForm round={r} send={send}/>:<Preview round={r} data={data} send={send}/>;
}

function Ranges({kind,round}:{kind:'free'|'busy'|'possible';round:Round}){
  const t=useTranslate();
  const [rows,setRows]=useState(()=>round.mine?.[kind]?.map((item,i)=>({...item,key:i}))??[]);
  const serial=useRef(20);
  const label=kind==='possible'?t('Thêm khoảng có thể đi'):kind==='free'?t('Thêm khoảng rảnh'):t('Thêm ngày bận');
  return <div className="tm-stack">
    {rows.map(row=><div key={row.key} className="tm-round-range">
      <label>{kind==='possible'?t('Có thể đi từ'):kind==='free'?t('Rảnh từ'):t('Bận từ')}<input type="date" name={kind+'Start'} min={round.setup.start} max={round.setup.end} defaultValue={row.start} required/></label>
      <label>{t('Đến ngày')}<input type="date" name={kind+'End'} min={round.setup.start} max={round.setup.end} defaultValue={row.end} required/></label>
      <button className="tm-text-button" type="button" onClick={()=>setRows(rows.filter(item=>item.key!==row.key))}>{t('Bỏ')}</button>
    </div>)}
    {rows.length<12 && <button className="tm-text-button" type="button" onClick={()=>setRows([...rows,{key:serial.current++,start:'',end:''}])}>+ {label}</button>}
  </div>;
}

function AnswerForm({round:r,send}:{round:Round;send:Send}){
  const t=useTranslate();
  const [budget,setBudget]=useState(!!r.mine?.budget);
  const s=r.setup;
  return <form className="tm-form" onSubmit={event=>{
    event.preventDefault();
    const f=new FormData(event.currentTarget);
    const ranges=(kind:string):Answer['free']=>f.getAll(kind+'Start').map((day,i)=>({start:String(day),end:String(f.getAll(kind+'End')[i])}));
    const responses=f.getAll('affordability');
    send({action:'answer',round:r.id,expected:r.expected,answer:{
      choices:f.getAll('choice').map(Number),free:ranges('free'),busy:ranges('busy'),possible:ranges('possible'),
      ...(responses.some(value=>value!=='skip') && {affordability:responses}),maxDays:Number(f.get('maxDays')),
      weekend:f.has('weekend'),budget:budget?{low:Number(f.get('low')),high:Number(f.get('high'))}:null,
    }});
  }}>
    <strong>{s.multiple?t('Chọn nhiều'):t('Chọn một')}</strong>
    {s.options.map((name,i)=><label className="tm-round-check" key={i}>
      <input type={s.multiple?'checkbox':'radio'} name="choice" value={i} defaultChecked={r.mine?.choices.includes(i)}/>
      <span>{name}<OptionEstimate comparison={s.comparison} option={name}/></span>
    </label>)}
    <strong>{displayDay(s.start)} – {displayDay(s.end)}</strong>
    <small>{t('Chỉ chọn những ngày bạn muốn đề xuất. Nhóm nhỏ có thể đoán ngày bạn rảnh từ số người tham gia.')}</small>
    <small>{t('Ngày bận luôn được trừ ra. Khoảng có thể đi chưa tính vào số người rảnh.')}</small>
    <Ranges kind="free" round={r}/><Ranges kind="possible" round={r}/><Ranges kind="busy" round={r}/>
    <label>{t('Đi được tối đa bao nhiêu ngày?')}<input type="number" name="maxDays" min={1} max={14} required defaultValue={r.mine?.maxDays??s.days}/></label>
    <label className="tm-round-check"><input type="checkbox" name="weekend" defaultChecked={r.mine?.weekend}/>{t('Ưu tiên cuối tuần')}</label>
    <label className="tm-round-check"><input type="checkbox" checked={budget} onChange={event=>setBudget(event.target.checked)}/>{t('Ghi khoảng chi riêng bằng VND')}</label>
    {budget && <div className="tm-round-pair">
      <label>{t('Từ')}<input type="number" required min={0} max={1000000000} name="low" defaultValue={r.mine?.budget?.low}/></label>
      <label>{t('Đến')}<input type="number" required min={0} max={1000000000} name="high" defaultValue={r.mine?.budget?.high}/></label>
    </div>}
    {r.total>=6 && <details>
      <summary>{t('Mức chi phù hợp với bạn · tùy chọn')}</summary>
      <small>{t('Chọn theo ước tính của bạn. Khi đóng vòng, nhóm chỉ thấy xu hướng nếu mỗi phía có ít nhất ba người và danh sách đủ quyền còn nguyên. Khoảng chi riêng không dùng để tính.')}</small>
      {s.options.map((name,i)=><label key={i}>{name}
        <select name="affordability" defaultValue={r.mine?.affordability?.[i]??'skip'}>
          <option value="skip">{t('Không chia sẻ')}</option><option value="fits">{t('Vừa sức')}</option>
          <option value="high">{t('Quá cao')}</option>
        </select>
      </label>)}
    </details>}
    <small>{t('Nhóm thấy ai đã trả lời, tổng phiếu và số người rảnh. Chỉ bạn xem được khoảng chi và lịch đã nhập.')}</small>
    <button className="tm-button tm-primary">{t('Gửi phiếu')}</button>
  </form>;
}

function Preview({round:r,data,send}:{round:Round;data:TripResult;send:Send}){
  const t=useTranslate();
  const [start,setStart]=useState(r.dates.find(d=>d.available>0)?.start??r.dates[0].start);
  const [choice,choose]=useState('');
  const [reason,setReason]=useState('');
  const date=r.dates.find(d=>d.start===start)!;
  const most=Math.max(...r.counts);
  const winners=r.counts.flatMap((n,i)=>n===most?[i]:[]);
  const explain=winners.length>1 || date.available<r.total;
  const changed=calendarChange(data.activities,data.trip.startDate,date.start,date.end).filter(row=>row.changed || row.outside);
  const blocked=changed.some(row=>row.before.timeLocked || row.outside);
  const selected=winners.length===1?String(winners[0]):choice;
  const incomplete=!date.available || selected==='' || !winners.includes(Number(selected)) || (explain && !reason.trim());
  return <form className="tm-form" onSubmit={event=>{
    event.preventDefault();
    const f=new FormData(event.currentTarget);
    if(blocked||incomplete)return;
    send({action:'finalize',baseRevision:data.trip.revision,start,choice:Number(f.get('choice')),reason:f.get('reason')});
  }}>
    <div className="tm-vote-summary"><b><Users size={18} aria-hidden="true"/>{date.available}/{r.total}</b>
      <span>{displayDay(date.start)} – {displayDay(date.end)}</span>
      <small>{t('Thay đổi lịch chung')} · {changed.length}</small>
    </div>
    {winners.length>1 && <strong className="tm-round-tie"><Vote size={19} aria-hidden="true"/>{t('Hòa phiếu. Chọn một phương án và giải thích hoặc mở vòng mới.')}</strong>}
    <label>{r.setup.kind==='destination'?t('Cập nhật điểm đến'):t('Thêm hoạt động vào Ý tưởng')}
      <select name="choice" required value={selected} onChange={event=>choose(event.currentTarget.value)}>
        <option value="" disabled>{t('Chọn một')}</option>
        {winners.map(i=><option key={i} value={i}>{r.setup.options[i]} · {most}</option>)}
      </select>
    </label>
    <label>{t('Ngày cả nhóm đi')}<select value={start} onChange={event=>setStart(event.target.value)}>
      {r.dates.filter(d=>d.available>0).map(d=><option key={d.start} value={d.start}>{displayDay(d.start)} – {displayDay(d.end)} · {d.available}/{r.total}</option>)}
    </select></label>
    {date.available<r.total && <p>{t('Chưa đủ cả nhóm. Danh sách thành viên vẫn giữ nguyên.')}</p>}
    {changed.map(row=><p key={row.before.id}>{row.before.title} · {row.before.date?displayDay(row.before.date):t('Ngày')+' '+row.before.dayIndex} → {row.after.date && displayDay(row.after.date)}</p>)}
    {data.role!=='VIEWER' && data.teamIdeas && !!changed.length && <TaskChanges tripId={data.trip.id} changes={changed}/>}
    {data.role!=='VIEWER' && data.preparation && data.trip.startDate!==date.start &&
      <PreparationChanges tripId={data.trip.id} start={data.trip.startDate} next={date.start}/>}
    {blocked && <p role="alert">{t('Có hoạt động bị khóa hoặc vượt số ngày. Hãy xem lại lịch trước khi chốt.')}</p>}
    <label>{t('Lý do gửi nhóm')}{explain?' *':''}<textarea name="reason" maxLength={300} required={explain} value={reason} onChange={event=>setReason(event.currentTarget.value)}/></label>
    <button className="tm-button tm-primary" disabled={blocked||incomplete}>{t('Chốt và cập nhật lịch chung')}</button>
  </form>;
}
