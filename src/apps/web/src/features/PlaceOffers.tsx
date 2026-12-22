import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useNavigate} from 'react-router-dom';
import {Heart,Send,UsersRound} from 'lucide-react';
import type {z} from 'zod';
import type {invitationPrefs,offerContact,offerChange,placeOffer} from '@tripmate/api-contract/connection';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {Modal,Message,More} from '@/components/tripmate/Controls';
import {usePageHidden,useDisconnected} from '@/lib/pageVisibility';
import {useTranslate} from '@/lib/language';
import {updateSocialAccess} from '@/lib/socialAccess';
import {api,operationKey,TripMateError,useCatalog,useMutation,usePaged,useResource} from '@/lib/api';

type Change=z.infer<typeof offerChange>;
type Intent<T>=T extends Change?Omit<T,'operationId'>:never;
type Offer=z.infer<typeof placeOffer>;
type Contact=z.infer<typeof offerContact>;
type Settings=z.infer<typeof invitationPrefs>;
const root='/v1/place-offers';
function useOfferAction(){
  const attempts=useRef(new Map<string,string>());
  const [revision,reset]=useState({});
  const write=useMutation(async(intent:Intent<Change>)=>{
    const payload=JSON.stringify(intent);
    const operationId=attempts.current.get(payload)??operationKey();
    attempts.current.set(payload,operationId);
    await api(root,{method:'POST',body:{...intent,operationId}});
    attempts.current.clear();
    return true;
  },revision);
  return {...write,clear:()=>reset({}),denied:write.error instanceof TripMateError && [401,403,404,409].includes(write.error.status)};
}

function Button({place}:{place?:CatalogPlace}){
  const t=useTranslate();
  const hidden=usePageHidden(),offline=useDisconnected();
  const [open,setOpen]=useState(false);
  const close=()=>setOpen(false);
  return <>
    <button type="button" className="tm-inline-action tm-offer-trigger" disabled={offline} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <UsersRound size={17}/>{t(place?'Rủ bạn đi':'Lời rủ đi chơi')}
    </button>
    {open && !offline && !hidden && createPortal(place?<Compose place={place} close={close}/>:<Inbox close={close}/>,document.body)}
  </>;
}
export function OfferPlace({place}:{place:CatalogPlace}){return <Button place={place}/>;}
export function OfferInbox(){return <Button/>;}

function Compose({place,close}:{place:CatalogPlace;close:()=>void}){
  const t=useTranslate();
  const [thread,select]=useState('');
  const [preview,review]=useState('');
  const [sent,done]=useState(false);
  const prefs=useResource<Settings>(root+'/prefs');
  const contacts=usePaged<Contact>(prefs.data && !prefs.data.muted?root+'/contacts?placeId='+place.id:null,'loaded-pages');
  const write=useOfferAction();
  const refresh=contacts.refresh;
  const active=contacts.items.find(row=>row.threadId===thread);
  const denied=write.denied || !!contacts.error || !!contacts.more.error;
  const ready=!!active && !denied && active.version===preview;
  const busy=write.pending || contacts.refreshing;
  useEffect(()=>{
    if(sent || !prefs.data || prefs.data.muted || denied || busy)return;
    const timer=window.setInterval(refresh,30000);
    return ()=>window.clearInterval(timer);
  },[refresh,prefs.data,denied,busy,sent]);
  const retry=()=>{write.clear();select('');review('');prefs.refresh();refresh();};
  return <Modal title={t(sent?'Đã gửi lời rủ':ready?'Xem trước lời rủ':'Rủ bạn đi')} close={close} busy={write.pending} className="tm-place-offer">
    <div className="tm-stack">
      <div className="tm-offer-pin"><img alt="" src={place.photo}/><span><strong>{place.name}</strong><small>{place.destination}</small></span></div>
      {sent?<><p role="status">{t('Bạn đã gửi một địa điểm. Người nhận không được thêm vào chuyến.')}</p>
        <button className="tm-button" onClick={close}>{t('Xong')}</button></>:<>
        <Message loading={prefs.loading || contacts.loading} error={prefs.error??contacts.error??contacts.more.error} retry={retry}/>
        {write.denied?<p role="alert">{t('Không thể gửi tới người này.')} <button className="tm-text-button" onClick={retry}>{t('Tải lại')}</button></p>
          :write.error instanceof TripMateError && write.error.status===429?<p role="alert">{t('Mỗi người nhận tối đa một lời từ bạn trong 24 giờ. Bạn có thể gửi cho tối đa năm người.')}</p>:<Message error={write.error}/>}
        {prefs.data?.muted && <p>{t('Bạn đã tắt lời rủ. Mở Tin nhắn để bật lại.')}</p>}
        {!denied && contacts.data && !prefs.data?.muted && (!ready?<div className="tm-form">
          <label>{t('Bạn đã trò chuyện')}<select value={active?.threadId??''} disabled={busy} onChange={e=>{select(e.target.value);review('');write.clear();}}>
            <option value="">{t('Chọn người nhận')}</option>
            {contacts.items.map(row=><option key={row.threadId} value={row.threadId}>{row.person.displayName} · @{row.person.handle}</option>)}
          </select></label>
          <More cursor={contacts.cursor} pending={contacts.more.pending} onMore={()=>void contacts.more.run(undefined)}/>
          {!contacts.items.length && !contacts.cursor && <small>{t('Lời rủ chỉ dành cho người đã chấp nhận trò chuyện trực tiếp.')}</small>}
          {active && <>
            <label className="tm-offer-check"><input type="checkbox" disabled={busy} checked={active.optedIn} onChange={async e=>{
              if(await write.run({action:'interest',threadId:active.threadId,placeId:place.id,enabled:e.target.checked,expected:active.version}))refresh();
            }}/><span>{t('Cho biết khi cả hai cùng thích nơi này')}</span></label>
            <small>{t('Chỉ áp dụng cho người và nơi đã chọn. Bạn có thể bỏ chọn bất cứ lúc nào.')}</small>
            {active.common && <strong className="tm-offer-match"><Heart size={16}/>{t('Cả hai cùng thích nơi này')}</strong>}
            <button type="button" className="tm-button tm-primary" disabled={busy} onClick={()=>review(active.version)}>{t('Xem trước lời rủ')}</button>
          </>}
        </div>:<>
          <strong>{t('Người nhận')} · {active.person.displayName} (@{active.person.handle})</strong>
          <p>{t('Bạn có muốn cùng mình ghé nơi này không?')}</p>
          <small>{t('Chỉ gửi địa điểm qua TripMate. Không chia sẻ lịch, bộ sưu tập hay quyền vào chuyến.')}</small>
          <div className="tm-actions">
            <button className="tm-button" disabled={busy} onClick={()=>{review('');write.clear();}}>{t('Quay lại')}</button>
            <button className="tm-button tm-primary" disabled={busy} onClick={async()=>{
              if(await write.run({action:'send',placeId:place.id,threadId:active.threadId,expected:preview}))done(true);
            }}><Send size={16}/>{t('Gửi lời rủ')}</button>
          </div>
        </>)}
      </>}
    </div>
  </Modal>;
}

function Inbox({close}:{close:()=>void}){
  const t=useTranslate();
  const navigate=useNavigate();
  const prefs=useResource<Settings>(root+'/prefs');
  const entries=usePaged<Offer>(prefs.data && !prefs.data.muted?root:null,'loaded-pages');
  const places=useCatalog<CatalogPlace>(!!entries.items.length);
  const [mode,choose]=useState<{id:string;action:'report'|'block'}>();
  const [muting,confirm]=useState(false);
  const [status,say]=useState('');
  const write=useOfferAction();
  const refresh=entries.refresh;
  const busy=write.pending || entries.refreshing;
  const denied=write.denied || entries.error || entries.more.error;
  useEffect(()=>{
    if(denied || busy || !prefs.data || prefs.data.muted)return;
    const timer=window.setInterval(refresh,30000);
    return ()=>window.clearInterval(timer);
  },[denied,busy,prefs.data,refresh]);
  const retry=()=>{write.clear();choose(undefined);confirm(false);prefs.refresh();refresh();};
  async function answer(item:Offer,action:'accept'|'decline'|'report'|'block',reason=''){
    say('');
    const id=item.id;
    if(!await write.run(action==='report'?{action,id,reason}:{action,id}))return;
    choose(undefined);
    if(action==='accept'){close();navigate('/places/'+item.placeId);return;}
    if(action==='block')updateSocialAccess('block',item.person.handle);
    say(action==='block'?'Đã chặn người gửi.':action==='report'?'Đã ghi nhận báo cáo.':'Đã từ chối lời rủ.');
    refresh();
  }
  return <Modal title={t('Lời rủ đi chơi')} close={close} className="tm-place-offer" busy={write.pending}>
    <div className="tm-stack">
      <Message loading={prefs.loading || entries.loading || places.loading} error={prefs.error??entries.error??entries.more.error??places.error} retry={places.error?places.refresh:retry}/>
      {write.denied?<p role="alert">{t('Lời rủ hoặc quyền xem đã thay đổi.')} <button className="tm-text-button" onClick={retry}>{t('Tải lại')}</button></p>:<Message error={write.error}/>}
      {status && <p role="status">{t(status)}</p>}
      {prefs.data && !denied && <>
        {muting && <p>{t('Tắt sẽ ẩn các lời rủ cũ và hủy mọi lựa chọn cùng thích. Khi bật lại bạn cần chọn lại từng nơi.')}</p>}
        <div className="tm-actions">
          {muting && <button className="tm-text-button" onClick={()=>confirm(false)}>{t('Hủy')}</button>}
          <button className="tm-text-button" disabled={busy} onClick={async()=>{
            if(!prefs.data)return;
            if(!prefs.data.muted && !muting){confirm(true);return;}
            if(await write.run({action:'mute',muted:!prefs.data.muted,expected:prefs.data.version})){
              confirm(false);choose(undefined);say('');prefs.refresh();
            }
          }}>{t(prefs.data.muted?'Bật lời rủ':muting?'Xác nhận tắt':'Tắt lời rủ và gợi ý chung')}</button>
        </div>
        {!prefs.data.muted && !muting && <>
          <small>{t('Lời rủ hết hạn sau 7 ngày. Đồng ý chỉ mở địa điểm, không tham gia chuyến.')}</small>
          {entries.data && !entries.items.length && !entries.cursor && <p>{t('Chưa có lời rủ mới.')}</p>}
          {entries.items.map(item=>{
            const place=places.data?.items.find(p=>p.id===item.placeId);
            if(!place)return null;
            return <article className="tm-stack" key={item.id}>
              <strong>{item.person.displayName} · @{item.person.handle}</strong>
              <p>{t('Bạn có muốn cùng mình ghé nơi này không?')}</p>
              <div className="tm-offer-pin"><img src={place.photo} alt=""/><span><strong>{place.name}</strong><small>{place.destination}</small></span></div>
              {mode?.id===item.id?<form className="tm-form" onSubmit={e=>{
                e.preventDefault();void answer(item,mode.action,String(new FormData(e.currentTarget).get('reason')??''));
              }}>
                {mode.action==='report'?<label>{t('Lý do báo cáo')}<textarea required name="reason" minLength={10} maxLength={500}/></label>:<p>{t('Chặn người dùng?')}</p>}
                <div className="tm-actions"><button type="button" className="tm-text-button" disabled={busy} onClick={()=>choose(undefined)}>{t('Hủy')}</button>
                  <button className="tm-button tm-destructive" disabled={busy}>{t(mode.action==='report'?'Gửi báo cáo':'Chặn người gửi')}</button></div>
              </form>:<div className="tm-actions tm-offer-answer">
                <button className="tm-button tm-primary" disabled={busy} onClick={()=>void answer(item,'accept')}>{t('Đồng ý và xem nơi')}</button>
                <button className="tm-button" disabled={busy} onClick={()=>void answer(item,'decline')}>{t('Từ chối')}</button>
                <button className="tm-text-button" disabled={busy} onClick={()=>choose({action:'report',id:item.id})}>{t('Báo cáo')}</button>
                <button className="tm-text-button" disabled={busy} onClick={()=>choose({action:'block',id:item.id})}>{t('Chặn')}</button>
              </div>}
            </article>;
          })}
          <More cursor={entries.cursor} pending={entries.more.pending} onMore={()=>void entries.more.run(undefined)}/>
        </>}
      </>}
    </div>
  </Modal>;
}
