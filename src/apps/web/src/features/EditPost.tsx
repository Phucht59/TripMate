import {Distribution,DistributionStatus} from './Distribution';
import {SequenceFields,SequenceSummary} from './PostSequence';
import {postSequence} from '@tripmate/api-contract/social';
import {ExperienceFields,ExperienceNote} from './PostExperience';
import {postExperience} from '@tripmate/api-contract/social';
import {EstimateForm,PostEstimate} from './PostEstimate';
import {costDraftFor,readEstimate} from '@/lib/postEstimate';
import { useState } from 'react';
import { postCaption, widensAudience } from '@tripmate/api-contract/social';
import { Message, Modal } from '@/components/tripmate/Controls';
import { operationKey, TripMateError, useMutation, useResource, writePost } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { useWorkspace } from '@/state/workspace';
import { useSession } from '@/lib/session';
import type { Post } from './PostCard';

type Scope=Post['visibility'];
type Props={names:(string|undefined)[];item:Post;labels:Record<Scope,string>;close:()=>void};

export function EditPost({names,item,labels,close}:Props){
  const t=useTranslate();
  const generation=useSession(state=>state.generation);
  const [restored]=useState(()=>{
    const saved=useWorkspace.getState().captionDraft;
    return saved?.id===item.id && saved.body!==postCaption(item).text?saved:null;
  });
  const [base,setBase]=useState(item);
  const [draft,set]=useState(()=>({
    operationId:operationKey(),distribute:item.distribute,lockCover:item.lockCover,sequence:item.sequence,experience:item.experience,costDraft:costDraftFor(item.estimate),body:restored?.body??postCaption(item).text,visibility:item.visibility,confirmed:false,
  }));
  const dismiss=()=>{
    if(useWorkspace.getState().captionDraft?.id===item.id)useWorkspace.setState({captionDraft:null});
    close();
  };
  const update=(patch:Partial<typeof draft>,revision=base.revision??0)=>{
    if(patch.body!==undefined)useWorkspace.setState({captionDraft:{id:item.id,body:patch.body,revision}});
    set({...draft,...patch,operationId:operationKey()});
  };
  const {text,credit}=postCaption(base);
  const limit=4000-(credit?('\n\n📷 '+credit).length:0);
  const url='/v1/posts/'+base.id;
  const wider=widensAudience(base.visibility,draft.visibility);
  const estimate=readEstimate(draft.costDraft);
  const changedEstimate=!wider && JSON.stringify(estimate)!==JSON.stringify(base.estimate);
  const changedExperience=!wider && JSON.stringify(draft.experience)!==JSON.stringify(base.experience);
  const changedSequence=!wider && JSON.stringify(draft.sequence)!==JSON.stringify(base.sequence);
  const changedDistribution=draft.distribute!==base.distribute || draft.lockCover!==base.lockCover;
  const unchanged=!changedDistribution && !changedSequence && !changedExperience && !changedEstimate && draft.body.trim()===text && draft.visibility===base.visibility;
  const required=(!wider && !!draft.experience) || base.kind==='status'||!!base.purpose||!!credit;
  const allowed=(wider || !draft.sequence || postSequence.safeParse(draft.sequence).success) && (wider || !draft.experience || postExperience.safeParse(draft.experience).success) && (wider || !draft.costDraft || !!estimate) && !unchanged && (!required||!!draft.body.trim()) && (!wider||draft.confirmed) && draft.body.length<=limit;
  const save=useMutation(async()=>writePost<{ok:true}>(base.id,url,{method:'PATCH',generation,body:{
    operationId:draft.operationId,body:draft.body,baseRevision:base.revision??0,visibility:draft.visibility,
    ...(changedDistribution && {distribute:draft.distribute,lockCover:draft.lockCover}),
    ...(changedSequence && {sequence:draft.sequence??null}),
    ...(changedExperience && {experience:draft.experience??null}),
    ...(changedEstimate && {estimate:estimate??null}),
    ...(wider && draft.confirmed && {confirmWiderAudience:true}),
  }}),draft);
  const [compare,show]=useState(!!restored && restored.revision!==(item.revision??0));
  const scopeDenied=save.error instanceof TripMateError && ['album-visibility','replies-visibility'].includes(save.error.code);
  const stale=save.error instanceof TripMateError && save.error.code==='post-changed';
  const latest=useResource<Post>(compare?url:null);
  const current=latest.data?.canDelete?latest.data:undefined;
  const audience=(post:Post)=>t(post.groupId?'Nhóm kín':labels[post.visibility]);
  return <Modal sheet title={t('Chỉnh sửa bài viết')} close={dismiss} busy={save.pending}>
    <form className="tm-form tm-edit-post" onSubmit={async event=>{
      event.preventDefault();
      if(!allowed || stale || scopeDenied || compare || !(await save.run(undefined))?.ok)return;
      dismiss();
      window.dispatchEvent(new Event('tripmate:post-edited'));
    }}>
      <strong>@{base.author.handle} · {t('Trước khi sửa')} · {audience(base)}</strong>
      {restored && <small role="status">{t('Đã khôi phục phần chữ. Kiểm tra lại người xem trước khi lưu.')}</small>}
      <label>{t('Nội dung bài viết')}
        <textarea rows={4} required={required} maxLength={limit} disabled={save.pending} value={draft.body}
          onChange={event=>update({body:event.target.value})}/>
      </label>
      {credit && <small>{credit}</small>}
      {base.groupId?<small>{t('Giữ nguyên nhóm, ảnh và các địa điểm đã gắn.')}</small>:<>
        <label>{t('Ai sẽ xem sau khi lưu?')}
          <select value={draft.visibility} disabled={save.pending} onChange={event=>update({visibility:event.target.value as Scope,confirmed:false})}>
            {(['private','followers','public'] as const).map(key=><option value={key} key={key}>{t(labels[key])}</option>)}
          </select>
        </label>
        {base.visibility==='public' && base.distribute!==false && base.kind!=='trip' && <DistributionStatus kind="post" id={base.id}/>}
        {draft.visibility==='public' && base.kind!=='trip' && <Distribution draft={draft} edit={update} count={base.mediaIds.length}/>}
        {(base.mediaIds.length>0 || base.placeIds.length>0 || base.trip) && <small>{t('Ảnh, địa điểm và liên kết đã gắn sẽ được giữ nguyên.')}</small>}
        {wider && base.sharedVisit && <p>{t('Khi mở rộng người xem, bài sẽ bỏ nhãn “Tôi đã ghé”.')}</p>}
        {wider && <label className="tm-check-row"><input type="checkbox" checked={draft.confirmed} disabled={save.pending}
          onChange={event=>update({confirmed:event.target.checked})}/><span>{t('Tôi đồng ý cho nhiều người hơn xem toàn bộ bài và nội dung đính kèm.')}</span></label>}
      </>}
      {base.kind!=='trip' && !base.purpose && !wider && <SequenceFields ids={base.placeIds} names={names} value={draft.sequence}
        fixed change={sequence=>update({sequence})}/>}
      {wider && base.sequence && <small>{t('Mở rộng người xem sẽ bỏ ghi chú và ngày dự kiến của từng điểm.')}</small>}
      {base.experience && (wider?<small>{t('Mở rộng người xem sẽ bỏ mốc trải nghiệm và ngày kiểm tra lại.')}</small>:<>
        <label className="tm-check-row"><input type="checkbox" checked={!!draft.experience}
          onChange={event=>update({experience:event.target.checked?base.experience:undefined})}/><span>{t('Giữ thông tin trải nghiệm')}</span></label>
        {draft.experience && <ExperienceFields value={draft.experience} change={experience=>update({experience})}/>}
      </>)}
      {base.kind!=='trip' && !wider &&
        <EstimateForm value={draft.costDraft} change={costDraft=>update({costDraft})}/>}
      {wider && (base.estimate || draft.costDraft) && <p role="status">{t('Khi mở rộng người xem, bài sẽ bỏ khoảng chi phí. Bạn có thể chia sẻ lại sau khi lưu.')}</p>}
      <Message error={save.error}/>
      {stale && !compare && <button type="button" className="tm-button" onClick={()=>show(true)}>{t('Xem bản hiện tại')}</button>}
      {compare && <Message loading={latest.loading} error={latest.error} retry={latest.refresh}/>}
      {current && <section className="tm-stack">
        <strong>{t('Nội dung đang hiển thị')} · {audience(current)}</strong>
        <p>{postCaption(current).text}</p>
        {current.sequence && <SequenceSummary names={names} value={current.sequence}/>}
        <ExperienceNote value={current.experience}/>
        <PostEstimate value={current.estimate}/>
        <small>{t('Giữ người xem của bản mới nhất, kiểm tra lại nội dung trước khi lưu.')}</small>
        <button type="button" className="tm-button" onClick={()=>{
          setBase(current);update({distribute:current.distribute,lockCover:current.lockCover,sequence:current.sequence,experience:current.experience,costDraft:costDraftFor(current.estimate),body:draft.body,visibility:current.visibility,confirmed:false},current.revision??0);show(false);
        }}>{t('Tiếp tục với bản nháp của tôi')}</button>
      </section>}
      <button className="tm-button tm-primary" disabled={!allowed||save.pending||stale||scopeDenied||compare}>{t('Lưu chỉnh sửa')}</button>
    </form>
  </Modal>;
}
