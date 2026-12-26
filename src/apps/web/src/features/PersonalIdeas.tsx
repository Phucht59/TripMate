import {useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import type {z} from 'zod';
import type {personalIdea} from '@tripmate/api-contract/social';
import {Plus,Bookmark} from 'lucide-react';
import {api,operationKey,usePaged,useMutation,TripMateError} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useWorkspace} from '@/state/workspace';
import {usePageHidden} from '@/lib/pageVisibility';
import {Message,More,Modal} from '@/components/tripmate/Controls';
import type {PlaceNote} from '@/components/tripmate/PlacePicker';
import {AddPlaceToTrip,type StopSource} from './AddPlaceToTrip';

type Idea=z.infer<typeof personalIdea>;
const endpoint='/v1/saved-ideas';
export function NoteActions({note,place,destination}:{note:PlaceNote;place:string;destination:string}){
  const t=useTranslate();
  const [manualStart]=useState(operationKey);
  const [choice,pick]=useState(note.options?'':'general');
  const [noteOpen,open]=useState(false);
  const [trip,add]=useState<StopSource>();
  const [personalNote,write]=useState('');
  const [operationId,changeId]=useState(operationKey);
  const [done,confirm]=useState(false);
  const options=[...note.options??[],{id:'general',name:note.idea!}];
  const selection=options.filter(item=>choice==='both'?item.id!=='general':item.id===choice);
  const sources=selection.map(item=>({place,note:note.id,choice:item.id}));
  const scope=useMemo(()=>({operationId}),[operationId]);
  const save=useMutation(async()=>{
    await api(endpoint,{method:'POST',body:{sources,personalNote,operationId}});
    confirm(true);
  },scope);
  if(!note.idea)return null;
  return <>
    {note.options && <fieldset className="tm-note-options">
      <legend>{t('Bạn muốn thử gì?')}</legend>
      {[...options,{id:'both',name:t('Cả hai quán')}].map(item=><label key={item.id}>
        <input type="radio" name={'subject-'+note.id} value={item.id} checked={choice===item.id}
          onChange={()=>{pick(item.id);changeId(operationKey());confirm(false);write('')}}/>{item.name}
      </label>)}
    </fieldset>}
    <div className="tm-actions">
      {selection.length===1 && <button type="button" className="tm-inline-action tm-add-suggestion"
        aria-label={t('Thêm vào Ý tưởng')+' · '+selection[0].name}
        onClick={()=>add({name:selection[0].name,destination,idea:true,editorial:sources[0]})}>
        <Plus size={16}/>{t('Thêm vào Ý tưởng')}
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
      {!!selection.length && <button type="button" className="tm-inline-action" onClick={()=>open(true)}>
        <Bookmark size={16}/>{t(selection.length===1?'Giữ riêng':'Giữ riêng cả hai')}
      </button>}
    </div>
    {trip && <AddPlaceToTrip place={trip} close={()=>add(undefined)}/>}
    {noteOpen && <Modal title={t('Ý tưởng của tôi')} sheet busy={save.pending} close={()=>open(false)}>
      <div className="tm-stack">
        <strong>{selection.map(item=>item.name).join(' · ')}</strong>
        {done?<><p role="status">{t('Đã giữ riêng trong Đã lưu.')}</p><Link to="/saved?ideas=1" className="tm-button tm-primary">{t('Xem ý tưởng của tôi')}</Link></>:<>
          <label className="tm-private-idea-note">{t('Ghi chú riêng')}<textarea rows={3} value={personalNote} maxLength={500} disabled={save.pending}
            onChange={e=>{write(e.target.value);changeId(operationKey())}}/></label>
          <small>{t('Chỉ bạn đọc được. Khi thêm vào chuyến, nhóm chỉ nhận tên đã chọn và nguồn biên tập.')}</small>
          {save.error instanceof TripMateError && save.error.status===409 ?
            <p role="alert">{t('Đã có ghi chú khác.')} <Link to="/saved?ideas=1">{t('Xem ý tưởng của tôi')}</Link></p>:
            <Message error={save.error}/>}
          <button type="button" className="tm-button tm-primary" disabled={save.pending} onClick={()=>void save.run(undefined)}>
            {t(save.pending?'Đang lưu…':'Lưu riêng')}
          </button>
        </>}
      </div>
    </Modal>}
  </>;
}

export function PersonalIdeas(){
  const t=useTranslate();
  const hidden=usePageHidden();
  const [open,toggle]=useState(()=>new URLSearchParams(location.search).get('ideas')==='1');
  const list=usePaged<Idea>(open && !hidden?endpoint:null);
  const [adding,add]=useState<Idea>();
  const [removing,remove]=useState<Idea>();
  const discard=useMutation(async()=>{
    if(!removing)return;
    await api(endpoint+'/'+removing.id,{method:'DELETE',body:{version:removing.version}});
    remove(undefined);list.refresh();
  },removing);
  return <section className="tm-personal-ideas">
    <button type="button" className="tm-inline-action" aria-expanded={open} onClick={()=>toggle(!open)}>
      <Bookmark size={17}/>{t('Ý tưởng của tôi')}</button>
    {open && !hidden && <>
      <Message error={list.error} loading={list.loading} retry={list.refresh}/>
      {list.data && !list.items.length && <p>{t('Giữ riêng một món hoặc trải nghiệm từ trang địa điểm.')} <Link to="/explore">{t('Khám phá')}</Link></p>}
      {list.items.map(item=><article key={item.id}>
        {item.source && item.title && item.destination ? <>
          <Link to={'/places/'+item.source.place+'?note='+item.source.note}><strong>{item.title}</strong> · {item.destination}</Link>
          <button type="button" className="tm-inline-action" onClick={()=>add(item)}>{t('Thêm vào chuyến đi')}</button>
        </>:<small>{t('Gợi ý gốc không còn khả dụng.')}</small>}
        {item.personalNote && <p>{item.personalNote}</p>}
        <button type="button" className="tm-inline-action" onClick={()=>remove(item)}>{t('Bỏ ý tưởng')}</button>
      </article>)}
      <More cursor={list.cursor} pending={list.more.pending} onMore={()=>void list.more.run(undefined)}/>
      <Message error={list.more.error}/>
      {adding && adding.title && adding.destination && adding.source &&
        <AddPlaceToTrip place={{idea:true,name:adding.title,destination:adding.destination,editorial:adding.source}} close={()=>add(undefined)}/>}
      {removing && <Modal title={t('Bỏ ý tưởng và ghi chú riêng?')} busy={discard.pending} close={()=>remove(undefined)}>
        <p>{removing.title}</p><Message error={discard.error}/>
        <button type="button" className="tm-button" disabled={discard.pending} onClick={()=>void discard.run(undefined)}>{t('Xác nhận bỏ')}</button>
      </Modal>}
    </>}
  </section>;
}
