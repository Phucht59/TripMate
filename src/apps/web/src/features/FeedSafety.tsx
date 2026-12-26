import {ReportConfirmation,type ReportResult} from './ReportStatus';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import type { hiddenPost } from '@tripmate/api-contract/social';
import { Message, Modal, More } from '@/components/tripmate/Controls';
import { api, operationKey, useMutation, usePaged } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { usePageHidden } from '@/lib/pageVisibility';
import { setFeedVisibility, useFeedVisibilitySignal } from '@/lib/feedVisibility';

type Entry=z.infer<typeof hiddenPost>;
export function HiddenPosts({expanded}:{expanded:boolean}){
  const t=useTranslate();
  const [open,setOpen]=useState(expanded);
  const hidden=usePageHidden();
  const items=usePaged<Entry>(open && !hidden?'/v1/account/hidden-posts':null);
  const refresh=()=>{items.discard();items.refresh();};
  useFeedVisibilitySignal(open && !hidden,refresh);
  return <section className="tm-stack tm-block-list" id="hidden-posts">
    <button className="tm-button" type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{t('Bài đã ẩn khỏi bảng tin')}</button>
    {open && <>
      <small>{t('Ẩn với riêng bạn trên bảng tin và lưới Khám phá. Bài đã lưu và liên kết vẫn dùng được khi còn quyền xem.')}</small>
      <Message loading={items.loading} error={items.error} retry={items.refresh}/>
      {items.data && !items.items.length && <p role="status">{t('Chưa ẩn bài nào.')}</p>}
      {items.items.map(item=><HiddenEntry item={item} key={item.version} refresh={refresh}/>)}
      <Message error={items.more.error} retry={()=>void items.more.run(undefined)}/>
      <More pending={items.more.pending} cursor={items.cursor} onMore={()=>void items.more.run(undefined)}/>
    </>}
  </section>;
}
function HiddenEntry({item,refresh}:{item:Entry;refresh:()=>void}){
  const t=useTranslate();
  const [operationId]=useState(operationKey);
  const show=useMutation(setFeedVisibility);
  return <div className="tm-actions tm-block-entry">
    <span>{item.handle?<Link to={'/posts/'+item.id}>@{item.handle}</Link>:t('Bài viết không còn khả dụng.')}
      <small> · {new Date(item.since).toLocaleString(document.documentElement.lang)}</small></span>
    <button type="button" className="tm-inline-action" disabled={show.pending} onClick={async()=>{
      if(await show.run({id:item.id,operationId,previous:item.version}))refresh();
    }}>{t(item.handle?'Hiện lại':'Bỏ khỏi danh sách')}</button>
    <Message error={show.error} retry={refresh}/>
  </div>;
}

export function ReportPost({id,handle,close,placeId}:{id:string;handle:string;close:()=>void;placeId?:string}){
  const t=useTranslate();
  const [draft,set]=useState(()=>({operationId:operationKey(),reason:''}));
  const report=useMutation(async()=>api<ReportResult>('/v1/account/reports',{
    method:'POST',body:{...draft,type:placeId?'review':'post',placeId,targetId:id},
  }),draft);
  const [sent,confirm]=useState<ReportResult>();
  return <Modal sheet title={t(placeId?'Báo cáo đánh giá':'Báo cáo bài viết')} close={close} busy={report.pending}>
    {sent?<div className="tm-stack"><ReportConfirmation receipt={sent.receipt}/>
      <button type="button" className="tm-button" onClick={close}>{t('Đóng')}</button></div>:
      <form className="tm-form" onSubmit={async e=>{
        e.preventDefault();
        if(draft.reason.trim().length>=10)confirm(await report.run(undefined));
      }}>
        <strong>@{handle}</strong>
        <label>{t('Lý do')}<textarea required minLength={10} maxLength={1000} rows={4} value={draft.reason}
          disabled={report.pending} onChange={e=>set({operationId:operationKey(),reason:e.target.value})}/></label>
        <small>{t(placeId?'Viết ít nhất 10 ký tự. Báo cáo được lưu cùng tài khoản của bạn và mã đánh giá.':'Viết ít nhất 10 ký tự. Báo cáo được lưu cùng tài khoản của bạn và mã bài.')}</small>
        <Message error={report.error}/>
        <button className="tm-button tm-primary" disabled={report.pending || draft.reason.trim().length<10}>{t('Gửi báo cáo')}</button>
      </form>}
  </Modal>;
}
