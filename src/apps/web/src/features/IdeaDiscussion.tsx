import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useLocation,useSearchParams} from 'react-router-dom';
import {Check,ChevronLeft,ListChecks} from 'lucide-react';
import './tripOperations.css';
import type {z} from 'zod';
import {tripStop} from '@tripmate/api-contract';
import {relatedIdeas} from '@tripmate/api-contract/journey';
import {useAddressField} from './useAddressField';
import {BookingDay} from './BookingDay';
import type {ideaEntry,suggestion,taskBoard,teamTask} from '@tripmate/api-contract/journey';
import {api,operationKey,TripMateError,useMutation,usePaged,useResource} from '@/lib/api';
import {useSession} from '@/lib/session';
import {useTranslate,useLanguage} from '@/lib/language';
import {Message,Modal,More} from '@/components/tripmate/Controls';
import {mapPin,parseIdeaLink,type MapPinDraft} from './ideaLink';
import type {ideaSource} from '@tripmate/api-contract/journey';
import {useDisconnected,usePageVisibility} from '@/lib/pageVisibility';
import {watchDecisions} from '@/lib/chatSignal';
import {ProposalPhoto} from './ProposalPhoto';
import {localDate} from './journey';
import {useTrip} from './Trips';
import {companionEnabled} from '@/lib/companion';

type Idea=z.infer<typeof suggestion>;
type Task=z.infer<typeof teamTask>;
type Detail=Pick<Idea,'id'|'title'> & {fromNotice?:boolean; standalone?:boolean; fresh?:boolean};
type Input={path:string;body:Record<string,unknown>};

function useSave(refresh:()=>void){
  const generation=useSession(state=>state.generation);
  const pending=useRef(new Map<string,string>());
  return useMutation(async({path,body}:Input)=>{
    const key=JSON.stringify([path,body]);
    const operationId=pending.current.get(key)??operationKey();
    pending.current.set(key,operationId);
    const result=await api<{ok:true}>(path,{generation,method:'POST',body:{...body,operationId}});
    pending.current.delete(key);
    if(generation===useSession.getState().generation)refresh();
    return result;
  });
}

export function TeamIdeas(){
  const {data}=useTrip();
  const [params,setParams]=useSearchParams();
  const [active,setActive]=useState<'ideas'|'tasks'|null>(params.has('tasks')?'tasks':null);
  const t=useTranslate();
  return <>
    <button aria-label={t('Ý tưởng và việc nhóm')} className="tm-text-button" type="button" onClick={()=>setActive('ideas')}><ListChecks size={17}/><span className="tm-tool-name">{t('Ý tưởng và việc nhóm')}</span><span className="tm-tool-compact" aria-hidden="true">{t('Việc nhóm')}</span></button>
    {active && createPortal(<Board key={data.trip.id} tab={active} switchTab={setActive} close={()=>{
      setActive(null);
      if(params.has('tasks')){const next=new URLSearchParams(params);next.delete('tasks');setParams(next,{replace:true});}
    }}/>,document.body)}
  </>;
}

function Board({tab,switchTab,close}:{tab:'ideas'|'tasks';switchTab:(tab:'ideas'|'tasks')=>void;close:()=>void}){
  const t=useTranslate();
  const {data,refresh,recheck}=useTrip();
  const {trip,role}=data;
  const today=localDate(trip.timezone);
  const base='/v1/trips/'+trip.id;
  const [hidden,setHidden]=useState(document.hidden);
  usePageVisibility(setHidden);
  const {state,search}=useLocation();
  const [selected,select]=useState<Detail|undefined>(()=>{
    const id=state?.taskId;
    if(tab==='tasks' && state?.fromNotices && new URLSearchParams(search).has('tasks')
      && typeof id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(id))return {id,title:t('Việc nhóm'),fromNotice:true,standalone:companionEnabled && id.startsWith('task-')};
  });
  const ideas=usePaged<Idea>(!hidden&&tab==='ideas'?base+'/suggestions':null,'loaded-pages');
  const tasks=usePaged<Task>(!hidden&&tab==='tasks'&&!selected?.fromNotice?base+'/team-tasks':null,'loaded-pages');
  const uid=useSession(state=>state.user?.uid);
  const [pulse,notify]=useState(0);
  const canEdit=role==='OWNER'||role==='EDITOR';
  const updateIdeas=ideas.refresh,updateTasks=tasks.refresh;
  useEffect(()=>{
    if(hidden || !uid)return;
    let disposed=false;
    let timer:number|undefined;
    let stop:(()=>void)|undefined;
    const update=()=>{
      if(disposed)return;
      window.clearTimeout(timer);
      timer=window.setTimeout(()=>{if(tab==='ideas')updateIdeas();else updateTasks();notify(n=>n+1);},200);
    };
    void watchDecisions(trip.id,role,uid,update,update).then(cancel=>{
      if(disposed)cancel();else stop=cancel;
    },update);
    return ()=>{disposed=true;stop?.();clearTimeout(timer);};
  },[hidden,role,uid,trip.id,tab,updateIdeas,updateTasks]);
  const selectedIdea=tab==='ideas'?ideas.items.find(item=>item.id===selected?.id):undefined;
  const active=tab==='ideas'?ideas:tasks;
  const refreshAll=()=>{active.refresh();refresh();};
  const save=useSave(refreshAll);
  const direct=companionEnabled && tab==='tasks' && canEdit && trip.state==='OPEN';
  const taskTitle=hidden || (selected?.standalone && !selected.fresh)?t('Việc nhóm'):selected?.title??'';
  return <Modal sheet={!!selected && tab==='tasks'} title={selected?taskTitle:t('Ý tưởng và việc nhóm')} busy={save.pending} close={close} className="tm-team-dialog">
    {hidden?null:<div className="tm-stack tm-team">
      {selected?<button className="tm-text-button tm-assignment-back" onClick={()=>select(undefined)}><ChevronLeft size={19} aria-hidden/>{t('Quay lại')}</button>:
        <div className="tm-segments" role="group" aria-label={t('Nội dung nhóm')}>
          <button aria-pressed={tab==='ideas'} onClick={()=>switchTab('ideas')}>{t('Ý tưởng')}</button>
          <button aria-pressed={tab==='tasks'} onClick={()=>switchTab('tasks')}>{t('Việc nhóm')}</button>
        </div>}
      <Message error={active.error??active.more.error??save.error} loading={active.loading} retry={()=>{recheck();active.refresh();}}/>
      {!active.error && selected && <>
        {selectedIdea && <Discussion key={selected.id} idea={selectedIdea} base={base} canEdit={canEdit} open={trip.state==='OPEN'} revision={trip.revision} pulse={pulse} changed={refreshAll}/>}
        {(tab==='tasks' || selectedIdea?.stop) && <Assignment key={'task-'+selected.id} idea={selected} base={base} canEdit={canEdit} open={trip.state==='OPEN'} revision={trip.revision} pulse={pulse} cancel={()=>select(undefined)} changed={active.refresh}/>}
        {tab==='ideas' && !selectedIdea && !active.loading && <p>{t('Đề xuất đã thay đổi. Quay lại danh sách để xem bản mới.')}</p>}
      </>}
      {!selected && <>
        {tab==='ideas' && trip.state==='OPEN' && !ideas.error && <ManualIdea ideas={ideas.items} hasMore={!!ideas.cursor}
          base={base} revision={trip.revision} refresh={ideas.refresh} busy={ideas.loading||ideas.more.pending}/>}
        {direct && tasks.data && !tasks.error && <button type="button" className="tm-button tm-primary"
          onClick={()=>select({id:'task-'+operationKey(),title:t('Giao việc'),standalone:true,fresh:true})}>{t('Giao việc')}</button>}
        {tab==='ideas' ? ideas.items.map(item=><button className="tm-team-item" key={item.id} onClick={()=>select({id:item.id,title:item.title})}>
          {item.hasPhoto && item.status!=='skipped' && <ProposalPhoto tripId={trip.id} suggestionId={item.id}/>}
          <strong>{item.title}</strong>
          {item.coordinates && <small>{item.coordinates.join(', ')}</small>}
          <small>{item.status==='skipped'?t('Đã bỏ qua'):item.status==='pending'?t('Đang bàn'):item.stop?.date||item.stop?.dayIndex?t('Đã xếp lịch'):item.stop?t('Đã chọn'):t('Đã gỡ khỏi lịch trình')} · {t('Ủng hộ')} {item.votes}</small>
        </button>) : tasks.items.map(task=><button className="tm-team-item" key={task.id} onClick={()=>select({id:task.id,title:task.activity??task.title,standalone:task.suggestionId===null})}>
          <strong>{task.title}</strong>
          <small>{task.assignee??t('Cần phân công lại')} · {task.done?t('Đã xong'):task.due?(task.due<today?t('Quá hạn')+' · ':'')+dayLabel(task.due):t('Chưa có hạn')}</small>
          {task.canTake?<small>{t('Bạn có thể nhận bàn giao')}</small>:!task.done && task.dependency && !task.dependency.done && <small>{t('Chờ')} · {task.dependency.title}</small>}
        </button>)}
        {active.data && !active.items.length && <p>{tab==='ideas'?t('Hãy gửi đề xuất từ Lịch trình hoặc một địa điểm.'):companionEnabled?t('Chưa có việc nhóm.'):t('Mở một ý tưởng đã chọn để phân công.')}</p>}
        <More cursor={active.cursor} pending={active.more.pending} onMore={()=>void active.more.run(undefined)}/>
      </>}
    </div>}
  </Modal>;
}

function Discussion({base,idea,open,canEdit,revision,pulse,changed}:{
  base:string;idea:Idea;open:boolean;canEdit:boolean;revision:number;pulse:number;changed:()=>void;
}){
  const t=useTranslate();
  const language=useLanguage(state=>state.language);
  const {data:{trip}}=useTrip();
  const path=base+'/suggestions/'+idea.id+'/discussion';
  const entries=usePaged<z.infer<typeof ideaEntry>>(path,'loaded-pages');
  const update=entries.refresh;
  useEffect(()=>{if(pulse)update();},[pulse,update]);
  const save=useSave(()=>{entries.refresh();changed();});
  const [posting,setPosting]=useState(false);
  useEffect(()=>{
    const timer=window.setInterval(()=>{if(!document.hidden)update();},90_000);
    return ()=>window.clearInterval(timer);
  },[update]);
  const [confirm,setConfirm]=useState(false);
  const source={place:t('Địa điểm'),manual:t('Nhập tay'),post:t('Bài viết'),comment:t('Bình luận')};
  return <>
    <p className="tm-muted">{t('Ủng hộ')} · {idea.votes}{idea.stop?.date?' · '+dayLabel(idea.stop.date):''}</p>
    {open && idea.status!=='skipped' && <button className="tm-text-button" type="button" aria-expanded={posting} onClick={()=>setPosting(!posting)}>{posting?t('Đóng ghi chú'):t('Thêm ghi chú nhóm')}</button>}
    {open && posting && idea.status!=='skipped' && <form className="tm-form" onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const fields=new FormData(form);
      const note={text:String(fields.get('text')).trim(),priority:fields.has('priority'),
        ...(fields.get('estimate') && {estimate:Number(fields.get('estimate'))})};
      if(await save.run({path,body:{action:'comment',note}})){form.reset();setPosting(false);}
    }}>
      <label>{t('Ghi chú cho nhóm')}<textarea name="text" maxLength={600} required/></label>
      <label>{t('Ước tính bằng VND, tùy chọn')}<input type="number" name="estimate" min={1} max={1000000000}/></label>
      <label className="tm-check-row"><input type="checkbox" name="priority"/>{t('Rất muốn đi')}</label>
      <button className="tm-button tm-primary" disabled={save.pending}>{t('Gửi ghi chú')}</button>
    </form>}
    <Message error={save.error??entries.error??entries.more.error} loading={entries.loading} retry={update}/>
    {entries.items.map(item=><article key={item.id} className="tm-money-event">
      <strong>{item.author}{item.source?' · '+source[item.source]:''}</strong>
      {item.hasPhoto && <ProposalPhoto tripId={trip.id} suggestionId={idea.id} entry={item.id}/>}
      {item.proposedTitle && <span>{item.proposedTitle}{item.proposedPoint?' · '+item.proposedPoint.join(', '):''}</span>}
      {item.note.text && <p>{item.note.text}</p>}
      <small>{item.note.priority?t('Rất muốn đi')+' · ':''}{item.note.estimate?item.note.estimate.toLocaleString(language)+' ₫ · ':''}
        {new Date(item.createdAt).toLocaleDateString(language)}</small>
    </article>)}
    <More cursor={entries.cursor} pending={entries.more.pending} onMore={()=>void entries.more.run(undefined)}/>
    {canEdit && open && idea.status==='pending' && (confirm?<div className="tm-actions">
      <button className="tm-button" disabled={save.pending} onClick={()=>void save.run({path,body:{action:'skip',baseRevision:revision}})}>{t('Xác nhận bỏ qua')}</button>
      <button className="tm-text-button" onClick={()=>setConfirm(false)}>{t('Quay lại')}</button>
    </div>:<button className="tm-text-button" onClick={()=>setConfirm(true)}>{t('Bỏ qua đề xuất')}</button>)}
  </>;
}

function Assignment({base,idea,open,canEdit,revision,pulse,changed,cancel}:{
  cancel:()=>void;
  base:string;idea:Detail;open:boolean;canEdit:boolean;revision:number;pulse:number;changed:()=>void;
}){
  const t=useTranslate();
  const path=base+'/team-tasks';
  const field=idea.standalone?'taskId':'suggestionId';
  const query=useResource<z.infer<typeof taskBoard>>(path+'?'+field+'='+idea.id,undefined,true);
  const update=query.refresh;
  useEffect(()=>{if(pulse)update();},[pulse,update]);
  const task=query.data?.items[0];
  const plan=useTrip().data;
  const today=localDate(plan.trip.timezone);
  const stop=plan.activities.find(item=>item.id===task?.stopId);
  const waiting=task?.dependency && !task.dependency.done;
  const [editing,setEditing]=useState<{version:string;revision:number}|undefined>(()=>idea.fresh?{version:'initial',revision}:undefined);
  const [conflictingRoles,setConflictingRoles]=useState(false);
  const choices=usePaged<Task>(editing && !idea.standalone?path:null);
  const save=useSave(()=>{setEditing(undefined);update();changed();});
  return <section className="tm-stack tm-team-assignment">
    {idea.fromNotice && task?.activity ? <h3>{task.activity}</h3> : !idea.standalone && !idea.fromNotice && <h3>{t('Việc nhóm')}</h3>}
    {query.data && !task && idea.fromNotice && <p>{t('Nội dung này hiện không khả dụng.')}</p>}
    <Message error={query.error??save.error} loading={query.loading} retry={update}/>
    {task && <>
      {(idea.standalone || idea.title!==task.title) && task.activity!==task.title && <strong>{task.title}</strong>}
      <div className="tm-task-slip">
        <div><b>{task.assignee??t('Cần phân công lại')}</b><span>{task.due?dayLabel(task.due):t('Chưa có hạn')}</span></div>
        <small data-done={task.done} data-overdue={!task.done && task.due && task.due<today || undefined}>{t(task.done?'Đã xong':task.due && task.due<today?'Quá hạn':'Chưa xong')}</small>
      </div>
      {plan.role!=='VIEWER' && plan.preparation && stop && <BookingDay tripId={plan.trip.id} rows={[stop]}/>}
      {task.dependency && <p>{t(waiting?'Chờ hoàn tất':'Đã hoàn tất trước')} · {task.dependency.title}</p>}
      {!task.done && task.backup && <p>{t(task.offered?'Chờ nhận bàn giao':'Người nhận thay')} · {task.backup}</p>}
      {open && !task.done && task.mine && (task.backup || task.offered) && <button type="button" className="tm-text-button" disabled={save.pending}
        onClick={()=>void save.run({path,body:{action:task.offered?'withdraw':'offer',[field]:idea.id,expected:task.version}})}>
        {task.offered?t('Rút đề nghị bàn giao'):t('Đề nghị bàn giao')}</button>}
      {open && task.canTake && <button className="tm-button tm-primary" type="button" disabled={save.pending}
        onClick={()=>void save.run({path,body:{action:'take',[field]:idea.id,expected:task.version}})}>{t('Nhận bàn giao')}</button>}
      {open && (task.mine||canEdit) && <button className={task.canTake?'tm-text-button':'tm-button'} disabled={save.pending || (!!waiting && !task.done)}
        onClick={()=>void save.run({path,body:{action:'done',[field]:idea.id,expected:task.version,done:!task.done}})}>
        {!task.done && <Check size={18} aria-hidden/>}{task.done?t('Mở lại việc'):t('Đánh dấu đã xong')}</button>}
    </>}
    {open && canEdit && query.data && (!idea.fromNotice || task) && (editing?<form className="tm-form" onChange={event=>{
      const form=event.currentTarget;
      const primary=form.querySelector<HTMLSelectElement>('select[name=member]')?.value;
      setConflictingRoles(!!primary && primary===form.querySelector<HTMLSelectElement>('select[name=backup]')?.value);
    }} onSubmit={event=>{
      event.preventDefault();
      const fields=new FormData(event.currentTarget);
      if(fields.get('member') && fields.get('member')===fields.get('backup')){setConflictingRoles(true);return;}
      void save.run({path,body:{action:'assign',[field]:idea.id,expected:editing.version,baseRevision:editing.revision,
        ...(fields.get('backup')&&{backup:fields.get('backup')}),...(fields.get('dependsOn')&&{dependsOn:fields.get('dependsOn')}),
        member:fields.get('member'),title:fields.get('task'),daysBefore:Number(fields.get('daysBefore'))}});
    }}>
      <label>{t('Việc cần làm')}<input name="task" defaultValue={task?.title} required maxLength={160}/></label>
      <label>{t('Người phụ trách')}<select name="member" defaultValue={task?.leadId??""} required>
        <option value="" disabled>{t('Chọn một')}</option>
        {query.data.members.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <label>{t('Người nhận thay')}<select name="backup" defaultValue={task?.backupId??''} aria-invalid={conflictingRoles} aria-describedby="tm-backup-hint">
        <option value="">{t('Chưa chọn')}</option>
        {query.data.members.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}
      </select></label>
      <small id="tm-backup-hint" role={conflictingRoles?'alert':undefined}>{t('Chọn người khác với người phụ trách. Họ cần xác nhận để nhận việc.')}</small>
      {!idea.standalone && <><label>{t('Việc cần xong trước')}<select name="dependsOn" defaultValue={task?.dependency?.id??''}>
        <option value="">{t('Không phụ thuộc')}</option>
        {task?.dependency && <option value={task.dependency.id}>{task.dependency.title}</option>}
        {choices.items.filter(item=>item.suggestionId!==null && item.id!==idea.id && item.id!==task?.dependency?.id && item.dependency?.id!==idea.id).map(item=>
          <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <Message error={choices.error??choices.more.error} loading={choices.loading} retry={choices.refresh}/>
      {choices.cursor && <button type="button" className="tm-text-button" disabled={choices.more.pending} onClick={()=>void choices.more.run(undefined)}>{t('Tải thêm việc')}</button>}</>}
      <label>{t(idea.standalone?'Hạn trước ngày khởi hành bao nhiêu ngày?':'Hạn trước hoạt động bao nhiêu ngày?')}<input type="number" name="daysBefore" min={0} max={90} required defaultValue={task?.daysBefore??1}/></label>
      <small>{t(idea.standalone ? 'Hạn tính theo ngày khởi hành. Cả nhóm sẽ thấy việc này. TripMate không đặt dịch vụ.'
        : 'Hạn đi theo ngày của hoạt động. Cả nhóm sẽ thấy nội dung này. Không ghi mã vé hay thông tin riêng.')}</small>
      <button className="tm-button tm-primary" disabled={save.pending||conflictingRoles}>{t('Lưu phân công')}</button>
      <button className="tm-text-button" type="button" disabled={save.pending} onClick={()=>idea.fresh&&!task?cancel():setEditing(undefined)}>{t('Hủy')}</button>
    </form>:<button className="tm-text-button" onClick={()=>{setConflictingRoles(false);setEditing({version:task?.version??'initial',revision});}}>{task?t('Phân công lại'):t('Phân công')}</button>)}
    {save.error instanceof TripMateError && save.error.status===409 && <small>{t('Kiểm tra lại lịch và phân công. Nếu việc khác đã hoàn tất dựa vào việc này, hãy mở lại việc đó trước.')}</small>}
  </section>;
}

function dayLabel(day:string) {
  return new Date(day+'T00:00:00Z').toLocaleDateString(useLanguage.getState().language,
    {timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
}

export function TaskChanges({tripId,changes}:{tripId:string;changes:{before:{id:string};after:{date:string|null}}[]}){
  const t=useTranslate();
  const tasks=usePaged<Task>('/v1/trips/'+tripId+'/team-tasks');
  const dates=new Map(changes.map(row=>[row.before.id,row.after.date]));
  const affected=tasks.items.filter(task=>!task.done && task.stopId!==null && dates.has(task.stopId));
  return <>
    <Message error={tasks.error??tasks.more.error} loading={tasks.loading} retry={tasks.refresh}/>
    {affected.map(task=>{
      const day=dates.get(task.stopId!);
      const next=day?new Date(Date.parse(day)-task.daysBefore*86400000).toISOString().slice(0,10):null;
      return <div className="tm-task-change" key={task.id}>
        <strong>{t('Hạn việc nhóm')} · {task.title}</strong>
        <span>{task.due?dayLabel(task.due):t('Chưa có hạn')} → {next?dayLabel(next):t('Chưa có hạn')}</span>
      </div>;
    })}
    {tasks.cursor && <small>{t('Còn việc nhóm cần tải để kiểm tra hạn.')}</small>}
    <More cursor={tasks.cursor} pending={tasks.more.pending} onMore={()=>void tasks.more.run(undefined)}/>
  </>;
}

function ManualIdea({ideas,hasMore,base,revision,refresh,busy}:{
  ideas:Idea[];hasMore:boolean;base:string;revision:number;refresh:()=>void;busy:boolean;
}){
  const t=useTranslate();
  const [active,setActive]=useState(false);
  const [link,setLink]=useState(false);
  const {data:{trip}}=useTrip();
  const [pin,setPin]=useState<MapPinDraft>();
  const [reviewed,review]=useState(false);
  function importPin(value?:MapPinDraft){
    setLink(false);setActive(true);setPin(value);review(false);
    setRaw(value?.name??'');setLat(String(value?.coordinates?.[0]??''));setLon(String(value?.coordinates?.[1]??''));choose('');
  }
  const [raw,setRaw]=useState('');
  const [lat,setLat]=useState('');
  const [lon,setLon]=useState('');
  const [text,setText]=useState('');
  const [decision,choose]=useState('');
  const [done,setDone]=useState('');
  const save=useSave(refresh);
  const address=useAddressField(raw,value=>{setRaw(value);choose('');review(false);});
  const decimal=(str:string)=>/^-?\d{1,3}([.,]\d{1,8})?$/.test(str.trim())?Number(str.replace(',','.')):NaN;
  const input=lat.trim()||lon.trim()?[decimal(lat),decimal(lon)]:undefined;
  const point=tripStop.shape.coordinates.safeParse(input);
  const draft={title:address.label,coordinates:point.data};
  const options=ideas.flatMap(idea=>{
    if(!address.label||!point.success||idea.status!=='pending'||idea.placeId)return [];
    const match=relatedIdeas(draft,idea);
    return match?[{idea,match}]:[];
  });
  const resolved=options.find(item=>item.idea.id===decision);
  const conflict=save.error instanceof TripMateError && save.error.status===409;
  const clear=()=>{setPin(undefined);review(false);setRaw('');setLat('');setLon('');setText('');choose('');};
  const lostChoice=decision && decision!=='separate' && !resolved;
  const ready=(!pin || reviewed) && !lostChoice && address.label && point.success && !busy && !save.pending && (!options.length || !!resolved || decision==='separate');
  return <>
    {!link && <div className="tm-actions">
      <button className="tm-text-button" type="button" aria-expanded={active} disabled={save.pending}
        onClick={()=>{setActive(!active);setDone('');}}>{active?t('Thu gọn'):t('Đề xuất nơi tự nhập')}</button>
      {!active && !raw && !text && !lat && !lon && <button type="button" className="tm-text-button" aria-expanded={false} onClick={()=>{setLink(true);setDone('');}}>
        {t('Dán liên kết')}
      </button>}
    </div>}
    {link && <LinkedIdea manual={importPin} close={()=>setLink(false)} base={base} revision={revision} saved={()=>{refresh();setLink(false);setDone(t('Đã gửi đề xuất cho nhóm.'));}}/>}
    {done && <small role="status">{done}</small>}
    {active && <form className="tm-form tm-manual-idea" onSubmit={async event=>{
      event.preventDefault();
      if(!ready)return;
      const body={action:'suggest',location:address.label,baseRevision:revision,note:{text:text.trim()},
        ...(point.data&&{coordinates:point.data}),...(resolved?{join:resolved.idea.id}:options.length?{separate:true}:{})};
      if(await save.run({path:base+'/apply',body})){
        setDone(resolved?t('Đã thêm vào thảo luận. Phiếu giữ nguyên.'):t('Đã gửi đề xuất cho nhóm.'));
        clear();setActive(false);
      }
    }}>
      {pin && <div className="tm-pin-preview">
        <strong>{pin.source} · {t('Chưa xác minh')}</strong>
        <small>{pin.coordinates?t('Tọa độ lấy từ liên kết. Chưa biết tên và tỉnh thành.'):t('Chỉ có từ khóa tìm kiếm. Chưa có tọa độ xác nhận.')}</small>
        <small>{t('Điểm đến của chuyến')} · {trip.destination}</small>
        <button type="button" className="tm-text-button" disabled={save.pending} onClick={()=>{clear();setActive(false);setLink(true);}}>{t('Dùng liên kết khác')}</button>
      </div>}
      <label>{t('Tên và địa chỉ')}<input name="location" {...address.input} required/></label>
      {address.notice}
      <small>{t('Tọa độ tùy chọn. Chỉ nhập vị trí bạn muốn chia sẻ với cả nhóm.')}</small>
      <div className="tm-round-pair">
        <label>{t('Vĩ độ')}<input name="lat" value={lat} onChange={e=>{setLat(e.target.value);choose('');review(false);}}/></label>
        <label>{t('Kinh độ')}<input name="lon" value={lon} onChange={e=>{setLon(e.target.value);choose('');review(false);}}/></label>
      </div>
      {!point.success && <small role="alert">{t('Nhập đủ hai tọa độ hợp lệ hoặc bỏ trống cả hai.')}</small>}
      <label>{t('Ghi chú cho nhóm')}<textarea name="note" maxLength={600} value={text} onChange={e=>setText(e.target.value)}/></label>
      {hasMore && <small>{t('Chỉ so với các đề xuất đã tải. Có thể tải thêm ở cuối danh sách.')}</small>}
      {!!options.length && <fieldset className="tm-stack">
        <legend>{t('Có phải cùng một nơi?')}</legend>
        <strong><bdi>{address.label}</bdi></strong>
        <small>{t('Gộp sẽ thêm tên, tọa độ và ghi chú vào thảo luận. Giữ ghim và phiếu hiện tại.')}</small>
        {options.map(({idea,match})=><label key={idea.id} className="tm-check-row">
          <input type="radio" name="relation" value={idea.id} checked={decision===idea.id} onChange={()=>choose(idea.id)}/>
          <span>{idea.title}<br/><small>{match.sameName?t('Tên giống nhau'):t('Gần nhau')}{match.meters!==undefined?' · ≈ '+match.meters+' m':''}</small></span>
        </label>)}
        <label className="tm-check-row"><input type="radio" name="relation" value="separate" checked={decision==='separate'} onChange={()=>choose('separate')}/>{t('Giữ thành đề xuất riêng')}</label>
      </fieldset>}
      {pin && <label className="tm-check-row"><input type="checkbox" name="reviewed" checked={reviewed}
        disabled={save.pending || !point.success || !address.label} onChange={e=>review(e.target.checked)}/>
        <span>{t('Tôi đã kiểm tra tên, khu vực và đồng ý chia sẻ dữ liệu trên với nhóm.')}</span>
      </label>}
      {lostChoice && <button type="button" className="tm-text-button" onClick={()=>choose('')}>{t('Đề xuất đã đổi. So sánh lại')}</button>}
      {conflict?<p role="alert">{t('Danh sách vừa thay đổi. Hãy tải lại để so sánh, ghi chú vẫn được giữ.')}
        <button type="button" className="tm-text-button" onClick={refresh}>{t('Làm mới')}</button></p>:<Message error={save.error}/>}
      <button className="tm-button tm-primary" disabled={!ready}>{resolved?t('Gộp vào đề xuất đã chọn'):t('Gửi đề xuất')}</button>
    </form>}
  </>;
}

function LinkedIdea({base,revision,saved,close,manual}:{manual:(value?:MapPinDraft)=>void;base:string;revision:number;saved:()=>void;close:()=>void}){
  const {data:{trip}}=useTrip();
  const t=useTranslate();
  const [raw,setRaw]=useState('');
  const [target,setTarget]=useState<ReturnType<typeof parseIdeaLink>>(null);
  const [invalid,setInvalid]=useState(false);
  const [choice,select]=useState('');
  const [note,setNote]=useState('');
  const disconnected=useDisconnected();
  const path=target?base+'/idea-source?kind='+target.kind+'&id='+target.id:null;
  const query=useResource<z.infer<typeof ideaSource>>(disconnected?null:path,undefined,false,0,()=>path!);
  const save=useSave(saved);
  const denied=save.error instanceof TripMateError && [403,404].includes(save.error.status);
  const preview=denied?undefined:query.data;
  const selected=preview?.places.length===1?preview.places[0]:preview?.places.find(place=>place.id===choice);
  if(denied)return <>
    <p role="alert">{t('Không còn quyền dùng nguồn này. Đóng và chọn liên kết khác.')}</p>
    <button type="button" className="tm-text-button" onClick={close}>{t('Đóng liên kết')}</button>
  </>;
  return <form className="tm-form tm-link-idea" onSubmit={event=>{
    event.preventDefault();
    if(save.pending || disconnected)return;
    if(!target){
      const parsed=parseIdeaLink(raw,location.origin);
      const pin=!parsed && mapPin(raw);
      if(pin){manual(pin);return;}
      setInvalid(!parsed);setTarget(parsed);select('');
      if(parsed)setRaw('');
      return;
    }
    if(!selected)return;
    void save.run({path:base+'/apply',body:{action:'suggest',baseRevision:revision,placeId:selected.id,
      ...(target.kind==='post'&&{placeOrigin:{postId:target.id}}),note:{text:note.trim()}}});
  }}>
    <div className="tm-actions tm-link-options">
      <button type="button" className="tm-text-button" disabled={save.pending} onClick={close}>← {t('Quay lại')}</button>
      {target && <button type="button" disabled={save.pending} className="tm-text-button" onClick={()=>{setTarget(null);select('');setNote('');}}>{t('Dùng liên kết khác')}</button>}
    </div>
    {!target && <label>{t('Liên kết TripMate hoặc bản đồ')}
      <input type="text" inputMode="url" name="link" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={2048}
        value={raw} required onChange={e=>{setRaw(e.target.value);setInvalid(false);}}/>
    </label>}
    {!target && <small>{t('Nhận bài, địa điểm TripMate, tìm kiếm Google Maps hoặc ghim OpenStreetMap. Không mở liên kết rút gọn.')}</small>}
    {invalid && <p role="alert">{t('Không đọc được liên kết này. Hãy dán đường dẫn đầy đủ hoặc nhập tay.')}</p>}
    {(invalid || query.error || (preview && !preview.places.length)) && <button type="button" className="tm-text-button" onClick={()=>manual()}>{t('Nhập tay')}</button>}
    {disconnected&&<p role="status">{t('Mất kết nối')}</p>}
    <Message error={query.error} loading={query.loading} retry={query.refresh}/>
    {preview && <>
      {preview.author && <small>{t('Bài viết')} · {preview.author}</small>}
      {!preview.places.length?<p>{t('Bài này chưa gắn địa điểm trong danh mục. Bạn có thể đề xuất nơi tự nhập.')}</p>:
        <fieldset className="tm-stack" disabled={save.pending}>
          <legend>{t('Chọn nơi để đề xuất')}</legend>
          {preview.places.map(place=><label key={place.id} className="tm-check-row">
            <input type="radio" name="place" value={place.id} checked={selected?.id===place.id} onChange={()=>select(place.id)}/>
            <span>{place.name}{place.destination!==place.name && ' · '+place.destination}</span>
          </label>)}
        </fieldset>}
      {selected && <>
        <div className="tm-pin-preview">
          <strong>{t('Danh mục TripMate')} · {selected.region}</strong>
          <small>{selected.coordinates?.join(', ')??t('Thiếu tọa độ')}</small>
          {selected.destination!==trip.destination && <small>{t('Địa điểm có thể khác khu vực chuyến đi')} · {trip.destination}</small>}
        </div>
        <label>{t('Ghi chú cho nhóm')}<textarea name="note" value={note} maxLength={600} disabled={save.pending} onChange={e=>setNote(e.target.value)}/></label>
        <small><strong>{trip.title}</strong> · {t('Chỉ gửi nơi và ghi chú cho nhóm. Gộp nếu đang bàn cùng nơi.')}</small>
      </>}
    </>}
    <Message error={save.error}/>
    {(!target || !!preview?.places.length) && <button type="submit" className="tm-button tm-primary"
      disabled={save.pending || disconnected || (target?!selected:!raw.trim())}>{target?t('Gửi đề xuất'):t('Xem địa điểm')}</button>}
  </form>;
}
