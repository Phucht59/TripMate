import {Images, LockKeyhole, Users} from 'lucide-react';
import {useState,useEffect} from 'react';
import type {z} from 'zod';
import type {memory,photoGrant,memoryGrants,albumPhoto} from '@tripmate/api-contract/journey';
import {api,operationKey,TripMateError,useMutation,useResource,usePaged} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useDisconnected,usePageVisibility} from '@/lib/pageVisibility';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {Message,Modal,More} from '@/components/tripmate/Controls';

const audience={private:'Chỉ mình tôi',group:'Album nhóm',recap:'Nhóm và tổng kết'};
type Grant=z.infer<typeof photoGrant>;
type Entry=z.infer<typeof memory>;
const changed='tripmate.album-access.v1';
function signal(){
  if(typeof BroadcastChannel==='undefined')return;
  const channel=new BroadcastChannel(changed);channel.postMessage(true);channel.close();
}
function useAlbumActive(){
  const [hidden,hide]=useState(document.hidden);
  usePageVisibility(hide);
  const lost=useDisconnected();
  return !hidden && !lost;
}

function Decide({grant,item,day,refresh,changedChoice}:{changedChoice:()=>void;grant:Grant;item:Entry;day:string;refresh:(confirmed?:boolean)=>void}){
  const t=useTranslate();
  const [choice,set]=useState(grant.audience);
  const [date,show]=useState(grant.showDay);
  const [key,rotate]=useState(operationKey);
  const write=useMutation(async()=>{
    await api('/v1/memories/'+item.id+'/sharing',{method:'PUT',body:{
      ...grant,audience:choice,showDay:choice!=='private' && date,revision:item.revision,operationId:key,
    }});
    signal();
    return true;
  });
  const conflict=write.error instanceof TripMateError && [404,409].includes(write.error.status);
  const updated=choice!==grant.audience || (choice!=='private' && date!==grant.showDay);
  return <form className="tm-form tm-album-choice" onSubmit={async e=>{
    e.preventDefault();
    if(updated && !conflict && await write.run(undefined))refresh(true);
  }}>
    <strong>{t('Hiện tại')} · {t(audience[grant.audience])}</strong>
    <fieldset disabled={write.pending || conflict}>
      <legend>{t('Ai được dùng ảnh này?')}</legend>
      {(Object.keys(audience) as Grant['audience'][]).map(value=><label key={value} className="tm-check-row">
        <input type="radio" name="audience" value={value} checked={choice===value}
          onChange={()=>{changedChoice();set(value);rotate(operationKey());}}/>
        <span>{t(audience[value])}</span>
      </label>)}
    </fieldset>
    {choice!=='private' && <>
      <small>{choice==='recap'?t('Cho nhóm xem và dùng ảnh trong bản tổng kết có tên bạn. Chưa đăng ra ngoài.'):
        t('Thành viên có quyền đóng góp được xem ảnh và tên bạn. Không dùng lại trong tổng kết.')}</small>
      <label className="tm-check-row"><input name="showDay" type="checkbox" checked={date} disabled={write.pending || conflict}
        onChange={event=>{changedChoice();show(event.target.checked);rotate(operationKey());}}/>
        <span>{t('Hiện ngày đã ghé')} · {day.split('-').reverse().join('/')}</span></label>
    </>}
    <small>{t('Ghi chú, tọa độ và giờ ghé luôn riêng tư. Hãy kiểm tra chi tiết nhìn thấy trong ảnh.')}</small>
    {conflict ? <p role="alert">{t('Ảnh hoặc quyền vừa thay đổi.')} <button type="button" className="tm-text-button" onClick={()=>refresh(false)}>{t('Làm mới')}</button></p>:
      <Message error={write.error}/>}
    {updated && <button className="tm-button tm-primary" type="submit" disabled={write.pending || conflict}>
      {choice==='private'?t('Thu hồi chia sẻ'):choice==='group'?t('Chỉ chia sẻ với nhóm'):t('Cho phép dùng trong tổng kết')}</button>}
  </form>;
}

export function PhotoPermissions({item,verify}:{item:Entry;verify:()=>void}){
  const t=useTranslate();
  const [open,set]=useState(false);
  const [index,select]=useState(0);
  const [saved,confirm]=useState(false);
  const active=useAlbumActive();
  const controls=useResource<z.infer<typeof memoryGrants>>(open && active?'/v1/memories/'+item.id+'/sharing':null);
  const list=controls.data?.items;
  const focused=list?.[index];
  return <>
    <button type="button" className="tm-inline-action tm-album-permissions" onClick={()=>{set(true);confirm(false);select(0);}}>
      <Users size={17}/>{t('Quyền chia sẻ ảnh')}</button>
    {open && <Modal sheet title={t('Quyền chia sẻ ảnh')} close={()=>set(false)}>
      {!active && <p role="status">{t('Mất kết nối')}</p>}
      <Message error={controls.error} loading={controls.loading} retry={controls.refresh}/>
      {controls.data && focused && <div className="tm-consent">
        <div className="tm-photo-strip">
          {controls.data.items.map((row,i)=><button key={row.mediaId} type="button" aria-pressed={index===i}
            aria-label={t('Ảnh')+' '+(i+1)+' · '+t(audience[row.audience])} onClick={()=>{select(i);confirm(false);}}>
            <PrivatePhoto path={'/v1/memories/'+item.id+'/media/'+row.mediaId} alt="" onDenied={verify}/>
            {row.audience==='private'?<LockKeyhole size={18}/>:<Users size={18}/>}
          </button>)}
        </div>
        {saved && <p role="status">{t('Đã cập nhật quyền ảnh.')}</p>}
        <Decide key={focused.version} item={item} changedChoice={()=>confirm(false)} grant={focused} day={controls.data.day} refresh={ok=>{confirm(!!ok);controls.refresh();}}/>
      </div>}
      {controls.data && !focused && <button className="tm-button" onClick={()=>{set(false);verify();}}>{t('Tải lại kỷ niệm')}</button>}
    </Modal>}
  </>;
}

export function GroupAlbum({id}:{id:string}){
  const t=useTranslate();
  const active=useAlbumActive();
  const base='/v1/trips/'+id+'/album';
  const page=usePaged<z.infer<typeof albumPhoto>>(active?base:null);
  const {refresh}=page;
  const [selected,select]=useState('');
  const [failed,suppress]=useState<string[]>([]);
  useEffect(()=>{
    if(!active)return;
    const channel=typeof BroadcastChannel==='undefined'?null:new BroadcastChannel(changed);
    if(channel)channel.onmessage=refresh;
    const timer=window.setInterval(refresh,60_000);
    return ()=>{window.clearInterval(timer);channel?.close();};
  },[active,refresh]);
  const items=page.items.filter(row=>!failed.includes(row.version));
  const focused=items.find(row=>row.version===selected);
  const days=Array.from(new Set(items.map(item=>item.day??''))).sort((a,b)=>b.localeCompare(a));
  function unavailable(version:string){
    suppress(items=>[...items,version]);
    select('');
  }
  if(!active)return <p role="status">{t('Mất kết nối')}</p>;
  return <div className="tm-stack tm-group-album">
    <div className="tm-actions">
      <span><Images size={17}/> {t('Chỉ ảnh được người đăng cho phép')}</span>
      <button className="tm-text-button" onClick={()=>{suppress([]);refresh();}}>{t('Làm mới')}</button>
    </div>
    <Message loading={page.loading} error={page.error??page.more.error} retry={refresh}/>
    {page.data && !items.length && !page.cursor && <p className="tm-muted">{t('Chưa có ảnh nhóm. Mở ảnh trong Album để chọn quyền chia sẻ.')}</p>}
    {days.map(day=><section key={day}>
      <h3>{day?day.split('-').reverse().join('/'):t('Không hiện ngày')}</h3>
      <div className="tm-group-pictures">
        {items.filter(row=>(row.day??'')===day).map(row=><figure key={row.version}>
          <PrivatePhoto retryable alt={t('Ảnh của')+' '+row.author} path={base+'/'+row.id+'/'+row.version}
            onDenied={()=>unavailable(row.version)} onOpen={()=>select(row.version)}/>
          <figcaption><strong>{row.author}</strong><small>{t(row.canRecap?'Có thể dùng trong tổng kết':'Chỉ trong nhóm')}</small></figcaption>
        </figure>)}
      </div>
    </section>)}
    <More cursor={page.cursor} pending={page.more.pending} onMore={()=>void page.more.run(undefined)}/>
    {focused && <Modal wide title={focused.author} close={()=>select('')}>
      <div className="tm-memory-view"><PrivatePhoto retryable path={base+'/'+focused.id+'/'+focused.version+'?view=full'} alt={focused.author} onDenied={()=>unavailable(focused.version)}/></div>
    </Modal>}
  </div>;
}
