import {useState} from 'react';
import {createPortal} from 'react-dom';
import {Flag} from 'lucide-react';
import {Message,Modal} from '@/components/tripmate/Controls';
import {api,operationKey,useMutation} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {useSession} from '@/lib/session';

type Target =
  | {type:'story';targetId:string}
  | {type:'message';targetId:string;threadId:string}
  | {type:'postcard';targetId:string;handle?:string};

export function ContentReport({target,onOpen}:{target:Target;onOpen?:()=>void}) {
  const uid=useSession(state=>state.verified?state.user?.uid:null);
  const [open,show]=useState<string>();
  const en=useLanguage(s=>s.language==='en');
  if(!uid)return null;
  const title={
    story:en?'Report story':'Báo cáo khoảnh khắc',
    message:en?'Report message':'Báo cáo tin nhắn',
    postcard:en?'Report postcard':'Báo cáo bưu thiếp',
  }[target.type];
  const key=[uid,target.type,target.targetId,target.type==='message'?target.threadId:''].join(':');
  return <>
    <button type="button" className="tm-icon-button" aria-label={title} title={title}
      onClick={()=>{onOpen?.();show(key)}}><Flag size={17}/></button>
    {open===key && createPortal(<ReportForm key={key} title={title} target={target} close={()=>show(undefined)}/>,document.body)}
  </>;
}

function ReportForm({target,title,close}:{target:Target;title:string;close:()=>void}) {
  const en=useLanguage(s=>s.language==='en');
  const [reason,edit]=useState('');
  const [operationId,renew]=useState(operationKey);
  const [sent,confirm]=useState(false);
  const send=useMutation((text:string)=>api<{ok:true}>('/v1/account/reports',{
    method:'POST',body:{...target,operationId,reason:text},
  }));
  // The portal isolates layout. Keep its input out of playback, navigation
  // and message-selection handlers in the enclosing React tree as well.
  return <div onKeyDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
    onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
    <Modal title={title} close={close} busy={send.pending}>
      {sent ? <p role="status">{en?'Report received. Thank you.':'Đã nhận báo cáo của bạn. Cảm ơn bạn.'}</p> :
        <form className="tm-stack" onSubmit={async e=>{
          e.preventDefault();
          e.stopPropagation();
          if(reason.trim().length>=10 && (await send.run(reason.trim()))?.ok)confirm(true);
        }}>
          <label className="tm-stack">
            {en?'Describe the issue (at least 10 characters)':'Mô tả vấn đề (ít nhất 10 ký tự)'}
            <textarea required minLength={10} maxLength={1000} rows={4} disabled={send.pending}
              value={reason} onChange={e=>{edit(e.target.value);renew(operationKey())}}/>
          </label>
          <small className="tm-muted">{en
            ? 'Your description and the content ID go to the review team. No message or photo is attached.'
            : 'Nhóm xử lý nhận mô tả của bạn và mã nội dung. Báo cáo không đính kèm tin nhắn hay ảnh.'}</small>
          <Message error={send.error}/>
          <button className="tm-button" type="submit" disabled={send.pending || reason.trim().length<10}>
            {send.pending?(en?'Sending…':'Đang gửi…'):(en?'Send report':'Gửi báo cáo')}
          </button>
        </form>}
    </Modal>
  </div>;
}
