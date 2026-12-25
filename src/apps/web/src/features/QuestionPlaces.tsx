import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {BookmarkPlus,MapPinned,ThumbsUp} from 'lucide-react';
import type {z} from 'zod';
import type {recommendation,recommendationWrite} from '@tripmate/api-contract/social';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {ConfirmRemoval,Message,Modal,More} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';
import {useDisconnected,usePageHidden} from '@/lib/pageVisibility';
import {api,operationKey,TripMateError,useCatalog,useMutation,usePaged} from '@/lib/api';
import {savedPlaces} from '@/lib/useSharedAction';
import {useSession} from '@/lib/session';
import {AddPlaceToTrip} from './AddPlaceToTrip';
import {TravelMap} from './TravelMap';

type Row=z.infer<typeof recommendation>;
type Write=z.infer<typeof recommendationWrite>;
type Intent<T>=T extends Write?Omit<T,'operationId'>:never;
type Context={postId:string;refresh:()=>void};
const endpoint=(postId:string)=>'/v1/posts/'+postId+'/recommendations';

export function RemoveAnswer({postId,id,refresh,general}:Context & {id:string;general?:boolean}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const [operationId]=useState(()=>operationKey());
  const remove=useMutation(async()=>{
    await api(endpoint(postId),{method:'POST',body:{action:'withdraw',commentId:id,operationId}});
    return true;
  });
  return <>
    <button className="tm-text-button tm-remove-answer" onClick={()=>setOpen(true)}>{t('Xóa bình luận')}</button>
    {open && createPortal(<ConfirmRemoval title={t('Xóa bình luận này?')} pending={remove.pending} error={remove.error}
      cancel={()=>setOpen(false)} confirm={async()=>{if(await remove.run(undefined)){setOpen(false);refresh();}}}>
      {general?t('Các câu trả lời khác vẫn được giữ.'):t('Gợi ý từ bình luận này sẽ rời danh sách. Địa điểm người khác đã lưu riêng vẫn được giữ.')}
    </ConfirmRemoval>,document.body)}
  </>;
}

export function QuestionPlaces(props:Context){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const offline=useDisconnected(),hidden=usePageHidden();
  return <div className="tm-question-trigger">
    <button type="button" className="tm-inline-action" aria-haspopup="dialog" disabled={offline} onClick={()=>setOpen(true)}>
      <MapPinned size={19}/>{t('Xem các nơi được gợi ý')}
    </button>
    {open && !offline && !hidden && createPortal(<Summary {...props} close={()=>{setOpen(false);props.refresh();}}/>,document.body)}
  </div>;
}

type Tip={place:CatalogPlace;commentId:string;people:Set<string>;useful:number;mine:boolean};
function collect(items:Row[],places:CatalogPlace[]){
  const byPlace=new Map<string,Tip>();
  for(const row of items){
    for(const id of row.places){
      const place=places.find(item=>item.id===id);
      if(!place)continue;
      const feedback=row.feedback.find(f=>f.placeId===id);
      const tip=byPlace.get(id)??{place,people:new Set<string>(),commentId:row.id,useful:feedback?.useful??0,mine:!!feedback?.mine};
      tip.people.add(row.proposer);
      byPlace.set(id,tip);
    }
  }
  return [...byPlace.values()].sort((a,b)=>b.people.size-a.people.size || b.useful-a.useful);
}

function Summary({postId,close,refresh}:Context & {close:()=>void}){
  const t=useTranslate();
  const path=endpoint(postId);
  const page=usePaged<Row>(path,'loaded-pages');
  const places=useCatalog<CatalogPlace>();
  const [selected,pick]=useState('');
  const [map,toggle]=useState(()=>window.matchMedia('(min-width: 920px)').matches);
  const [adding,add]=useState('');
  const [chosen,change]=useState<string[]>([]);
  const [status,say]=useState('');
  const attempts=useRef(new Map<string,string>());
  const generation=useSession(state=>state.generation);
  const write=useMutation(async(intent:Intent<Write>)=>{
    const key=JSON.stringify(intent);
    const operationId=attempts.current.get(key)??operationKey();
    attempts.current.set(key,operationId);
    await api(path,{method:'POST',body:{...intent,operationId},generation});
    attempts.current.clear();
    return true;
  },page.data);
  const reload=page.refresh;
  const denied=write.error instanceof TripMateError && [403,404,409].includes(write.error.status);
  useEffect(()=>{
    if(denied || page.error || page.more.error)refresh();
  },[denied,page.error,page.more.error,refresh]);
  const available=!denied && !page.error && !page.more.error && !places.error;
  const tips=available?collect(page.items,places.data?.items??[]):[];
  const active=tips.find(tip=>tip.commentId+':'+tip.place.id===adding);
  const items=tips.filter(tip=>chosen.includes(tip.place.id)).map(tip=>({commentId:tip.commentId,placeId:tip.place.id}));
  const pins=tips.map(tip=>tip.place).filter(place=>place.coordinates);
  const busy=write.pending || page.refreshing || page.more.pending;
  useEffect(()=>{
    if(!available || busy)return;
    const timer=window.setInterval(reload,30000);
    return ()=>window.clearInterval(timer);
  },[available,busy,reload]);
  async function submit(intent:Intent<Write>){
    say('');
    if(!await write.run(intent))return;
    if(intent.action==='save'){
      savedPlaces(intent.items.map(row=>row.placeId),generation);
      change([]);say('Đã lưu các địa điểm cho riêng bạn.');
    }else reload();
  }
  const retry=()=>{reload();refresh();change([]);add('');say('');};
  return <>
    <Modal title={t('Gợi ý từ bình luận')} close={close} className={map && pins.length?"tm-question-sheet tm-question-has-map":"tm-question-sheet"} busy={write.pending} wide
      footer={!!tips.length && <button className="tm-button tm-primary" type="button" disabled={busy || !items.length}
        onClick={()=>void submit({action:'save',items})}><BookmarkPlus size={18}/>{t('Lưu riêng')} · {items.length}</button>}>
      <div className="tm-stack">
        <Message loading={page.loading || places.loading} error={places.error??page.error??page.more.error} retry={places.error?places.refresh:retry}/>
        {denied?<p role="alert">{t('Gợi ý hoặc quyền xem đã thay đổi.')} <button className="tm-text-button" onClick={retry}>{t('Tải lại')}</button></p>:<Message error={write.error}/>}
        {status && <p role="status">{t(status)}</p>}
        {available && page.data && places.data && <>
          <div className="tm-actions tm-page-with-actions">
            <small>{t('Mỗi người được tính một lần cho mỗi nơi. Chỉ gộp các điểm trong danh mục.')}</small>
            {!!pins.length && <button className="tm-text-button" aria-expanded={map} onClick={()=>toggle(!map)}>{t(map?'Ẩn bản đồ':'Xem bản đồ')}</button>}
          </div>
          <div className="tm-question-layout">
          {map && !!pins.length && <TravelMap localOnly places={pins} selected={pins.find(p=>p.id===selected)?.id??pins[0].id} choose={pick}/>}
          <div className="tm-question-list">
          {!tips.length && <p>{t('Chưa có địa điểm phù hợp trong các bình luận đã tải.')}</p>}
          {page.cursor && <small>{t('Số người gợi ý chỉ tính các bình luận đã tải.')}</small>}
          {tips.map(({place,people,commentId,useful,mine})=>{
            const on=chosen.includes(place.id);
            return <article key={place.id} data-selected={map && (selected||pins[0]?.id)===place.id || undefined} data-place={place.id} className="tm-question-tip">
              <label>
                <img src={place.photo} alt=""/>
                <span><strong>{place.name}</strong><small>{place.destination} · {people.size} {t('người gợi ý')}</small></span>
                <input type="checkbox" checked={on} aria-label={t('Chọn')+' '+place.name} disabled={busy || (!on && items.length>=12)}
                  onChange={()=>{say('');change(on?chosen.filter(id=>id!==place.id):[...chosen,place.id]);}}/>
              </label>
              <div className="tm-actions">
                <button type="button" className="tm-text-button" disabled={busy} aria-pressed={mine}
                  onClick={()=>void submit({action:'vote',enabled:!mine,placeId:place.id,commentId})}><ThumbsUp size={16}/>{t('Hữu ích')} · {useful}</button>

                <button type="button" className="tm-text-button" disabled={busy} onClick={()=>add(commentId+':'+place.id)}>{t('Thêm vào chuyến')}</button>
              </div>
            </article>;
          })}
          <More cursor={page.cursor} pending={busy} onMore={()=>void page.more.run(undefined)}/>
          </div></div>
          <small>{t('Khi lưu, bạn chỉ giữ địa điểm. Tác giả và nội dung bình luận không được sao chép.')}</small>
        </>}
      </div>
    </Modal>
    {active && <AddPlaceToTrip fromComment placeOrigin={{postId,commentId:active.commentId}} place={active.place} close={()=>{add('');reload();}}/>}
  </>;
}
