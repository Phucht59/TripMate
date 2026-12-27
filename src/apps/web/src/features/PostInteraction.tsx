import { canMove, motion } from '@/lib/motion';
import './post-reactions.css';
import {useGroupSignal} from '@/lib/chatSignal';
import { forwardSlot } from '@/state/forwardRecovery';
import { useWorkspace } from '@/state/workspace';
import { useReaction } from '@/lib/useSharedAction';
import { useTranslate } from '@/lib/language';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { Avatar } from '@/components/tripmate/Avatar';
import { Heart, Send, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { mentions } from '@tripmate/api-contract/social';
import type { chatThread } from '@tripmate/api-contract/connection';
import { api, TripMateError, operationKey, useMutation, usePaged, setPostHeart } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Message, Modal, More } from '@/components/tripmate/Controls';
import type { Post } from './PostCard';

export type Contact = z.infer<typeof chatThread>;
export function TaggedText({text}:{text:string}) {
  return text.split(mentions()).map((part,i)=>
    i%2 ? <Link className="tm-mention" key={i} to={'/u/'+part.slice(1).toLowerCase()}>{part}</Link> : part);
}

// Compare only the members returned for destinations the sender can use.
// A shared group title (including the fallback title) is not an identity.
export function groupHints(available: Contact[]) {
  const titles = new Map<string, Extract<Contact,{kind:'trip'}>[]>();
  for (const chat of available) {
    if (chat.kind!=='trip') continue;
    const title = chat.title.trim().toLowerCase();
    const rooms = titles.get(title) ?? [];
    rooms.push(chat);
    titles.set(title,rooms);
  }
  const hints = new Map<string,string>();
  for (const rooms of titles.values()) {
    if (rooms.length<2) continue;
    const counts = new Map<string,number>();
    for (const chat of rooms) for (const {handle} of chat.members) {
      counts.set(handle,(counts.get(handle) ?? 0)+1);
    }
    for (const chat of rooms) {
      const members = [...chat.members].sort((a,b)=>counts.get(a.handle)!-counts.get(b.handle)!);
      const sample = members.filter(person=>counts.get(person.handle)!<rooms.length);
      const handles = (sample.length ? sample : members).slice(0,3).map(person=>'@'+person.handle);
      if (handles.length) hints.set(chat.id, handles.join(', '));
    }
  }
  return hints;
}

function Forward({item,close,options}:{item:Post;close:()=>void;options?:ReactNode}) {
  const t = useTranslate();
  const chats=usePaged<Contact>('/v1/inbox?box=main'+(item.groupId?'&forGroupPost='+encodeURIComponent(item.id):''));
  const uid=useSession(state=>state.user?.uid);
  useGroupSignal(uid,item.groupId,chats.refresh);
  const navigate=useNavigate();
  const forwards = useWorkspace(state => state.forwards);
  const intent = (room: string) => forwardSlot(room, item.id);
  const share = useMutation(async (id: string) => {
    // The receipt belongs to a post and a room, not the lifetime of this
    // sheet. Retrying must not touch a separate draft in the destination.
    const slot = intent(id);
    const state = useWorkspace.getState();
    const previous = state.forwards.get(slot);
    if (previous?.pending) return;
    const key = previous?.key ?? operationKey();
    const sending = { key, pending: true, createdAt: previous?.createdAt ?? Date.now() };
    state.update('forwards', new Map(state.forwards).set(slot, sending));
    let confirmed = false;
    const generation = useSession.getState().generation;
    try {
      const result = await api('/v1/inbox/' + id + '/messages', { method: 'POST', generation, body: {
        operationId: key, messageId: key, text: '', attachment: { type: 'post', id: item.id },
      } });
      confirmed = true;
      return result;
    } catch (error) {
      if (generation === useSession.getState().generation && error instanceof TripMateError && error.status === 404) {
        if (error.code === 'post-unavailable') {
          window.dispatchEvent(new CustomEvent('tripmate:post-write-denied', { detail: { postId: item.id, error } }));
        } else chats.refresh();
      }
      throw error;
    } finally {
      const current = useWorkspace.getState();
      if (current.forwards.get(slot) === sending) {
        const next = new Map(current.forwards);
        if (confirmed) next.delete(slot);
        else next.set(slot, { ...sending, pending: false });
        current.update('forwards', next);
      }
    }
  });
  const source = chats.items.find(chat=>chat.kind==='trip' && chat.id===item.groupId);
  const available=chats.items.filter(chat=>!chat.pending && (!item.groupId ||
    (chat.kind==='trip' ? chat.id===item.groupId :
      source?.kind==='trip' && source.members.some(member=>member.handle===chat.participant.handle))));
  const hints = groupHints(available);
  return <Modal sheet className="tm-forward-sheet" title={t("Gửi bài viết")} close={close} busy={share.pending}>
    <div className="tm-stack">
      {options}
      {item.groupId ? <small>{t("Gửi trong nhóm hoặc cho thành viên đang trò chuyện với bạn.")}</small> : item.visibility!=='public' && <small>{t("Chỉ người có quyền xem bài mới mở được liên kết.")}</small>}
      {available.map(chat=><button key={chat.id} className="tm-send-to" disabled={share.pending || forwards.get(intent(chat.id))?.pending} onClick={async event=>{
        const button = event.currentTarget;
        // Back can unmount this sheet before the server confirms delivery.
        if (await share.run(chat.id) && button.isConnected && button.closest('dialog')?.open) {
          close();
          navigate('/inbox/'+chat.id);
        }
      }}>{chat.kind==='trip'?<span className="tm-avatar"><Users size={19}/></span>:
        <Avatar handle={chat.participant.handle} name={chat.participant.displayName}/>}
        <span className="tm-recipient">
          {chat.kind==='trip'?chat.title:chat.participant.displayName}
          <small>{chat.kind==='direct'?'@'+chat.participant.handle:
            hints.has(chat.id) && t("Có {people} trong nhóm").replace('{people}',hints.get(chat.id)!)}</small>
          {forwards.has(intent(chat.id)) && <small>{forwards.get(intent(chat.id))?.pending ? t("Đang gửi…") : t("Thử lại")}</small>}
        </span>
        <Send size={18}/></button>)}
      {!available.length && chats.data && !chats.cursor && <Link to="/inbox">{t("Mở Tin nhắn để bắt đầu trò chuyện")}</Link>}
      <Message loading={chats.loading} error={chats.error??share.error??chats.more.error}
        retry={chats.error?chats.refresh:undefined}/>
      <More cursor={chats.cursor} pending={chats.more.pending} onMore={()=>void chats.more.run(undefined)}/>
    </div>
  </Modal>;
}

// A double click is a one-way shortcut in the open desktop reader. Feed
// clicks still open immediately and a touch gesture can always zoom.
export function likeDetailPhoto(event:MouseEvent<HTMLDivElement>) {
  if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !(event.target instanceof HTMLImageElement) || !event.target.naturalWidth ||
      !matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)').matches) return;
  const grid=event.currentTarget;
  const dialog=grid.closest('dialog.tm-dialog-post-detail[open]:not(.tm-viewing)');
  const button=dialog?.querySelector<HTMLButtonElement>('.tm-detail-discussion > .tm-post-actions > .tm-heart[aria-pressed=false]');
  if (!button || !button.getClientRects().length || button.matches(':disabled,[aria-disabled=true],[aria-busy=true]')) return;
  // Share the button's optimistic state, generation check, retry and rollback.
  button.click();
  if (!canMove() ||
      typeof KeyframeEffect==='undefined' || !('pseudoElement' in KeyframeEffect.prototype)) return;
  grid.animate([
    {opacity:0,transform:'scale(.48) rotate(-12deg)'},
    {opacity:1,transform:'scale(1.08) rotate(3deg)',offset:.29},
    {opacity:1,transform:'scale(1)',offset:.56},
    {opacity:0,transform:'scale(.87)'}
  ],{pseudoElement:'::after',duration:motion.expandMs+motion.standardMs,easing:'ease-out'});
}

export function Interaction({item,children,shareOptions}:{item:Post;children?:ReactNode;shareOptions?:ReactNode}) {
  const t = useTranslate();
  const user=useSession(s=>s.user);
  const navigate=useNavigate();
  const [forward,setForward]=useState(false);
  const [intent,setIntent]=useState<boolean>();
  const path='/v1/posts/'+item.id+'/heart';
  const update=useReaction(path);
  const {hearted=false,heartCount=0}=update.value??item;
  const countLabel=heartCount ? heartCount+' '+t('lượt thích') : undefined;
  const count=heartCount>0 && <span key={heartCount} aria-hidden="true" className="tm-heart-count">{heartCount}</span>;
  const label=!user?t("Đăng nhập để thích bài viết"):hearted?t("Bỏ thích"):t("Thích bài viết");
  if (!user) return <><button type="button" className="tm-icon-button tm-heart" aria-label={label} aria-description={countLabel} title={label} onClick={()=>navigate('/auth',{state:{returnTo:'/posts/'+item.id}})}><Heart size={21} aria-hidden="true"/>{count}</button>{children}</>;
  return <>
    <button type="button" aria-label={label} aria-description={countLabel} title={label} className="tm-icon-button tm-heart" aria-pressed={hearted}
      data-reacted={!update.error && intent===hearted ? intent : undefined} aria-busy={update.pending} aria-disabled={update.pending} onClick={()=>{
      if(update.pending)return;
      setIntent(!hearted);
      void update.run(generation=>setPostHeart(item.id,generation,!hearted),
        {hearted:!hearted,heartCount:Math.max(0,heartCount+(hearted?-1:1))});
    }}><Heart size={21} aria-hidden="true" fill={hearted?'currentColor':'none'}/>{count}</button>
    {children}
    {(item.visibility!=='private'||item.groupId) && <button type="button" className="tm-icon-button tm-forward" aria-label={t("Gửi qua tin nhắn")} title={t("Gửi qua tin nhắn")} aria-haspopup="dialog" aria-expanded={forward} onClick={()=>setForward(true)}><Send size={20} aria-hidden="true"/></button>}
    {forward && <Forward item={item} options={shareOptions} close={()=>setForward(false)}/>}
    {update.error instanceof TripMateError && update.error.status >= 500
      ? <p className="tm-heart-error" role="alert">{hearted
        ? t("Chưa xác nhận được thay đổi. Nhấn Bỏ thích để thử lại.")
        : t("Chưa xác nhận được thay đổi. Nhấn Thích để thử lại.")}</p>
      : <Message error={update.error}/>}
  </>;
}
