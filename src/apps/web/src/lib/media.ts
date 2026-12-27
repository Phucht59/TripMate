import type {StoryScene} from './storyScene';
import { api, TripMateError } from './api';
import { useSession } from './session';

import { preparePhoto, prepareStory } from './photoCodec';
export { webp } from './photoCodec';

export async function uploadPhoto(file: File, scope: 'post' | 'trip', targetId: string, index: number,
  generation = useSession.getState().generation, storyFocus?: number | StoryScene, onReserved?: (id: string, slot: number) => void, inspect?: (hash:string)=>void) {
  const blob = await (storyFocus === undefined ? preparePhoto(file) : prepareStory(file, storyFocus));
  const ticket = await reserve(blob, scope, targetId, index, generation,undefined,undefined,inspect);
  onReserved?.(ticket.id, ticket.slot);
  return send(blob, ticket, generation);
}

// Decode one original at a time. Only the small, encoded WebPs overlap in flight.
// A retry must use the same operation and slot even if PUTs finish out of order.
export async function uploadPostPhotos(files: File[], operation: string, generation: number, progress: (done: number) => void, signal?: AbortSignal, reserved?: (id: string, uncertain?: boolean) => Promise<void>,
  confirmed = new Map<number,string>(), bookingChanged?: (index: number, active: boolean) => Promise<void>,
  stage?: (index:number,state:'prepare'|'send'|'done')=>void) {
  const ids: string[] = [];
  // Let the next signed URLs arrive while earlier PUTs are in flight.
  // Separate limits keep the shared quota document and the uplink bounded.
  const booking = new Set<Promise<void>>();
  const sending = new Set<Promise<void>>();
  // Only the caller's current attempt owns this map. Never infer a
  // completed PUT from a reservation or an interrupted request.
  let done = confirmed.size;
  let failure: { reason: unknown } | undefined;
  function fail(reason: unknown) { failure ??= { reason }; }
  try {
    for (const [index, file] of files.entries()) {
      signal?.throwIfAborted();
      const previous = confirmed.get(index);
      if (previous) {
        ids[index] = previous;
        continue;
      }
      if (booking.size === 3) await Promise.race(booking);
      if (failure) break;
      signal?.throwIfAborted();
      stage?.(index,'prepare');
      const blob = await preparePhoto(file);
      if (failure) break;
      const book = async () => {
        await bookingChanged?.(index, true);
        signal?.throwIfAborted();
        return reserve(blob, 'post', operation, index, generation, signal, reserved);
      };
      const task = book()
        .then(async ticket => {
          await reserved?.(ticket.id);
          signal?.throwIfAborted();
          while (sending.size >= 3) await Promise.race(sending);
          if (failure && ticket.uploadUrl) return;
          stage?.(index,'send');
          const job = sendPostSlot(blob, ticket, generation, operation, index, signal)
            .then(id => { confirmed.set(index,id); ids[index] = id; stage?.(index,'done'); progress(++done); })
            .catch(fail)
            .finally(() => sending.delete(job));
          sending.add(job);
        })
        .catch(fail)
        .finally(() => bookingChanged?.(index, false))
        .finally(() => booking.delete(task));
      booking.add(task);
    }
  } catch (error) {
    fail(error);
  }
  // Drain every active request before a retry can reuse its slot.
  await Promise.all(booking);
  await Promise.all(sending);
  if (failure) throw failure.reason;
  return ids;
}

type Ticket = { id: string; uploadUrl: string | null };
// Mirrors writeKey(uid, 'post:<operation>:<index>') in the upload-intent
// handler. Only for cleanup after explicit dismissal, never proof of a PUT.
export async function postSlotId(uid: string, operation: string, index: number) {
  const input = new TextEncoder().encode(JSON.stringify([uid, `post:${operation}:${index}`]));
  const hash = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(hash, 0, 16), value => value.toString(16).padStart(2, '0')).join('');
}

export async function uploadConfirmation(file:File,tripId:string,intent:string,generation:number){
  const blob=await preparePhoto(file);
  const ticket=await reserve(blob,'booking',tripId,0,generation,undefined,undefined,undefined,intent);
  return send(blob,ticket,generation);
}

async function reserve(blob: Blob, scope: 'post' | 'trip' | 'booking', targetId: string, index: number, generation: number,
  signal?: AbortSignal, uncertain?: (id: string, lost: boolean) => Promise<void>, inspect?: (hash:string)=>void, bookingIntent?:string) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const sha256 = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('');
  inspect?.(sha256);
  for (let slot = index; slot < (scope === 'trip' ? 20 : index + 1); slot++) {
    let dispatchedBy: string | undefined;
    try {
      // Prevent a new reservation after cancellation, including token refresh.
      // If already sent, keep the bounded response so we can retire its ID.
      const ticket = await api<Ticket>('/v1/media/upload-intent', {
        method: 'POST', generation, beforeSend: signal,
        onDispatch: uncertain ? actor => { dispatchedBy = actor; } : undefined, body: { scope, targetId, bookingIntent, index: slot, bytes: blob.size, mime: 'image/webp', sha256 },
      });
      return { ...ticket, slot };
    } catch (error) {
      if (scope === 'post' && uncertain && dispatchedBy && generation === useSession.getState().generation &&
          (!(error instanceof TripMateError) || error.status >= 500 || error.status === 408)) {
        // A dropped response may follow a committed reservation. Track its
        // stable ID without requesting another ticket or sending any bytes.
        await uncertain(await postSlotId(dispatchedBy, targetId, slot), true);
      }
      if (scope !== 'trip' || !(error instanceof TripMateError) || error.status !== 409) throw error;
    }
  }
  throw new Error('Chuyến đi đã đạt giới hạn 20 ảnh.');
}

// A mobile connection may drop after Storage accepted the bytes. Renew
// the same slot once so the server checks its hash before another PUT.
async function sendPostSlot(blob: Blob, ticket: Ticket, generation: number, operation: string, index: number, signal?: AbortSignal) {
  try {
    return await send(blob,ticket,generation,signal);
  } catch (error) {
    if (signal?.aborted || useSession.getState().generation !== generation ||
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      !(error instanceof TypeError || error instanceof DOMException && error.name === 'TimeoutError' ||
        error instanceof TemporaryUploadError)) throw error;
    await new Promise(resolve => setTimeout(resolve,500));
    signal?.throwIfAborted();
    const checked = await reserve(blob,'post',operation,index,generation,signal);
    return send(blob,checked,generation,signal);
  }
}

class TemporaryUploadError extends Error {}

async function send(blob: Blob, ticket: Ticket, generation: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
  const { id, uploadUrl } = ticket;
  if (uploadUrl) {
    const result = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/webp' }, body: blob, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(20_000) });
    if (result.status >= 500 || result.status === 408) throw new TemporaryUploadError('Chưa tải được ảnh. Thử lại sau ít phút.');
    if (!result.ok) throw new Error('Ảnh tải lên chưa hoàn tất. Hãy thử lại với cùng ảnh.');
  }
  return id;
}
