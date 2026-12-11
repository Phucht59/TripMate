import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { z } from 'zod';
import type { capabilities, story } from '@tripmate/api-contract/connection';
import { Message, Modal } from '@/components/tripmate/Controls';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { api, operationKey, useMutation, usePaged, useResource } from '@/lib/api';
import { uploadPhoto } from '@/lib/media';
import { useSession } from '@/lib/session';
import { More } from './Community';

type Story = z.infer<typeof story>;
type Capabilities = z.infer<typeof capabilities>;

export function StoryStrip() {
  const session = useSession();
  const capability = useResource<Capabilities>(session.verified ? '/v1/capabilities' : null);
  const stories = usePaged<Story>(capability.data?.stories ? '/v1/stories' : null);
  const [open, setOpen] = useState<Story | null>(null);
  const [compose, setCompose] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [text, setText] = useState('');
  const [publicationId, setPublicationId] = useState(operationKey);
  const [replyId, setReplyId] = useState(operationKey);
  const [messageId, setMessageId] = useState(operationKey);
  const navigate = useNavigate();
  const publish = useMutation(async () => {
    if (!file) return;
    const generation = useSession.getState().generation;
    const photoId = await uploadPhoto(file, 'post', publicationId, 0, generation);
    return api('/v1/stories', { method: 'POST', generation, body: { operationId: publicationId, photoId, caption } });
  });
  const send = useMutation(async () => {
    if (!open) return;
    return api<{ id: string }>(`/v1/stories/${open.id}/reply`, {
      method: 'POST', body: { text, operationId: replyId, messageId },
    });
  });
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setOpen(null), Math.max(0, open.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [open]);
  if (!capability.data?.stories) return null;
  return <section aria-label="Story 24 giờ" className="tm-stack">
    <div className="tm-story-strip">
      {capability.data.media && <button className="tm-button" type="button" onClick={() => setCompose(true)}><Plus size={17} /> Tạo Story</button>}
      {stories.items.map(item => <button key={item.id} type="button" className="tm-chip" onClick={() => {
        if (Date.now() >= item.expiresAt) return stories.refresh();
        setText(''); setReplyId(operationKey()); setMessageId(operationKey()); setOpen(item);
      }}>@{item.author.handle}</button>)}
      <More cursor={stories.cursor} pending={stories.more.pending} onMore={() => void stories.more.run(undefined)} />
    </div>
    <Message error={stories.error} retry={stories.refresh} />
    {open && <Modal title={`Story của @${open.author.handle}`} close={() => setOpen(null)}>
      <div className="tm-story-frame">
        <PrivatePhoto path={`/v1/stories/${open.id}/photo`} alt={open.caption || 'Ảnh Story du lịch'} />
        {open.caption && <p>{open.caption}</p>}
      </div>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        const thread = await send.run(undefined);
        if (thread) navigate(`/inbox/${thread.id}`);
      }}>
        <label>Trả lời qua tin nhắn<input value={text} onChange={event => setText(event.target.value)} maxLength={4000} required /></label>
        <Message error={send.error} />
        <button className="tm-button tm-primary" disabled={send.pending || !text.trim()}>Gửi trả lời</button>
      </form>
    </Modal>}
    {compose && <Modal title="Tạo Story" close={() => { if (!publish.pending) setCompose(false); }}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        if (await publish.run(undefined)) {
          setCompose(false); setFile(null); setCaption(''); setPublicationId(operationKey()); stories.refresh();
        }
      }}>
        <label>Ảnh<input type="file" accept="image/*" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>
        <label>Chú thích<input value={caption} maxLength={200} onChange={event => setCaption(event.target.value)} /></label>
        <p className="tm-muted">Story hiển thị trong 24 giờ.</p>
        <Message error={publish.error} />
        <button className="tm-button tm-primary" disabled={publish.pending || !file}>Đăng Story</button>
      </form>
    </Modal>}
  </section>;
}
