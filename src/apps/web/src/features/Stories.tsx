import './create-studio.css';
import './story-player.css';
import { StoryEditor } from './StoryEditor';
import { ContentReport } from './ContentReport';
import { blankScene,initialPhoto } from '@/lib/storyScene';
import { storyDeadline } from '@/lib/storyTime';
import { useNearTile } from '@/lib/useNearTile';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useCommunityProfile } from '@/lib/openingProfile';
import { useTranslate } from '@/lib/language';
import { useCallback, useEffect, useLayoutEffect, useId, useImperativeHandle, type Dispatch, type SetStateAction, type Ref, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Users, Ellipsis, Pause, Play, Plus, Send } from 'lucide-react';
import type { z } from 'zod';
import type { capabilities, story } from '@tripmate/api-contract/connection';
import { More, Message, Modal } from '@/components/tripmate/Controls';
import { Avatar } from '@/components/tripmate/Avatar';
import { PrivatePhoto } from '@/components/tripmate/PrivatePhoto';
import { api, type Page, TripMateError, operationKey, useMutation, usePaged, useResource } from '@/lib/api';
import { useUploadSlots } from '@/state/postOutbox';
import { uploadPhoto } from '@/lib/media';
import { useWorkspace } from '@/state/workspace';
import { useSession } from '@/lib/session';

type WireStory = z.infer<typeof story>;
type Story = WireStory & { deadline: number };

async function readStories(path:string, options?:Parameters<typeof api>[1]):Promise<Page<Story>> {
  const started=performance.now();
  const wallTime=Date.now();
  const page=await api<Page<WireStory> & {serverNow?:number}>(path,options);
  const received=performance.now();
  const items=page.items.flatMap(item=>{
    const deadline=storyDeadline(item.expiresAt,page.serverNow,started,wallTime);
    return deadline>received ? [{...item,deadline}] : [];
  });
  return {items,nextCursor:page.nextCursor};
}
const firstStories = (path:string,signal:AbortSignal) => readStories(path,{signal});

type Capabilities = z.infer<typeof capabilities>;
// Public switches need neither an ID token nor a cross-origin auth preflight.
const readCapabilities = (path:string, signal:AbortSignal) =>
  api<Capabilities>(path,{signal,auth:'never'});

type Draft = { text: string; replyId: string; messageId: string };
export function StoryView({ item, manage, index, count, mine, move, draft, update, denied, deleted, paused, pause }: {
  paused: boolean; pause: Dispatch<SetStateAction<boolean>>;
  manage?:()=>void;
  item: Story; index: number; count: number; mine?: boolean;
  move: (step: number) => void; draft?: Draft; update: (draft: Draft) => void; denied: () => void; deleted: (pendingCleanup: boolean) => void;
}) {
  const t = useTranslate();
  const navigate = useNavigate();
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // The viewer stays open but the focused previous/next button can be
    // removed with the previous frame. Keep keyboard navigation in the dialog.
    const dialog = frame.current?.closest('dialog[open]');
    if (dialog && (document.activeElement === document.body || document.activeElement === dialog))
      dialog.querySelector<HTMLElement>('.tm-dialog-header h2')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => { if (preference.matches) pause(true); };
    preference.addEventListener('change', changed);
    return () => preference.removeEventListener('change', changed);
  }, [pause]);
  const [held, hold] = useState(false);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const [visit, setVisit] = useState(0);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState(false);
  const [removing, setRemoving] = useState(false);
  const start = useRef<{x:number;y:number;at:number} | null>(null);
  const withdraw = useMutation(async () => {
    const generation = useSession.getState().generation;
    const path = '/v1/stories/' + item.id;
    try {
      await api(path, { method:'DELETE', generation });
      return 'removed';
    } catch (error) {
      if (!(error instanceof TripMateError) || (error.status < 500 && error.status !== 408)) throw error;
      // Withdrawal and storage cleanup are separate. Read the small portrait
      // once after an ambiguous response, without repeating the deletion.
      try {
        await api<Blob>(path + '/photo', { binary:true, storyPortrait:true, generation });
      } catch (readError) {
        if (readError instanceof TripMateError && [404,410].includes(readError.status)) return 'unavailable';
      }
      throw error;
    }
  });
  const send = useMutation(async () => {
    if (!draft || !ready || document.hidden || item.deadline <= performance.now()) return;
    return api<{ id: string }>(`/v1/stories/${item.id}/reply`, {
      method: 'POST', body: { text: draft.text, operationId: draft.replyId, messageId: draft.messageId },
    });
  });
  const busy = send.pending || withdraw.pending;
  const stopped = paused || !ready || held || hidden || typing || menu || busy || Boolean(draft?.text);
  // A real clock keeps playback independent of animation settings and
  // interruptions. Mounting the next story (or reopening) starts a new clock.
  const remaining=useRef(15000);
  const advance=useRef(move);
  useLayoutEffect(()=>{advance.current=move},[move]);
  useEffect(()=>{
    if(stopped)return;
    const since=performance.now();
    const timer=window.setTimeout(()=>{
      if(!document.hidden && item.deadline>performance.now())advance.current(1);
    },remaining.current);
    return ()=>{
      window.clearTimeout(timer);
      remaining.current=Math.max(0,remaining.current-(performance.now()-since));
    };
  },[stopped,item.deadline]);
  usePageVisibility(background => {
    setHidden(background || item.deadline <= performance.now());
    if (!background) return;
    setVisit(value => value + 1);
    setReady(false);
    setTyping(false);
    hold(false);
    start.current = null;
    setMenu(false);
    setRemoving(false);
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (busy || event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      } else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        if (!event.repeat) pause(value => !value);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [busy, move, item.deadline, pause]);
  return <>
    <div ref={frame} className="tm-story-frame" data-holding={held} onPointerDown={event => {
      if ((event.target as Element).closest('a,button,p') || !event.isPrimary || event.button!==0 || busy) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = {x:event.clientX,y:event.clientY,at:performance.now()};
      hold(true);
    }} onLostPointerCapture={() => { start.current = null; hold(false); }}
    onPointerUp={event => {
      if (!start.current || !event.isPrimary) return;
      const dx = event.clientX - start.current.x;
      const dy = event.clientY - start.current.y;
      const tap=performance.now()-start.current.at<330 && Math.hypot(dx,dy)<12;
      start.current = null;
      hold(false);
      if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.4) move(dx<0 ? 1 : -1);
      else if(tap && !busy && !menu){
        const rect=event.currentTarget.getBoundingClientRect();
        const previous=event.clientX-rect.left<rect.width*.32;
        if(!previous || index>0)move(previous?-1:1);
      }
    }}>
      {!hidden && <PrivatePhoto key={visit} path={`/v1/stories/${item.id}/photo`}
        alt={item.caption || t("Ảnh khoảnh khắc")} onReady={() => setReady(true)} onDenied={denied} retryable />}
      <div className="tm-story-meter" aria-hidden="true">{Array.from({length:count},(_,i)=>i!==index?<i key={i} data-past={i<index}/>:<i key={i}><span style={{'--play':stopped?'paused':'running'} as CSSProperties}
        /></i>)}</div>
      <div className="tm-story-byline">
        <Link to={'/u/'+item.author.handle}>
          <Avatar handle={item.author.handle} name={item.author.displayName}/>
          <strong>{item.author.displayName}</strong><small>@{item.author.handle}</small>
        </Link>
        {count>1 && <small>{index+1}/{count}</small>}
        {mine===false && ready && <ContentReport target={{type:'story',targetId:item.id}} onOpen={()=>pause(true)}/>}
        <button type="button" className="tm-icon-button" aria-label={paused?t("Tiếp tục"):t("Tạm dừng")} onClick={() => pause(!paused)}>
          {paused?<Play size={18}/>:<Pause size={18}/>}
        </button>
        {mine && <button type="button" className="tm-icon-button" aria-label={t("Tùy chọn tin")} aria-expanded={menu}
          onClick={() => { setMenu(!menu); setRemoving(false); }}><Ellipsis size={19}/></button>}
      </div>
      {index>0 && <button type="button" disabled={busy} className="tm-story-prev" aria-label={t("Tin trước")} onClick={() => move(-1)}><ChevronLeft/></button>}
      {index+1<count && <button type="button" disabled={busy} className="tm-story-next" aria-label={t("Tin tiếp theo")} onClick={() => move(1)}><ChevronRight/></button>}
      {ready && item.caption && <p>{item.caption}</p>}
    </div>
    {mine && menu && <div className="tm-actions">
      {manage && <button type="button" className="tm-text-button" disabled={withdraw.pending} onClick={manage}>{t("Sửa bộ nổi bật")}</button>}
      <button type="button" className="tm-text-button tm-danger-action" disabled={withdraw.pending} onClick={async () => {
        if (!removing) return setRemoving(true);
        const result = await withdraw.run(undefined);
        if (result) deleted(result === 'unavailable');
      }}>{removing ? t("Xác nhận xóa tin") : t("Xóa tin")}</button>
      <button type="button" className="tm-text-button" onClick={() => { setRemoving(false); setMenu(false); }}>{t("Giữ lại")}</button>
      <Message error={withdraw.error}/>
    </div>}
    {mine === false && !ready && <div className="tm-story-reply-space" aria-hidden="true" />}
    {mine === false && ready && <form className="tm-story-reply" onSubmit={async event => {
      event.preventDefault();
      const thread = await send.run(undefined);
      if (thread) navigate(`/inbox/${thread.id}`);
    }}>
      <input aria-label={t("Trả lời qua tin nhắn")} placeholder={t("Trả lời qua tin nhắn…")} value={draft?.text ?? ''} disabled={busy}
        onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
        onChange={event => update({text:event.target.value,replyId:operationKey(),messageId:operationKey()})} maxLength={4000} required />
      <button type="submit" className="tm-icon-button" aria-label={t("Gửi trả lời")} disabled={busy || !draft?.text.trim()}><Send size={19}/></button>
      <Message error={send.error} />
    </form>}
  </>;
}

type Recovery = { quickClose?:()=>void; retryFailed?: Ref<() => void>; feedUnavailable?: boolean; profileEntry?:()=>void };

export function StoryStrip(props: Recovery) {
  const generation = useSession(state => state.generation);
  return <StorySession key={generation} {...props} />;
}

function revealStory(strip: HTMLDivElement) {
  const chip = strip.querySelector('.tm-story-chip:focus-visible');
  if (!chip) return;
  const bounds = strip.getBoundingClientRect();
  const rect = chip.getBoundingClientRect();
  if (rect.left < bounds.left || rect.right > bounds.right) {
    strip.scrollLeft += rect.left - bounds.left + (rect.width - bounds.width) / 2;
  }
}

// The navigation rail animates across desktop breakpoints after focus has moved.
function watchStoryWidth(strip: HTMLDivElement | null) {
  if (!strip) return;
  const observer = new ResizeObserver(() => revealStory(strip));
  observer.observe(strip);
  return () => observer.disconnect();
}

// Keep the full strip navigable. The scrolling container clips offscreen
// buttons, so their private photos need no request until scroll or focus.
function StoryChip({ item, count, open, denied }: {
  item: Story; count:number; open: () => void; denied: () => void;
}) {
  const { tile, visible } = useNearTile<HTMLButtonElement>(true);
  return <button ref={tile} data-story-id={item.id} data-story-author={item.author.handle} type="button" className="tm-story-chip"
    title={item.author.displayName} aria-label={item.author.displayName} onClick={open}>
    <span className="tm-story-portrait" data-set={count>1}>
      {count>1 && <i aria-hidden="true" style={{'--segment':360/Math.min(count,12)+'deg'} as CSSProperties}/>}

      {visible && <PrivatePhoto storyPortrait path={`/v1/stories/${item.id}/photo`} alt="" feedPriority="low" onDenied={denied}/>}
      <Avatar handle={item.author.handle} name={item.author.displayName}/>
    </span>
    <span className="tm-story-name">{item.author.displayName}</span>
  </button>;
}

function StorySession({ quickClose, retryFailed, feedUnavailable, profileEntry }: Recovery) {
  const t = useTranslate();
  const session = useSession();
  const capability = useResource<Capabilities>(session.verified ? '/v1/capabilities' : null, readCapabilities);
  const [open, setOpen] = useState<Story | null>(null);
  const [pendingCleanup, setPendingCleanup] = useState<string>();
  // A deliberate pause belongs to this viewing session, not to one slide.
  const [paused, pause] = useState(false);
  const [strip, setStrip] = useState<'hidden' | 'viewer' | 'visible'>(() => globalThis.document?.hidden ? 'hidden' : 'visible');
  // The open viewer reauthorizes its own photo on return. Keep its place
  // and reply draft while dropping every portrait behind it. Re-read the
  // list before showing any chip, including when the viewer expires.
  const [resumeDepth, setResumeDepth] = useState(0);
  // Start this visit's signed read while the public switches are in flight.
  // The server also gates the list. Off, failure or logout drops the entire
  // request and no portrait, caption or profile is shown before confirmation.
  const listEnabled = session.verified && !profileEntry && (capability.loading || capability.data?.stories);
  const stories = usePaged<Story>(listEnabled && (open || strip !== 'hidden') ? '/v1/stories' : null,
    false, resumeDepth, firstStories, undefined, undefined, readStories);
  if (strip === 'viewer' && !open) {
    setStrip('visible');
    setResumeDepth(stories.depth);
    stories.refresh();
  }
  const [compose, setCompose] = useState(false);
  const pickerRequested=useRef(false);
  function startStory(){
    pickerRequested.current=true;
    setCompose(true);
  }
  const bindPicker=useCallback((input:HTMLInputElement|null)=>{
    if(input && pickerRequested.current){
      pickerRequested.current=false;
      input.click();
    }
  },[]);
  const [file, setFile] = useState<File | null>(null);
  const [fileState,setFileState]=useState<'checking'|'invalid'>();
  const photoGeneration=useRef(0);
  const [source,setSource]=useState<HTMLImageElement|null>(null);
  const [scene,changeScene]=useState(blankScene);
  async function choosePhoto(input:HTMLInputElement){
    const candidate=input.files?.[0];
    if(!candidate)return;
    input.value='';
    const generation=++photoGeneration.current;
    setFileState('checking');
    const url=URL.createObjectURL(candidate);
    try{
      // Some native pickers omit the MIME type for WebP. Allow a raster
      // extension in that case and still require the browser to decode it.
      const raster=candidate.type ? candidate.type.startsWith('image/') && candidate.type!=='image/svg+xml'
        : /\.(?:webp|jpe?g|png|avif|gif|heic|heif)$/i.test(candidate.name);
      if(!raster)throw new Error();
      const image=new Image();
      image.src=url;
      await image.decode();
      if(generation!==photoGeneration.current)return;
      setSource(image);
      changeScene(previous=>({...previous,photo:initialPhoto()}));
      setAttempt({id:operationKey()});
      setFile(candidate);
      setFileState(undefined);
    }catch{
      if(generation!==photoGeneration.current)return;
      input.value='';
      setFileState('invalid');
    }finally{URL.revokeObjectURL(url)}
  }
  const [caption, setCaption] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [attempt, setAttempt] = useState(() => ({ id: operationKey() }));
  const publicationId = attempt.id;
  const slots = useUploadSlots();
  const [uploaded, setUploaded] = useState<{ operationId: string; photoId: string }>();
  const formId = useId();
  const pendingPhoto = uploaded?.operationId === publicationId ? uploaded.photoId : undefined;
  function closeComposer(confirmed?: string) {
    slots.finish(confirmed ? [confirmed] : []);
    pickerRequested.current=false;
    setCompose(false);
    quickClose?.();
    photoGeneration.current++;
    setFileState(undefined);
    setFile(null);
    setSource(null);
    changeScene(blankScene());
    setCaption('');
    setUploaded(undefined);
    setAttempt({ id: operationKey() });
    if (uploaded || confirmed) stories.refresh();
  }
  const publish = useMutation(async () => {
    if (!file) return;
    const generation = useSession.getState().generation;
    // A lost response can leave the slot attached. Replay the exact publish
    // command to resolve its receipt without reserving or uploading again.
    const photoId = pendingPhoto ?? await uploadPhoto(file, 'post', publicationId, 0, generation, scene, slots.reserve);
    if (generation !== useSession.getState().generation) return;
    slots.confirm(photoId);
    setUploaded({ operationId: publicationId, photoId });
    await api('/v1/stories', { method: 'POST', generation, body: { operationId: publicationId, photoId, caption, archive:true } });
    return photoId;
  }, attempt);
  const uncertain = !!pendingPhoto && !!publish.error &&
    (!(publish.error instanceof TripMateError) || publish.error.status >= 500 || publish.error.status === 408);
  const locked = publish.pending || uncertain;
  const refresh = stories.refresh;
  const [now, tick] = useState(() => performance.now());
  const [unavailable, setUnavailable] = useState<Set<string>>(() => new Set());
  // Keep each author's stories together even when other people posted in
  // between. The API returns recent first; play a person's set oldest first.
  const authors=new Map<string,Story[]>();
  for(const item of capability.data?.stories ? stories.items : []){
    if(item.deadline<=now || unavailable.has(item.id))continue;
    const queue=authors.get(item.author.handle);
    if(queue)queue.push(item);
    else authors.set(item.author.handle,[item]);
  }
  const sequences=[...authors.values()].map(queue=>queue.sort((a,b)=>a.expiresAt-b.expiresAt));
  const live=sequences.flat();
  function hideStory(id: string) {
    setUnavailable(previous => new Set(previous).add(id));
  }
  const index = live.findIndex(item => item.id === open?.id);
  const rail = useRef<HTMLDivElement | null>(null);
  const watchRail = useCallback((node: HTMLDivElement | null) => {
    rail.current = node;
    const stop = watchStoryWidth(node);
    return () => {
      stop?.();
      rail.current = null;
    };
  }, []);
  const anchor = useRef<{ id: string; offset: number; focus: boolean } | null>(null);
  usePageVisibility(background => {
    const row = rail.current;
    // Remember only how far the reader got. Replay from page one with
    // new cursors, never a cursor or a grant from before suspension.
    if (background && !open && !stories.loading && stories.data) setResumeDepth(stories.depth);
    if (background && row && strip === 'visible' && !stories.loading) {
      const chips = Array.from(row.querySelectorAll<HTMLButtonElement>('[data-story-id]'));
      const selected = chips.find(chip => open ? chip.dataset.storyAuthor===open.author.handle : chip === document.activeElement);
      const left = row.getBoundingClientRect().left;
      const chip = selected ?? chips.find(el => el.getBoundingClientRect().right > left);
      anchor.current = chip && chip.dataset.storyId ? {
        id: chip.dataset.storyId, offset: chip.getBoundingClientRect().left - left, focus: !!selected,
      } : null;
    }
    setStrip(background ? 'hidden' : open ? 'viewer' : 'visible');
    if (!background) {
      tick(performance.now());
      if (open && open.deadline <= performance.now()) setOpen(null);
    }
  });
  // Only restore a button from the new authorized page. Never override
  // another control the reader has focused while the list was loading.
  useLayoutEffect(() => {
    const saved = anchor.current;
    const row = rail.current;
    if (!saved || strip !== 'visible' || !stories.data) return;
    anchor.current = null;
    if (!row) return;
    const target = Array.from(row.querySelectorAll<HTMLButtonElement>('[data-story-id]'))
      .find(el => el.dataset.storyId === saved.id);
    if (!target) return;
    // WebKit can move focus to the containing main when Retry disappears.
    const active = document.activeElement;
    if (saved.focus && (active === document.body || active === row.closest('main'))) {
      target.focus({ preventScroll: true });
    }
    row.scrollLeft += target.getBoundingClientRect().left - row.getBoundingClientRect().left - saved.offset;
  }, [strip, stories.data]);
  const expires = Math.min(...live.map(item => item.deadline));
  useEffect(() => {
    if (!Number.isFinite(expires)) return;
    let timer: number;
    const expire = () => {
      const current = performance.now();
      if (current < expires) {
        timer = window.setTimeout(expire, Math.ceil(expires - current));
        return;
      }
      tick(current);
      if (open && open.deadline <= current) setOpen(null);
    };
    timer = window.setTimeout(expire, Math.max(0, expires - performance.now()+1));
    return () => clearTimeout(timer);
  }, [expires, open]);
  // On a profile this is only the create button. The feed avatar and viewer are absent.
  const account = useCommunityProfile(!profileEntry && !!capability.data?.stories);
  // A feed retry must not remount the viewer or replay any writes.
  const retryable = (error?: Error) => error instanceof TripMateError && error.status === 503;
  useImperativeHandle(retryFailed, () => () => {
    if (retryable(capability.error)) capability.refresh();
    if (retryable(stories.error)) stories.refresh();
    if (retryable(account.error)) account.refresh();
  });
  // Reserve the row before either request completes, without retaining any author data.
  const waiting = strip !== 'visible' || capability.loading || stories.loading;
  const lastLayout = useWorkspace(state => state.storyLayout);
  const layout = !capability.data?.stories ? 'hidden'
    : live.length || stories.cursor || stories.error ? 'row'
    : capability.data.media ? 'create' : 'hidden';
  useEffect(() => {
    // Keep only the footprint on Back. Never use it to grant access or recover content.
    if (!profileEntry && !waiting && session.verified && !capability.error && !stories.error && layout !== lastLayout) {
      useWorkspace.getState().update('storyLayout', layout);
    }
  }, [waiting, session.verified, capability.error, stories.error, layout, lastLayout, profileEntry]);
  const combined = feedUnavailable && retryable(stories.error);
  const planned: NonNullable<typeof lastLayout> = combined && !live.length ? (capability.data?.media ? 'create' : 'hidden')
    : waiting ? lastLayout ?? 'create' : layout;
  // If Story availability resolves during a press below the strip, keep
  // only its placeholder geometry until release. Never pin author data.
  const [press, setPress] = useState<{ id: number; layout: typeof planned } | null>(null);
  useLayoutEffect(() => {
    if (press) {
      const release = () => setPress(null);
      const end = (event: PointerEvent) => {
        if (event.pointerId === press.id) release();
      };
      window.addEventListener('pointerup', end, true);
      window.addEventListener('pointercancel', end, true);
      window.addEventListener('blur', release);
      return () => {
        window.removeEventListener('pointerup', end, true);
        window.removeEventListener('pointercancel', end, true);
        window.removeEventListener('blur', release);
      };
    }
    if (!waiting || strip !== 'visible') return;
    const start = (event: PointerEvent) => {
      if (event.isPrimary && event.button === 0 && event.target instanceof Element &&
        event.target.closest('.tm-community .tm-feed') && !event.target.closest('.tm-story-row')) {
        setPress({ id: event.pointerId, layout: planned });
      }
    };
    window.addEventListener('pointerdown', start, true);
    return () => window.removeEventListener('pointerdown', start, true);
  }, [press, waiting, strip, planned]);
  const footprint = press?.layout ?? planned;
  if (footprint === 'hidden' && quickClose && !capability.loading) return <Modal title={t('Khoảnh khắc')} close={quickClose}><p>{t('Hiện chưa thể tạo tin. Vui lòng thử lại sau.')}</p></Modal>;
  if (footprint === 'hidden') return null;
  const compact = footprint === 'create';
  const canCreate = !press && capability.data?.stories && capability.data.media;
  return <>{profileEntry ? canCreate && <button type="button" className="tm-moment-chip" onClick={startStory}>
    <span><Plus size={23}/></span>{t("Tạo tin")}</button> :
    <section aria-label={t("Khoảnh khắc 24 giờ")} className="tm-stack tm-story-row"
    data-compact={compact} aria-busy={waiting || !!press}>
    <div className="tm-story-strip" ref={watchRail} onFocus={event => revealStory(event.currentTarget)}>
      {canCreate && <button className="tm-new-story" aria-label={t("Tạo tin")} type="button" onClick={startStory}>
        <span className="tm-story-self" aria-hidden="true">
          {account.data?.profile && <Avatar handle={account.data.profile.handle} name={account.data.profile.displayName}/>}
          <Plus size={17} />
        </span>
        {t("Tạo tin")}</button>}
      {compact && !canCreate && <button type="button" disabled className="tm-story-reserve" aria-hidden="true"><Plus size={17}/>{t('Tạo tin')}</button>}
      {(waiting || press) && !compact && <div className="tm-story-wait" aria-hidden="true">
        {Array.from({length: 10}, (_, i) => <span key={i} />)}
      </div>}
      {!press && strip === 'visible' && sequences.map(([item,...rest]) => <StoryChip key={item.id} item={item} count={1+rest.length}
        denied={() => hideStory(item.id)}
        open={() => {
          if (performance.now() >= item.deadline) return stories.refresh();
          pause(matchMedia('(prefers-reduced-motion: reduce)').matches);
          setOpen(item);
        }} />)}
      {!press && strip === 'visible' && <More cursor={stories.cursor} pending={stories.more.pending} onMore={() => void stories.more.run(undefined)} />}
    </div>
    {capability.data?.stories && !press && !combined && <Message error={stories.error} retry={stories.refresh} />}
    {open && unavailable.has(open.id) && <Modal title={t("Khoảnh khắc")} close={() => setOpen(null)}>
      <p role="status">{pendingCleanup === open.id
        ? t("Tin không còn hiển thị. Chưa xác nhận xóa tệp ảnh.")
        : t("Tin này không còn khả dụng.")}</p>
    </Modal>}
    {open && index >= 0 && <Modal className="tm-story-viewer" title={`${t('Tin của')} @${open.author.handle}`} close={() => setOpen(null)}>
      <StoryView key={open.id} paused={paused} pause={pause} item={open} index={index} count={live.length}
        mine={account.data?.profile ? open.author.handle === account.data.profile.handle : undefined}
        draft={drafts[open.id]} update={draft => setDrafts(previous => ({...previous,[open.id]:draft}))}
        denied={() => hideStory(open.id)}
        deleted={uncertain => {
          if (uncertain) {
            setPendingCleanup(open.id);
            hideStory(open.id);
          } else setOpen(current => current?.id === open.id ? null : current);
          refresh();
        }}
        move={step => { if (index+step < 0) return;
          const target = live[index+step];
          setOpen(target && target.deadline > performance.now() ? target : null); }} />
    </Modal>}
    </section>}
    {(compose || (quickClose && canCreate)) && <Modal title={t("Tạo tin")} className="tm-story-compose" sheet busy={publish.pending} close={() => closeComposer()}
      footer={<>
        {!uncertain && <p className="tm-story-audience" id={formId+'-audience'}>
          <Users size={18} aria-hidden="true"/><span><strong>{t("Tất cả thành viên TripMate")} · {t("24 giờ")}</strong><span>{t("Sau đó lưu vào kho riêng")}</span></span>
        </p>}
        {uncertain && <p role="alert">{t("Chưa xác nhận được tin. Thử lại với cùng ảnh và chú thích để tránh đăng trùng.")}</p>}
        <button form={formId} type="submit" className="tm-button tm-primary" aria-describedby={uncertain?undefined:formId+'-audience'} disabled={publish.pending || !file || fileState==='checking'}>
          {publish.pending ? t("Đang đăng ảnh…") : uncertain ? t("Thử lại") : t("Đăng tin")}
        </button>
      </>}>
      <form id={formId} className="tm-form tm-story-studio" data-loaded={!!file} onSubmit={async event => {
        event.preventDefault();
        if(!file || fileState==='checking' || publish.pending)return;
        const confirmed = await publish.run(undefined);
        if (confirmed) { closeComposer(confirmed); profileEntry?.(); }
      }}>
        {fileState && <small role={fileState==='invalid'?'alert':'status'}>
          {t(fileState==='invalid'?'Không đọc được ảnh. Hãy chọn ảnh khác từ thiết bị.':'Đang kiểm tra ảnh…')}
        </small>}
        <StoryEditor key={source?.src} image={source} scene={scene} locked={locked} pick={bindPicker}
          choose={input=>void choosePhoto(input)} caption={caption}
          describe={value=>{setCaption(value);setAttempt({id:operationKey()})}}
          edit={next=>{changeScene(next);if(publish.error || uploaded)setAttempt({id:operationKey()})}}/>
        {!uncertain && <Message error={publish.error} />}
      </form>
    </Modal>}
  </>;
}
