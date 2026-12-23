import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import type {z} from 'zod';
import type {myPayment,myBalance,myDecision} from '@tripmate/api-contract/journey';
import {Message,Modal} from '@/components/tripmate/Controls';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {usePageHidden} from '@/lib/pageVisibility';
import {useSession} from '@/lib/session';
import {money} from './expenseMoney';

type Payment=z.infer<typeof myPayment>;
type Intent=Pick<z.infer<typeof myDecision>,'token'|'action'|'cursor'>;

export function PersonalBalance({tripId,changed}:{tripId:string;changed?:()=>void}){
  const t=useTranslate();
  const [open,setOpen]=useState(false);
  const title=t('Đối soát sau khi rời nhóm');
  return <>
    <button type="button" className="tm-text-button tm-money-history" onClick={()=>setOpen(true)}>{title}</button>
    {open && <PersonalPanel tripId={tripId} title={title} close={()=>setOpen(false)} changed={changed}/>}
  </>;
}

function PersonalPanel({tripId,title,close,changed}:{tripId:string;title:string;close:()=>void;changed?:()=>void}){
  const t=useTranslate();
  const language=useLanguage(state=>state.language);
  const generation=useSession(state=>state.generation);
  const hidden=usePageHidden();
  const path='/v1/trips/'+tripId+'/finance/mine';
  const prefix=useId();
  const body=useRef<HTMLDivElement>(null);
  const destination=useRef<'list'|'review'|Intent>(null);
  const [pages,setPages]=useState<string[]>([]);
  const cursor=pages.at(-1);
  const query=useResource<z.infer<typeof myBalance>>(hidden?null:cursor?path+'?cursor='+cursor:path);
  const [intent,choose]=useState<Intent>();
  const [message,setMessage]=useState('');
  const keys=useRef(new Map<string,string>());
  const save=useMutation(async(input:Intent)=>{
    const key=JSON.stringify([generation,input]);
    const operationId=keys.current.get(key)??operationKey();
    keys.current.set(key,operationId);
    const result=await api(path,{method:'POST',generation,body:{...input,operationId}});
    keys.current.delete(key);
    return result;
  },intent);
  const refresh=query.refresh;
  useEffect(()=>{
    if(hidden || save.pending)return;
    const timer=window.setInterval(refresh,30000);
    const online=()=>refresh();
    window.addEventListener('online',online);
    return ()=>{window.clearInterval(timer);window.removeEventListener('online',online);};
  },[hidden,refresh,save.pending]);
  const label={propose:t('Đề nghị xác nhận'),cancel:t('Hủy đề nghị'),confirm:t('Xác nhận đã nhận tiền'),dispute:t('Báo tranh chấp')};
  const hint={
    propose:t('Chỉ gửi sau khi đã chuyển tiền và đối chiếu mã với bên nhận.'),
    cancel:t('Số dư giữ nguyên. Bạn có thể gửi đề nghị mới sau khi kiểm tra lại.'),
    confirm:t('Chỉ xác nhận khi bạn đã nhận đủ. Thao tác này cập nhật số dư.'),
    dispute:t('Số dư giữ nguyên. Hãy trao đổi với người trả để họ hủy và gửi lại khi đã thống nhất.'),
  };
  const kind={balance:t('Cân đối'),return:t('Trả tiền dư'),contribute:t('Đóng quỹ')};
  const state={ready:t('Chưa có đề nghị'),stale:t('Dữ liệu đã đổi. Người trả cần hủy đề nghị cũ.'),
    pending:t('Đang chờ người nhận'),disputed:t('Đang tranh chấp')};
  const description=(row:Pick<Payment,'direction'|'minorAmount'|'currency'|'code'|'kind'>,id?:string)=><>
    <strong id={id}>{row.direction==='pay'?t('Bạn trả'):t('Bạn nhận')} · {money(row.minorAmount,row.currency,true)}</strong>
    <small id={id? id+'-code':undefined}>{kind[row.kind]} · {t('Mã đối chiếu')} <bdi>{row.code.slice(0,5)} {row.code.slice(5)}</bdi></small>
  </>;
  const data=query.data;
  const last=data?.last;
  const selected=data?.items.find(row=>row.token===intent?.token);
  const stale=save.error instanceof TripMateError && [403,404,409].includes(save.error.status);
  // Only explicit navigation moves focus. A refreshed page may have
  // changed its ordering or permissions, so never restore by row number.
  useLayoutEffect(()=>{
    const target=destination.current;
    const panel=body.current;
    if(!target || !panel || query.loading)return;
    destination.current=null;
    const match=typeof target==='object' && data?.items.findIndex(row=>row.token===target.token);
    const previous=typeof match==='number' && match>=0 && typeof target==='object'
      ? panel.querySelector<HTMLElement>(`[data-row="${match}"][data-action="${target.action}"]`) : null;
    const focus=previous ?? panel.querySelector<HTMLElement>('[data-step], [role="alert"] button, [role="alert"] a');
    if(!focus)return;
    focus.focus({preventScroll:true});
    focus.scrollIntoView({block:previous?'center':'start',behavior:'instant'});
  },[data,query.loading,intent]);
  const back=()=>{
    destination.current=(!query.error && !stale && intent) || 'list';
    choose(undefined);setMessage('');if(query.error || stale)setPages([]);refresh();
  };
  const changePage=(next:string[])=>{destination.current='list';setPages(next);setMessage('');};
  const act=(row:Payment,index:number,action:Intent['action'])=><button
    aria-describedby={prefix+index+' '+prefix+index+'-code'} data-row={index} data-action={action} className={action==='confirm'||action==='propose'?'tm-button tm-primary':'tm-text-button'} type="button"
    onClick={()=>{destination.current='review';setMessage('');choose({action,token:row.token,...(cursor && {cursor})});}}>{label[action]}</button>;
  return <Modal title={title} busy={save.pending} close={close} className="tm-personal-balance"
    footer={!hidden && data && !intent && (cursor || data.nextCursor) && <div className="tm-actions tm-balance-pages">
          <button type="button" className="tm-text-button" disabled={!cursor} onClick={()=>changePage(pages.slice(0,-1))}>{t('Trang trước')}</button>
          <small role="status">{t('Trang')} {pages.length+1}</small>
          <button type="button" className="tm-text-button" disabled={!data.nextCursor} onClick={()=>data.nextCursor&&changePage([...pages,data.nextCursor])}>{t('Trang tiếp')}</button>
        </div>}>
    {!hidden && <div className="tm-stack" ref={body}>
      <Message loading={query.loading} error={query.error} retry={back}/>
      {data && (intent?<div className="tm-stack">
        {!selected || stale?<p role="alert" data-step tabIndex={-1}>{t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p>:<>
          <div className="tm-stack" tabIndex={-1} data-step role="group" aria-labelledby={prefix+'review '+prefix+'review-code'}>
            {description(selected,prefix+'review')}
          </div>
          <p>{hint[intent.action]}</p><small>{t('TripMate chỉ ghi sổ, không chuyển tiền.')}</small>
          <Message error={save.error}/>
          <button type="button" className="tm-button tm-primary" disabled={save.pending} onClick={async()=>{
            if(await save.run(intent)){
              destination.current='list';choose(undefined);setPages([]);setMessage(t('Đã ghi nhận.'));refresh();changed?.();
            }
          }}>{label[intent.action]}</button>
        </>}
        <button className="tm-text-button" type="button" disabled={save.pending} onClick={back}>{t('Quay lại')}</button>
      </div>:<>
        <p tabIndex={-1} data-step>{t('Chỉ các khoản của bạn. Hãy đối chiếu mã và số tiền với bên kia trước khi ghi nhận.')}</p>
        {message && <strong role="status">{message}</strong>}
        {data.items.map((row,index)=><div key={row.token} className="tm-money-event">
          {description(row,prefix+index)}
          <small>{row.state==='ready'&&row.direction==='receive'?t('Chờ bên trả gửi đề nghị'):state[row.state]}</small>
          <div className="tm-actions">
            {row.direction==='pay'?act(row,index,row.state==='ready'?'propose':'cancel'):
              row.state==='pending'&&<>{act(row,index,'confirm')}{act(row,index,'dispute')}</>}
          </div>
        </div>)}
        {!data.items.length && <p>{t('Không có khoản khả dụng cần xử lý.')}</p>}
        {data.more && !data.nextCursor && <p>{t('Xử lý các khoản đang hiện rồi làm mới để xem tiếp.')}</p>}
        {!cursor && last && <div className="tm-money-event"><small>{t('Xác nhận gần nhất')} · {new Date(last.createdAt).toLocaleString(language)}</small>{description(last)}</div>}
        <button type="button" className="tm-text-button" onClick={back}>{t('Làm mới')}</button>
      </>)}
    </div>}
  </Modal>;
}
