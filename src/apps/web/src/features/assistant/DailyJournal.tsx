import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {BookOpen,ChevronDown,Stamp} from 'lucide-react';
import type {memory} from '@tripmate/api-contract/journey';
import type {z} from 'zod';
import {blankPost,useWorkspace} from '@/state/workspace';
import {useLanguage} from '@/lib/language';
import {usePaged,useVisiblePages} from '@/lib/api';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {Message,More} from '@/components/tripmate/Controls';
import {occupiedDraft,todaySummary} from './dailySummary';

const Card=lazy(()=>import('./VisitCard'));
type Props={tripId:string;visited:ReadonlySet<string>;date:string;zone:string;places?:CatalogPlace[];busy:boolean};

export function DailyJournal(props:Props){
  const en=useLanguage(s=>s.language==='en');
  const [opened,expand]=useState<boolean>();
  return <details className="tm-smart-day tm-day-journal" onToggle={e=>expand(e.currentTarget.open)}>
    <summary><BookOpen size={17}/><span>{en?'Today’s journal':'Nhật ký hôm nay'}</span><ChevronDown size={16}/></summary>
    {opened!==undefined && <Journal {...props} opened={opened}/>}
  </details>;
}

function Journal({tripId,visited,date,zone,places,busy,opened}:Props & {opened:boolean}){
  const en=useLanguage(s=>s.language==='en');
  const actor=useWorkspace(s=>s.actor);
  const draft='trip:'+tripId;
  const previous=useWorkspace(s=>s.scopedPosts[draft]);
  const navigate=useNavigate();
  const entries=usePaged<z.infer<typeof memory>>('/v1/memories?tripId='+tripId,'checked');
  // Keep typed notes while a late check-in arrives. The minute tick and a
  // collapsed journal should not each cause another private-album request.
  const selectionKey=JSON.stringify([...visited].sort());
  const loaded=useRef(selectionKey);
  const refresh=entries.refresh;
  useEffect(()=>{
    if(opened && loaded.current!==selectionKey){
      loaded.current=selectionKey;
      refresh();
    }
  },[opened,selectionKey,refresh]);
  const {stops,body}=todaySummary(entries.items,visited,tripId,date,zone,en);
  const lookup=useVisiblePages(entries,opened && stops.length<visited.size);
  const [input,change]=useState<string>();
  const [selection,select]=useState('');
  const [card,open]=useState('');
  const targets=stops.flatMap(item=>{
    const place=places?.find(p=>p.id===item.placeId);
    return place?[{item,place}]:[];
  });
  const target=targets.find(({item})=>item.id===selection)??targets[0];
  const text=input??body;
  const disabled=busy||entries.loading||entries.refreshing||!!lookup.failure;
  function compose(){
    const state=useWorkspace.getState();
    if(disabled || !text.trim() || !actor || actor!==state.actor || state.restoringPosts || occupiedDraft(state.scopedPosts[draft]))return;
    state.update('scopedPosts',{...state.scopedPosts,[draft]:{...blankPost(),body:text,visibility:'private',distribute:false}});
    navigate('/community?create=post',{state:{captureTrip:tripId}});
  }
  if(entries.loading || lookup.searching || lookup.failure)
    return <Message loading={entries.loading || lookup.searching} error={lookup.failure} retry={lookup.retry}/>;
  return <div className="tm-smart-body">
    <More cursor={entries.cursor} pending={entries.more.pending} onMore={()=>void entries.more.run(undefined)}/>
    {!body?<p>{en?'No confirmed visits for this local date in the loaded memories.':
        'Chưa thấy lần check-in nào trong hôm nay ở phần kỷ niệm đã tải.'}</p>:<>
      <small>{stops.length} {en?'check-ins loaded for this day':'điểm đã check-in hôm nay trong phần đã tải'} · {zone}</small>
      {occupiedDraft(previous)?<>
        <p>{en?'You already have a draft for this trip. It is unchanged.':'Bạn đã có bản nháp cho chuyến này. Bản nháp được giữ nguyên.'}</p>
        <Link to="/community?create=post" state={{captureTrip:tripId}}>{en?'Continue draft':'Viết tiếp bản nháp'}</Link>
      </>:<>
        <label>{en?'Add a memory':'Ghi lại kỷ niệm'}
          <textarea rows={4} value={text} maxLength={4000} onChange={e=>change(e.target.value)} disabled={disabled}/>
        </label>
        <small>{en?'Private by default. Review and save in the editor.':'Mặc định riêng tư. Xem lại và lưu trong trình soạn bài.'}</small>
        <button type="button" disabled={disabled||!text.trim()} onClick={compose}>{en?'Edit journal draft':'Soạn bản nháp nhật ký'}</button>
      </>}
      {target && <>
        {targets.length>1 && <label>{en?'Choose a check-in':'Chọn nơi đã ghé'}
          <select value={target.item.id} onChange={e=>{open('');select(e.target.value)}} disabled={disabled}>
            {targets.map(({item,place})=><option key={item.id} value={item.id}>{place.name}</option>)}
          </select>
        </label>}
        <button type="button" disabled={disabled} onClick={()=>open(target.item.id)}>
          <Stamp size={16}/>{en?'Open postcard':'Mở bưu thiếp'} · {target.place.name}
        </button>
        {card===target.item.id && <Suspense fallback={<Message loading/>}>
          <Card key={card} place={target.place} date={date} id={target.item.id} close={()=>open('')}/>
        </Suspense>}
      </>}
    </>}
  </div>;
}
