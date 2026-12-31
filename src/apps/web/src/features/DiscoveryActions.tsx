import {discoveryReason} from './discoveryReason';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {discoveryTopics} from '@tripmate/api-contract/social';
import {api,operationKey,useMutation} from '@/lib/api';
import {setFeedVisibility} from '@/lib/feedVisibility';
import {Message,Modal} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';
import type {Suggestion} from './DiscoveryGrid';
import type {Choices} from './DiscoveryChoices';
import {ReportPost} from './FeedSafety';

export function DiscoveryActions({item,choices,close,changed}:{item:Suggestion;choices:Choices;close:()=>void;
  changed:(undo?:()=>Promise<unknown>)=>void}){
  const t=useTranslate();
  const [action,set]=useState<'options'|'report'|'block'>('options');
  const [intent]=useState(operationKey);
  const post=item.kind==='post'?item.value:null;
  const handle=item.kind==='place'?null:item.value.author.handle;
  const owner=post?.canDelete;
  const topic=discoveryTopics.find(t=>t===item.topic);
  const profile=choices.value;
  const idea=item.kind==='place'?item.value.match?.idea??item.value.match?.subject:undefined;
  const dismissed=profile?.dismissed??[];
  const hide=useMutation(()=>setFeedVisibility({id:item.id,operationId:intent}));
  const block=useMutation(()=>api('/v1/profiles/'+handle+'/block',{method:'PUT',body:{enabled:true}}));
  if(action==='report' && post)return <ReportPost id={post.id} handle={post.author.handle} close={close}/>;
  if(action==='block' && handle)return <Modal title={t('Chặn người dùng')} close={close} busy={block.pending}>
    <p>{t('Bạn muốn chặn tài khoản này?')} @{handle}</p>
    <Message error={block.error}/>
    <div className="tm-actions">
      <button type="button" className="tm-button" onClick={()=>set('options')}>{t('Quay lại')}</button>
      <button type="button" className="tm-button tm-danger" disabled={block.pending} onClick={async()=>{
        if(await block.run(undefined))changed();
      }}>{t('Chặn')}</button>
    </div>
  </Modal>;
  return <Modal sheet title={t('Vì sao thấy gợi ý này?')} close={close} busy={hide.pending || choices.busy}>
    <div className="tm-stack tm-disc-actions">
      {idea && <strong>{idea}</strong>}
      <p>{discoveryReason(item.reason,t)}</p>
      {profile && <small>{t(!profile.personalized?'Đang xem gợi ý chung. Các mục bạn ẩn vẫn được loại bỏ.':
        profile.adaptive?'Tự học đang bật. Lượt xem ảnh hưởng trong 6 giờ, chủ đề đã lưu trong 30 ngày.':
        'Đang dùng sở thích bạn chọn. Tự học đang tắt.')}</small>}
      {profile && topic && profile.personalized && !profile.prefer.includes(topic) &&
        <button type="button" className="tm-button" disabled={choices.busy} onClick={async()=>{
          if(await choices.save.run({...profile,prefer:[...profile.prefer,topic],less:profile.less.filter(v=>v!==topic),hidden:profile.hidden.filter(v=>v!==topic)}))
            changed(()=>choices.save.run({...profile,version:profile.version+1}));
        }}>{t('Ưu tiên chủ đề')} · {t(topic)}</button>}
      {profile && topic && profile.personalized && !profile.less.includes(topic) &&
        <button type="button" className="tm-button" onClick={async()=>{
          if(await choices.save.run({...profile,prefer:profile.prefer.filter(v=>v!==topic),less:[...profile.less,topic]}))
            changed(()=>choices.save.run({...profile,version:profile.version+1}));
        }}>{t('Ít nội dung tương tự')} · {t(topic)}</button>}
      {profile && !post && dismissed.length<80 && <button type="button" className="tm-button" disabled={choices.busy} onClick={async()=>{
        if(await choices.save.run({...profile,dismissed:[...dismissed,item.kind+':'+item.id]}))
          changed(()=>choices.save.run({...profile,dismissed,version:profile.version+1}));
      }}>{t(item.kind==='place'?item.value.match?'Ẩn ý tưởng này':'Ẩn địa điểm này':'Ẩn cẩm nang này')}</button>}
      {profile && item.kind==='place' && item.value.match && dismissed.length<80 && <button type="button" className="tm-button" disabled={choices.busy} onClick={async()=>{
        if(await choices.save.run({...profile,dismissed:[...dismissed,'place:'+item.value.id]}))
          changed(()=>choices.save.run({...profile,dismissed,version:profile.version+1}));
      }}>{t('Ẩn địa điểm này')} · {item.value.name}
          <small>{t('Gồm mọi ý tưởng liên quan trong Khám phá')}</small>
        </button>}
      {profile && post && !owner && <button type="button" className="tm-button" disabled={hide.pending} onClick={async()=>{
        const result=await hide.run(undefined);
        if(result)changed(result==='refresh'?undefined:()=>setFeedVisibility({id:item.id,operationId:operationKey(),previous:result}));
      }}>{t('Ẩn bài viết')}</button>}
      {profile && handle && !owner && !profile.authors.includes(handle) && profile.authors.length<80 &&
        <button type="button" className="tm-button" onClick={async()=>{
          if(await choices.save.run({...profile,authors:[...profile.authors,handle]}))
            changed(()=>choices.save.run({...profile,version:profile.version+1}));
        }}>{t('Ẩn tác giả khỏi Khám phá')} · @{handle}</button>}
      {profile && post && !owner && <button type="button" className="tm-inline-action" onClick={()=>set('report')}>{t('Báo cáo bài viết')}</button>}
      {profile && handle && !owner && <button type="button" className="tm-inline-action" onClick={()=>set('block')}>{t('Chặn')} @{handle}</button>}
      {!profile && <Link className="tm-inline-action" to="/trips">{t('Đăng nhập để tùy chỉnh')}</Link>}
      <Message error={hide.error??choices.save.error}/>
    </div>
  </Modal>;
}
