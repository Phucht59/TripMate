import { usePageVisibility } from '@/lib/pageVisibility';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Send, Users } from 'lucide-react';
import { Avatar } from '@/components/tripmate/Avatar';
import { Message, Modal, More } from '@/components/tripmate/Controls';
import { api, operationKey, useMutation, usePaged } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import type { Contact } from './PostInteraction';

type Subject = { type: 'guide' | 'place'; id: string; version?: number; title?: string; detail?: string; photo?: string | null };

export function ShareDiscovery(props: Subject) {
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  return <>
    {props.title && <button className="tm-inline-action tm-send-discovery" title={t("Gửi qua tin nhắn")} type="button" onClick={() => setOpen(true)}>
      <Send size={18}/> {t("Gửi")}
    </button>}
    {open && <Invitation key={props.type + props.id} {...props} close={() => setOpen(false)} />}
  </>;
}

function Invitation({ type, id, version, title, detail, photo, close }: Subject & { close: () => void }) {
  const t = useTranslate();
  const navigate = useNavigate();
  const [visit, setVisit] = useState(() => ({ hidden: document.hidden, depth: 0 }));
  const ready = !visit.hidden && !!title;
  const chats = usePaged<Contact>(ready ? '/v1/inbox?box=main' : null, false, visit.depth);
  usePageVisibility(hidden => {
    setVisit({ hidden, depth: chats.data ? chats.depth : visit.depth });
  });
  const [to, choose] = useState('');
  const [note, edit] = useState('');
  const [query, search] = useState('');
  const available = chats.items.filter(chat => !chat.pending);
  const recipients = available.map(chat => ({
    chat,
    name: chat.kind === 'trip' ? chat.title : chat.participant.displayName,
    tag: chat.kind === 'trip' ? chat.members.map(m => m.displayName).join(', ') : '@' + chat.participant.handle
  })).filter(({ name, tag }) => (name + ' ' + tag).toLowerCase().includes(query.trim().toLowerCase()));
  const selected = available.find(chat => chat.id === to);
  const [attempt, setAttempt] = useState<{ fingerprint: string; key: string } | null>(null);
  const fingerprint = JSON.stringify([type, id, version, to, note.trim()]);
  const retrying = attempt?.fingerprint === fingerprint;
  const send = useMutation(async () => {
    if (!selected) return;
    const text = note.trim();
    const key = retrying ? attempt.key : operationKey();
    setAttempt({ fingerprint, key });
    await api('/v1/inbox/' + to + '/messages', { method: 'POST', body: {
      operationId: key, messageId: key, text, attachment: { type, id, ...(version && { version }) }
    } });
    return to;
  });
  // Do not lose the draft or retry key when a guide or a recipient
  // needs a new grant. Only a currently listed recipient can receive it.
  if (!ready) return null;
  return <Modal sheet title={t("Gửi qua tin nhắn")} className="tm-discovery-share" busy={send.pending} close={close}>
    <form className="tm-stack" onSubmit={async e => {
      e.preventDefault();
      const sent = await send.run(undefined);
      if (sent) { close(); navigate('/inbox/' + sent); }
    }}>
      <div className="tm-invite-summary">
        {photo && <img src={photo} alt=""/>}
        <div><strong>{title}</strong><small>{detail}</small></div>
      </div>
      {type === 'guide' && <small className="tm-muted">{version ? t("Người nhận chỉ mở được bản {n} khi còn quyền xem.").replace('{n}', String(version)) : t("Người nhận sẽ xem bản mới nhất đã xuất bản.")}</small>}
      <textarea aria-label={t("Lời nhắn của bạn")} placeholder={t("Lời nhắn của bạn")} rows={2} maxLength={4000}
        value={note} disabled={send.pending} onChange={e => edit(e.target.value)} />
      {(available.length > 6 || query) && <input type="search" aria-label={t("Tìm hội thoại")} placeholder={t("Tìm hội thoại…")}
        value={query} disabled={send.pending} onChange={e => { search(e.target.value); choose(''); }}/>}
      <div role="group" aria-label={t("Chọn cuộc trò chuyện")} className="tm-invite-list">
        {query && !recipients.length && <p role="status">{t("Không tìm thấy hội thoại.")}</p>}
        {recipients.map(({ chat, name, tag }) => {
          return <button type="button" key={chat.id} className="tm-send-to tm-discovery-recipient"
            aria-pressed={chat.id === to} disabled={send.pending} onClick={() => choose(chat.id)}>
            {chat.kind === 'trip' ? <span className="tm-avatar"><Users size={18}/></span> :
              <Avatar handle={chat.participant.handle} name={name}/>}
            <span><strong>{name}</strong><small>{tag}</small></span>
            {chat.id === to && <Check size={20}/>}
          </button>;
        })}
      </div>
      <More cursor={chats.cursor} pending={chats.more.pending} onMore={() => void chats.more.run(undefined)} />
      <Message loading={chats.loading} error={(retrying ? send.error : undefined) ?? chats.error ?? chats.more.error} retry={chats.error ? chats.refresh : undefined}/>
      {!available.length && chats.data && !chats.cursor && <Link to="/inbox">{t("Mở Tin nhắn để bắt đầu trò chuyện")}</Link>}
      {!!available.length && <button type="submit" className="tm-button tm-primary" disabled={!selected || send.pending}>
        {retrying && send.error ? t("Gửi lại") : t("Gửi")}{selected && ' · ' + (selected.kind === 'trip' ? selected.title : selected.participant.displayName)}
      </button>}
    </form>
  </Modal>;
}
