import {readEstimate} from '@/lib/postEstimate';
import { useRef } from 'react';
import { api, TripMateError } from '@/lib/api';
import { postSlotId, uploadPostPhotos } from '@/lib/media';
import { prepareDraftPhotos } from '@/lib/photoCodec';
import { useSession } from '@/lib/session';
import { clearDrafts, outgoing, outgoingReceipt, pendingRetirements, queueRetirements, putDraft, rememberSlots, requirePhotoRepair, completeRetirement } from './postDrafts';
import { useWorkspace, type PhotoJob, type PostDraft } from './workspace';

const workspace = useWorkspace.getState;
let running: AbortController | undefined;
const cancelled = new DOMException('Post cancelled', 'AbortError');
let recent: { generation: number; expires: number; images: Map<string, File> } | undefined;

// Only the author's latest confirmed post. The detail query still has to return
// its media IDs to this session before the viewer can use these bytes.
export function forgetPublishedPhoto(path: string, generation: number) {
  if (recent?.generation === generation) recent.images.delete(path);
}

export function justPublished(path: string, generation: number) {
  if (recent && recent.generation === generation && recent.expires > Date.now()) return recent.images.get(path);
}

useWorkspace.subscribe((next, previous) => {
  if (next.actor !== previous.actor) {
    running?.abort();
    recent = undefined;
  }
});
useSession.subscribe((next, previous) => {
  if (next.generation !== previous.generation) {
    running?.abort();
    recent = undefined;
    const state = workspace();
    if (state.outbox.length) state.update('outbox',state.outbox.map(job =>
      job.state === 'sent' ? job : {...job,state:'paused',partial:undefined,done:job.mediaIds?.length ?? 0}));
  }
});

function update(key: string, patch: Partial<PhotoJob>) {
  const state = workspace();
  state.update('outbox', state.outbox.map(job => job.post.operationId === key ? {...job,...patch} : job));
}

const retiring = new Set<string>();
async function removeSlots(actor: string, generation: number, ids: string[]) {
  for (const id of ids) {
    const session = useSession.getState();
    if (generation !== session.generation || !session.verified || session.user?.uid !== actor || workspace().actor !== actor) return;
    const key = generation + ':' + id;
    if (retiring.has(key)) continue;
    retiring.add(key);
    let terminal = false;
    try {
      try {
        await api('/v1/media/' + encodeURIComponent(id), {method:'DELETE',generation});
      } catch (error) {
        // A published slot is protected even when the original POST response
        // was lost. Only retry temporary failures on a later visit or reconnect.
        if (!(error instanceof TripMateError) || ![403,404,409,410].includes(error.status)) return;
        // A cancellation can reach the API before the reservation commits.
        // Only uncertain entries have a deferred check after the ticket window.
        terminal = error.status !== 404;
      }
      await completeRetirement(actor,id,terminal).catch(() => {});
    } finally {
      retiring.delete(key);
    }
  }
}

// The composer owns only the slots it reserved. On explicit close, also
// retire abandoned uploads from previous selections. A committed attachment
// is protected by the server even when its response was lost.
export function useUploadSlots() {
  const slots = useRef(new Map<string, boolean>());
  const actor = useSession(state => state.user?.uid);
  const generation = useSession(state => state.generation);
  return {
    reserve(id: string) { slots.current.set(id, false); },
    confirm(id: string) {
      if (slots.current.has(id)) slots.current.set(id, true);
    },
    finish(kept: string[] = []) {
      const abandoned = [...slots.current.keys()].filter(id => !kept.includes(id));
      // An interrupted PUT may arrive after DELETE. Check just these IDs
      // once more after their signed upload window, as for post drafts.
      const uncertain = new Set(abandoned.filter(id => !slots.current.get(id)));
      slots.current.clear();
      if (!abandoned.length || !actor || generation !== useSession.getState().generation || actor !== workspace().actor) return;
      void queueRetirements(actor, abandoned, uncertain).catch(() => {}).then(() => removeSlots(actor, generation, abandoned));
    },
  };
}

// Mount and reconnect can observe the same pending list before its
// deletion commits. Share the entire scan, scoped to this login only.
let cleanup: { generation: number; actor: string; task: Promise<void> } | undefined;
export async function resumeCleanup() {
  const {user, generation, verified} = useSession.getState();
  if (!verified || !user || workspace().actor !== user.uid || !navigator.onLine) return;
  if (cleanup?.generation === generation && cleanup.actor === user.uid) return cleanup.task;
  const task = pendingRetirements(user.uid)
    .then(ids => removeSlots(user.uid, generation, ids), () => {})
    .finally(() => {
      if (cleanup?.task === task) cleanup = undefined;
    });
  cleanup = {generation, actor:user.uid, task};
  return task;
}

function forgetJob(key: string) {
  const state = workspace();
  state.update('outbox', state.outbox.filter(item => item.post.operationId !== key));
}

// Never queue a delayed user action behind another tab's upload. Without
// Web Locks the durable receipt still guards against completed actions.
async function withPostLock(key: string, action: () => Promise<void>, current: () => boolean) {
  try {
    if (!navigator.locks) return await action();
    await navigator.locks.request('tripmate-post:' + key, { ifAvailable: true }, async lock => {
      if (!current()) return;
      if (lock) await action();
      else update(key, {state:'failed', reason:'Bài đang được xử lý ở tab khác'});
    });
  } catch {
    if (current()) update(key, {state:'failed', reason:'Chưa kiểm tra được bài chờ'});
  }
}

export function dismiss(key: string) {
  const state = workspace();
  const job = state.outbox.find(job => job.post.operationId === key);
  if (!job || job.state === 'publishing' || job.state === 'checking') return;
  const actor = state.actor;
  const {generation} = useSession.getState();
  if (actor && job.saved && !job.id && job.state !== 'uploading') {
    const current = () => workspace().actor === actor && useSession.getState().generation === generation;
    update(key, {state:'checking'});
    void withPostLock(key, async () => {
      const receipt = await outgoingReceipt(actor, key);
      if (!current()) return;
      if (receipt) await discardFiles(actor, generation, {...job, mediaIds:receipt.mediaIds});
      if (current()) forgetJob(key);
    }, current);
    return;
  }
  if (job.state === 'uploading') {
    running?.abort(cancelled);
    running = undefined;
    queueMicrotask(() => void pump());
  }
  forgetJob(key);
  if (actor && !job.id) void discardFiles(actor, generation, job).catch(() => {});
}

async function discardFiles(actor: string, generation: number, job: PhotoJob) {
  const scope = outgoing(job.post.operationId);
  const slots = [...new Set(job.mediaIds ?? job.reserved)];
  const confirmed = new Set(job.mediaIds ?? job.partial?.values());
  const uncertain = slots.filter(id => !confirmed.has(id));
  try {
    await clearDrafts(actor, scope, slots, uncertain).catch(() => clearDrafts(actor, scope));
  } finally {
    // Quota or storage denial must not skip the live cleanup attempt.
    void removeSlots(actor, generation, slots);
  }
}

// A blocked transfer must not prevent the next submission from reaching
// IndexedDB. Reuse its checkpoint if the uploader catches up during encoding.
const checkpoints = new WeakMap<PostDraft, { generation: number; task: Promise<PostDraft> }>();
function checkpoint(job: PhotoJob, actor: string, generation: number) {
  const { post } = job;
  const pending = checkpoints.get(post);
  if (pending?.generation === generation) return pending.task;
  const current = () => actor === workspace().actor && generation === useSession.getState().generation &&
    workspace().outbox.some(item => item.post === post && (item.state === 'queued' || item.state === 'uploading'));
  const task = (async () => {
    const files = await prepareDraftPhotos(post.files);
    const snapshot = {...post, files};
    if (current()) {
      const saved = await putDraft(actor, outgoing(post.operationId), snapshot, current, undefined, job.draftScope, job.queuedAt)
        .then(() => true, () => false);
      if (current()) update(post.operationId, {post:snapshot, saved});
    }
    return snapshot;
  })().finally(() => {
    if (checkpoints.get(post)?.task === task) checkpoints.delete(post);
  });
  checkpoints.set(post, {generation, task});
  return task;
}

export function enqueue(post: PostDraft, draftScope?: string) {
  const state = workspace();
  if (state.outbox.some(item => item.post.operationId === post.operationId)) return;
  const job: PhotoJob = {post, draftScope, queuedAt: Date.now(), state:'queued', done:0};
  state.update('outbox', [...state.outbox, job]);
  setTimeout(() => {
    void pump();
    const { actor, outbox } = workspace();
    const { user, generation, verified } = useSession.getState();
    if (actor && verified && user?.uid === actor && outbox.includes(job)) {
      // The active job has already transitioned to uploading. Only a
      // still-queued submission needs independent local preparation.
      void checkpoint(job, actor, generation).catch(() => {
        if (workspace().outbox.includes(job)) update(post.operationId, {saved:false});
      });
    }
  }, 0);
}

export function retry(key: string) {
  const job = workspace().outbox.find(item => item.post.operationId === key);
  if (job && (job.state === 'failed' || job.state === 'paused')) {
    update(key, {state:'queued',reason:undefined,done:job.mediaIds?.length ?? job.partial?.size ?? 0});
    void pump();
  }
}

async function pump() {
  const { actor, outbox } = workspace();
  const { user, generation, verified } = useSession.getState();
  const job = outbox.find(item => item.state === 'queued');
  if (running || !job || !actor || !verified || actor !== user?.uid) return;
  running = new AbortController();
  const { signal } = running;
  const current = () => !signal.aborted && generation === useSession.getState().generation && actor === workspace().actor;
  const key = job.post.operationId;
  update(key, {state:'checking'});
  try {
    await withPostLock(key, async () => {
      let next = job;
      if (job.saved) {
        const receipt = await outgoingReceipt(actor, key);
        if (!current()) return;
        if (!receipt) return forgetJob(key);
        next = {...job, mediaIds:receipt.mediaIds};
        update(key, {mediaIds:receipt.mediaIds});
      }
      if (current()) await upload(next, actor, generation, signal, current);
    }, current);
  } finally {
    // A later job may already own the uploader while old tickets drain.
    if (running?.signal === signal) {
      running = undefined;
      void pump();
    }
  }
}

async function upload(job: PhotoJob, actor: string, generation: number, signal: AbortSignal, current: () => boolean) {
  const { post } = job;
  const key = post.operationId;
  const scope = outgoing(key);
  let submitted: string[] | undefined;
  update(key, {state:'uploading'});
  try {
    // Checkpoint and transfer overlap. The encoder shares pending work per File.
    const reserved = new Set(job.reserved);
    const confirmed = new Map(job.partial);
    // Before a request can outlive this document, checkpoint its stable ID.
    // Provisional IDs belong only to recovery, not to the live dismiss path
    // which waits for late replies. Serialize snapshots to avoid lost slots.
    const booking = new Map<number, string>();
    let savedSlots = Promise.resolve();
    let slotWriteFailed = !!job.slotsUnsaved;
    const checkpointSlots = () => {
      const ids = [...new Set([...reserved, ...booking.values()])];
      savedSlots = savedSlots.then(() => rememberSlots(actor, scope, ids, current))
        .then(() => false, () => true)
        .then(failed => {
          if (current() && slotWriteFailed !== failed) update(key, {slotsUnsaved:failed});
          slotWriteFailed = failed;
        });
      return savedSlots;
    };
    const bookingChanged = async (index: number, active: boolean) => {
      if (active) {
        const id = await postSlotId(actor, key, index);
        if (!current()) return;
        if (reserved.has(id)) {
          if (slotWriteFailed) await checkpointSlots();
          return;
        }
        booking.set(index, id);
      } else {
        const id = booking.get(index);
        booking.delete(index);
        if (!id || reserved.has(id)) return;
        if (!current()) {
          // A changed session suppresses ambiguous callbacks. Keep its
          // deferred ID until the original actor can check it.
          if (signal.reason === cancelled && generation === useSession.getState().generation && actor === workspace().actor) {
            await completeRetirement(actor,id,true).catch(() => {});
          }
          return;
        }
      }
      await checkpointSlots();
    };
    const stages:NonNullable<PhotoJob['stages']> = post.files.map((_,i)=>confirmed.has(i)?'done':'wait');
    const transfer = () => uploadPostPhotos(post.files, key, generation, done => {
      if (current()) update(key, {done});
    }, signal, async (id, lost) => {
      if (reserved.has(id)) return;
      if (!current()) {
        // A pause on account change is resumable. Only explicit dismissal
        // owns cleanup of reservations acknowledged after that dismissal.
        if (signal.reason === cancelled) {
          reserved.add(id);
          await queueRetirements(actor, [id], lost ? new Set([id]) : undefined).catch(() => {});
          await removeSlots(actor, generation, [id]);
        }
        return;
      }
      reserved.add(id);
      update(key, {reserved:[...reserved]});
      if (![...booking.values()].includes(id)) await checkpointSlots();
    }, confirmed, bookingChanged, (index,state)=>{
      stages[index]=state;
      if (current()) update(key,{stages:[...stages]});
    });
    // Drain both paths before enabling retry to prevent stale writes.
    const [copy, sent] = await Promise.allSettled([
      job.saved ? Promise.resolve(post) : checkpoint(job, actor, generation),
      job.mediaIds ? Promise.resolve(job.mediaIds) : transfer()
    ]);
    if (!current()) return;
    // Retry a failed slot write separately from the much larger photo draft.
    if (slotWriteFailed) {
      await checkpointSlots();
      if (!current()) return;
    }
    if (sent.status === 'rejected') update(key,{partial:confirmed});
    if (copy.status === 'rejected') throw copy.reason;
    if (sent.status === 'rejected') throw sent.reason;
    const mediaIds = sent.value;
    update(key,{state:'publishing',mediaIds,partial:undefined});
    // A lost POST response must replay the exact body, never reopen attached slots.
    if (!job.mediaIds) {
      const saved = await putDraft(actor,scope,copy.value,current,mediaIds,job.draftScope,job.queuedAt).then(() => true, () => false);
      if (!current()) return;
      update(key,{saved});
      if (!saved && (post.baseKey || post.photoKey) && job.draftScope) {
        update(key,{mediaIds:undefined});
        throw new Error('Draft checkpoint unavailable');
      }
    }
    const descriptions = post.files.map((_, i) => post.photoDescriptions?.[i]?.trim() ?? '');
    submitted = mediaIds;
    const { id } = await api<{id:string}>('/v1/community', {
      method:'POST', generation, signal, body:{
        operationId:key, kind:'photo',distribute:post.distribute,lockCover:post.lockCover, sequence:post.purpose?undefined:post.sequence, experience:post.experience, estimate:readEstimate(post.costDraft), purpose:post.purpose, sharedVisit:post.sharedVisit, body:post.body, location:post.location.trim() || undefined,
        albumTripId:post.albumTripId || undefined, groupId:post.groupId || undefined,
        visibility:post.groupId ? 'private' : post.visibility, placeIds:post.placeIds, guideId:null, mediaIds,
        ...(descriptions.some(Boolean) && { photoDescriptions: descriptions }),
      }
    });
    if (!current()) return;
    recent = {generation,expires:Date.now()+120_000,images:new Map(mediaIds.map((media,i) =>
      ['/v1/posts/'+id+'/media/'+media, copy.value.files[i]]))};
    setTimeout(() => { if (recent && recent.expires <= Date.now()) recent = undefined; },120_100);
    update(key, {state:'sent',id});
    window.dispatchEvent(new CustomEvent('tripmate:photo-published',{detail:post.groupId}));
    await clearDrafts(actor,scope).catch(() => {});
    setTimeout(() => {
      if (current() && workspace().outbox.some(item => item.post.operationId === key && item.state === 'sent')) dismiss(key);
    }, 12_000);
  } catch (error) {
    if (current()) {
      // Only an explicit pre-commit missing asset allows another upload.
      // Timeouts and lost replies must replay the exact published payload.
      if (error instanceof TripMateError && (
        (error.status === 404 && error.code === 'media-missing') ||
        (error.status === 422 && error.code === 'media-unavailable')
      )) {
        if (submitted) {
          const persisted = await requirePhotoRepair(actor, key, submitted, current).then(() => true, () => false);
          if (!current()) return;
          if (!persisted) update(key, {saved:false});
        }
        update(key,{mediaIds:undefined,partial:undefined,done:0});
      }
      const reason = error instanceof TripMateError && error.code === 'media-missing'
        ? 'Còn thiếu ảnh. Thử lại để gửi tiếp.'
        : error instanceof TripMateError && error.status < 500 ? error.message :
        navigator.onLine ? 'Chưa xác nhận được bài' : 'Mất kết nối';
      update(key,{state:'failed',reason});
    }
  }
}
