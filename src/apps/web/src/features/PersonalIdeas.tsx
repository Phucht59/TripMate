import {useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import type {z} from 'zod';
import type {personalIdea} from '@tripmate/api-contract/social';
import {matchesSearch} from '@tripmate/api-contract/search';
import {Plus,Bookmark,Check,ChevronDown,LockKeyhole,CalendarPlus,Trash2,SquarePen,Search,MapPin} from 'lucide-react';
import {companionEnabled} from '@/lib/companion';
import {SaveButton} from '@/components/tripmate/SaveButton';
import {api,operationKey,usePaged,useMutation,TripMateError} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useWorkspace} from '@/state/workspace';
import {usePageHidden} from '@/lib/pageVisibility';
import {Message,More,Modal} from '@/components/tripmate/Controls';
import type {PlaceNote} from '@/components/tripmate/PlacePicker';
import {AddPlaceToTrip,type StopSource} from './AddPlaceToTrip';

type Idea=z.infer<typeof personalIdea>;
const endpoint='/v1/saved-ideas';
export function NoteActions({note,place,destination,quickClose}:{quickClose?:()=>void;note:PlaceNote;place:string;destination:string}){
  const t=useTranslate();
  const [manualStart]=useState(operationKey);
  const [choice,pick]=useState(note.options?'':'general');
  const [noteOpen,open]=useState(!!quickClose);
  const [trip,add]=useState<StopSource>();
  const [personalNote,write]=useState('');
  const [operationId,changeId]=useState(operationKey);
  const [done,confirm]=useState(false);
  const options=[...note.options??[],{id:'general',name:note.idea!}];
  const selection=options.filter(item=>choice==='both'?item.id!=='general':item.id===choice);
  const en=useLanguage(s=>s.language==='en');
  const chooseVenue=companionEnabled && !!quickClose && !!note.options?.length;
  // Only a verified catalog place can become a pin. Notes always stay private.
  const pin=chooseVenue && choice!=='both' && choice!=='general' && selection.length===1 ?
    note.venues?.find(venue=>venue.name===selection[0].name && venue.placeId):undefined;
  const sources=selection.map(item=>({place,note:note.id,choice:item.id}));
  const scope=useMemo(()=>({operationId}),[operationId]);
  const save=useMutation(async()=>{
    await api(endpoint,{method:'POST',body:{sources,personalNote,operationId}});
    confirm(true);
  },scope);
  if(!note.idea)return null;
  const picker=note.options && <fieldset className="tm-note-options">
      <legend>{t('Bạn muốn thử gì?')}</legend>
      {[...options,{id:'both',name:t('Cả hai quán')}].map(item=><label key={item.id}>
        <input type="radio" disabled={save.pending} name={'subject-'+note.id} value={item.id} checked={choice===item.id}
          onChange={()=>{pick(item.id);changeId(operationKey());confirm(false);if(!quickClose)write('')}}/>{item.name}
      </label>)}
    </fieldset>;
  return <>
    {!quickClose && picker}
    {!quickClose && <div className="tm-actions tm-note-actions">
      {selection.length===1 && <button type="button" className="tm-inline-action tm-add-suggestion"
        aria-label={t('Thêm vào chuyến đi')+' · '+selection[0].name}
        onClick={()=>add({name:selection[0].name,destination,idea:true,editorial:sources[0]})}>
        <CalendarPlus size={17}/>{t('Thêm vào chuyến đi')}
      </button>}
      {selection.length===2 && <Link to="/trips/new" className="tm-inline-action" state={{manualStart,tripOrigin:'place'}}
        onClick={()=>{
          const starts=useWorkspace.getState().manualStarts;
          starts.set(manualStart,{name:selection[0].name,editorial:sources[0],destination,idea:true,
            secondEditorial:{title:selection[1].name,source:sources[1]}});
          if(starts.size>24)starts.delete(starts.keys().next().value!);
        }}>
        <Plus size={16}/>{t('Tạo chuyến với cả hai quán')}
      </Link>}
      {!!selection.length && <button type="button" className="tm-inline-action tm-note-private" aria-haspopup="dialog" onClick={()=>open(true)}>
        <Bookmark size={16}/>{t(selection.length===1?'Giữ riêng':'Giữ riêng cả hai')}
      </button>}
    </div>}
    {trip && <AddPlaceToTrip place={trip} close={()=>add(undefined)}/>}
    {noteOpen && <Modal title={chooseVenue && !done?(en?'Save':'Lưu'):t('Ý tưởng của tôi')} className={chooseVenue?'tm-keep-sheet tm-venue-save':'tm-keep-sheet'} sheet busy={save.pending} close={quickClose??(()=>open(false))}>
      <div className="tm-stack">
        {quickClose && !done && note.options && picker}
        {(!chooseVenue || done) && <strong>{selection.map(item=>item.name).join(' · ') || note.subject}</strong>}
        {pin?.placeId && !done && <div className="tm-venue-pin">
          <span><MapPin size={17} aria-hidden/>{pin.name}</span>
          <SaveButton key={pin.placeId} kind="place" id={pin.placeId} context={pin.name}/>
        </div>}
        {done?<><p className="tm-keep-confirmation" role="status"><Check size={18}/>{chooseVenue?(en?'Saved to My ideas':'Đã lưu vào Ý tưởng của tôi'):t('Đã giữ riêng trong Đã lưu.')}</p><Link to="/saved?ideas=1" className="tm-button tm-primary">{t('Xem ý tưởng của tôi')}</Link></>:<>
          <label className="tm-private-idea-note">{t('Ghi chú riêng')}<textarea rows={chooseVenue?2:3} value={personalNote} maxLength={500} disabled={save.pending}
            onChange={e=>{write(e.target.value);changeId(operationKey())}}/></label>
          <small className="tm-keep-privacy"><LockKeyhole size={16}/>{t('Chỉ bạn đọc được. Khi thêm vào chuyến, nhóm chỉ nhận tên đã chọn và nguồn biên tập.')}</small>
          {save.error instanceof TripMateError && save.error.status===409 ?
            <p role="alert">{t('Đã có ghi chú khác.')} <Link to="/saved?ideas=1">{t('Xem ý tưởng của tôi')}</Link></p>:
            <Message error={save.error}/>}
          <button type="button" className="tm-button tm-primary" disabled={!selection.length || save.pending} onClick={()=>void save.run(undefined)}>
            {chooseVenue && !save.pending?(en?'Save private idea':'Lưu ý tưởng riêng'):t(save.pending?'Đang lưu…':'Lưu riêng')}
          </button>
        </>}
      </div>
    </Modal>}
  </>;
}

function EditPrivateNote({idea,hidden,close}:{idea:Idea;hidden:boolean;close:(reload:boolean)=>void}){
  const t=useTranslate();
  const [draft,setDraft]=useState(()=>({personalNote:idea.personalNote,operationId:operationKey()}));
  const save=useMutation(async()=>{
    await api(endpoint+'/'+idea.id,{method:'PUT',body:{...draft,version:idea.version}});
    close(true);
  },draft);
  const stale=save.error instanceof TripMateError && (save.error.status===409 || save.error.status===404);
  if(hidden)return null;
  return <Modal title={t('Sửa ghi chú riêng')} className="tm-keep-sheet" sheet busy={save.pending} close={()=>close(stale)}>
    <div className="tm-stack">
      <label className="tm-private-idea-note">{t('Chỉ bạn đọc được')}
        <textarea value={draft.personalNote} disabled={save.pending} rows={4} maxLength={500} onChange={e=>{
          setDraft({personalNote:e.target.value,operationId:operationKey()});
        }}/>
      </label>
      {stale ? <><p role="alert">{t('Ý tưởng đã thay đổi hoặc bị bỏ ở nơi khác. Sao chép phần muốn giữ trước khi tải lại.')}</p>
        <button type="button" className="tm-button" onClick={()=>close(true)}>{t('Tải lại')}</button></>:<>
        <Message error={save.error}/>
        <button type="button" className="tm-button tm-primary" disabled={save.pending || draft.personalNote.trim()===idea.personalNote}
          onClick={()=>void save.run(undefined)}>{t(save.pending?'Đang lưu…':'Lưu thay đổi')}</button>
      </>}
    </div>
  </Modal>;
}

export function PersonalIdeas(){
  const t=useTranslate();
  const hidden=usePageHidden();
  const [open,toggle]=useState(()=>new URLSearchParams(location.search).get('ideas')==='1');
  const list=usePaged<Idea>(open && !hidden?endpoint:null);
  const [adding,add]=useState<Idea>();
  const [removing,remove]=useState<Idea>();
  const [editing,edit]=useState<Idea>();
  const [query,search]=useState('');
  const found=query.trim()?list.items.filter(item=>matchesSearch(query.trim(),item.title,item.destination,item.personalNote)):list.items;
  const discard=useMutation(async()=>{
    if(!removing)return;
    await api(endpoint+'/'+removing.id,{method:'DELETE',body:{version:removing.version}});
    remove(undefined);list.refresh();
  },removing);
  return <section className="tm-personal-ideas">
    <button type="button" className="tm-inline-action" aria-expanded={open} onClick={()=>{toggle(!open);search('')}}>
      <LockKeyhole size={17}/>{t('Ý tưởng của tôi')}<ChevronDown size={17}/></button>
    {open && !hidden && <>
      <small>{t("Ví dụ, giữ riêng món bánh mì để mở đúng gợi ý. Lưu Hội An để mở trang địa điểm và xếp vào bộ sưu tập.")}</small>
      <Message error={list.error} loading={list.loading} retry={list.refresh}/>
      {list.data && !list.items.length && <p>{t('Giữ riêng một món hoặc trải nghiệm từ trang địa điểm.')} <Link to="/explore">{t('Khám phá')}</Link></p>}
      {(!!query || list.items.length>1 || !!list.cursor) && <label className="tm-search-field tm-idea-search">
        <Search size={17} aria-hidden="true"/>
        <input type="search" maxLength={100} autoComplete="off" value={query} onChange={e=>search(e.target.value)}
          aria-label={t('Tìm trong ý tưởng riêng')} placeholder={t('Tìm trong ý tưởng riêng')}/>
      </label>}
      {query.trim() && !found.length && list.data && <small role="status">{t(list.cursor?'Chưa tìm thấy trong các ý tưởng đã tải.':'Không có ý tưởng phù hợp.')}</small>}
      <div className="tm-idea-list">{found.map(item=><article key={item.id}>
        {item.source && item.title && item.destination ?
          <Link to={'/places/'+item.source.place+'?note='+item.source.note}>
            <strong>{item.title}</strong>
            {!item.title.toLocaleLowerCase().includes(item.destination.toLocaleLowerCase()) && <small>{item.destination}</small>}
          </Link>:<small>{t('Gợi ý gốc không còn khả dụng.')}</small>}
        {item.personalNote && <p><LockKeyhole size={14} aria-label={t('Ghi chú riêng')}/>{item.personalNote}</p>}
        <div className="tm-actions">
          {item.source && item.title && item.destination && <button type="button" className="tm-inline-action" onClick={()=>add(item)}>
            <CalendarPlus size={17}/>{t('Thêm vào chuyến đi')}</button>}
          <button type="button" className="tm-inline-action tm-edit-idea" aria-label={t('Sửa ghi chú riêng')} title={t('Sửa ghi chú riêng')} onClick={()=>edit(item)}>
            <SquarePen size={17}/>
          </button>
          <button type="button" className="tm-inline-action" aria-label={t('Bỏ ý tưởng')} title={t('Bỏ ý tưởng')} onClick={()=>remove(item)}><Trash2 size={17}/></button>
        </div>
      </article>)}</div>
      <More cursor={list.cursor} pending={list.more.pending} onMore={()=>void list.more.run(undefined)}/>
      <Message error={list.more.error}/>
      {adding && adding.title && adding.destination && adding.source &&
        <AddPlaceToTrip place={{idea:true,name:adding.title,destination:adding.destination,editorial:adding.source}} close={()=>add(undefined)}/>}
      {removing && <Modal title={t('Bỏ ý tưởng và ghi chú riêng?')} busy={discard.pending} close={()=>remove(undefined)}>
        <p>{removing.title}</p><Message error={discard.error}/>
        <button type="button" className="tm-button" disabled={discard.pending} onClick={()=>void discard.run(undefined)}>{t('Xác nhận bỏ')}</button>
      </Modal>}
    </>}
    {editing && <EditPrivateNote key={editing.id} idea={editing} hidden={hidden} close={reload=>{
      edit(undefined);
      if(reload){search('');list.refresh()}
    }}/>}
  </section>;
}
