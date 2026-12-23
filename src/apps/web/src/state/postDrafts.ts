import type { PostDraft } from './workspace';

type Snapshot = { queuedAt?: number; actor: string; scope: string; expires: number; post: Omit<PostDraft, 'files'>; mediaIds?: string[]; images: ArrayBuffer[] };
type Reservation = { actor: string; scope: string; expires: number; reserved: string[] };
const name = 'tripmate-posts';
const reservationScope = (scope: string) => 'reserved:' + scope;

// Keep the small list of allocated IDs separate so each PUT does not
// rewrite the entire photo draft. Never store a signed upload URL.
export function rememberSlots(actor: string, scope: string, reserved: string[], current: () => boolean) {
  return transaction(store => {
    if (!current()) throw new DOMException('Session changed', 'AbortError');
    return store.put({actor, scope: reservationScope(scope), reserved, expires: Date.now()+86400000} satisfies Reservation);
  });
}

async function transaction<T>(action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      const posts = request.result.createObjectStore('drafts', { keyPath: ['actor','scope'] });
      posts.createIndex('expires', 'expires');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<T>((resolve,reject) => {
      const tx = db.transaction('drafts','readwrite');
      tx.onabort = () => reject(tx.error ?? new DOMException('Draft transaction aborted','AbortError'));
      const request = action(tx.objectStore('drafts'));
      tx.oncomplete = () => resolve(request.result);
    });
  } finally { db.close(); }
}

const range = (actor:string) => IDBKeyRange.bound([actor], [actor, []]);

type Retirement = { actor: string; scope: string; expires: number; mediaId: string; verifyAfter?: number; deferred?: boolean };
const retirement = (id: string) => 'retire:' + id;

export async function pendingRetirements(actor: string) {
  const rows = await transaction<Retirement[]>(store => store.getAll(
    IDBKeyRange.bound([actor,retirement('')],[actor,retirement('\uffff')]),
  ));
  const now = Date.now();
  return rows.filter(row => row.expires > now && (!row.deferred || (row.verifyAfter ?? 0) <= now)
    && row.scope === retirement(row.mediaId)).map(row => row.mediaId);
}

// An aborted PUT can finish after DELETE. Keep just the slot ID for one
// last pass beyond the API's two-hour upload ticket plus five minutes.
const uploadWindow = 125 * 60_000;
export function completeRetirement(actor: string, id: string, terminal: boolean) {
  return transaction(store => {
    const key = [actor, retirement(id)];
    const request = store.get(key);
    request.onsuccess = () => {
      const row: Retirement | undefined = request.result;
      if (!row) return;
      if (!terminal && row.verifyAfter && row.verifyAfter > Date.now()) {
        store.put({...row, deferred:true});
      } else store.delete(key);
    };
    return request;
  });
}

function putRetirement(store: IDBObjectStore, actor: string, mediaId: string, uncertain = false, deferred = false) {
  const verifyAfter = uncertain ? Date.now() + uploadWindow : undefined;
  return store.put({actor,scope:retirement(mediaId),mediaId,verifyAfter,deferred,expires:Date.now()+86400000} satisfies Retirement);
}

export function queueRetirements(actor: string, ids: string[], uncertain?: ReadonlySet<string>) {
  return transaction(store => {
    for (const id of ids.slice(1)) putRetirement(store,actor,id,uncertain?.has(id));
    return putRetirement(store,actor,ids[0],uncertain?.has(ids[0]));
  });
}

export function clearDrafts(actor:string, scope?:string, retire?: string[], uncertain: string[] = []) {
  return transaction(store => {
    if (scope?.startsWith('outbox:')) {
      const key = [actor,reservationScope(scope)];
      // Only dismissal passes a retirement list. Do not queue published media.
      if (retire) {
        const slots = store.get(key);
        slots.onsuccess = () => {
          // Leave pending requests to their live callbacks. If the tab closes
          // first, recover only after the upload window has elapsed.
          const saved: Reservation | undefined = slots.result;
          if (!saved || saved.expires <= Date.now()) return;
          for (const id of saved.reserved) {
            if (!retire.includes(id)) putRetirement(store,actor,id,true,true);
          }
        };
        for (const id of retire) putRetirement(store,actor,id,uncertain.includes(id));
      }
      store.delete(key);
    }
    if (scope !== undefined) return store.delete([actor,scope]);
    // Sign-out wipes every draft and reservation. Move only unexpired slot
    // IDs to the same actor's cleanup queue in this transaction. A published
    // attachment remains protected by the server's ownership and usage checks.
    const slots = store.getAll(IDBKeyRange.bound([actor,reservationScope('')],[actor,reservationScope('\uffff')]));
    slots.onsuccess = () => {
      for (const row of slots.result as Reservation[]) {
        if (row.expires <= Date.now()) continue;
        for (const id of row.reserved) putRetirement(store, actor, id, true);
      }
    };
    store.delete(IDBKeyRange.bound([actor],[actor,retirement('')],false,true));
    return store.delete(IDBKeyRange.bound([actor,retirement('\uffff')],[actor,[]],true));
  });
}

export function readDrafts(actor:string) {
  return transaction<Array<Snapshot | Reservation | Retirement>>(store => {
    const now = Date.now();
    const expired = store.index('expires').openKeyCursor(IDBKeyRange.upperBound(now));
    expired.onsuccess = () => {
      const cursor = expired.result;
      if (cursor) { store.delete(cursor.primaryKey); cursor.continue(); }
    };
    return store.getAll(range(actor));
  }).then(rows => {
    const active = rows.filter(row => row.expires > Date.now());
    const slots = new Map(active.filter(row => 'reserved' in row).map(row => [row.scope,row.reserved]));
    return active.filter(row => 'post' in row)
      .sort((a,b) => (a.queuedAt ?? 0) - (b.queuedAt ?? 0))
      .map(({scope,post,images,mediaIds,queuedAt}) => ({
        queuedAt, scope, mediaIds, reserved: slots.get(reservationScope(scope)),
        post:{...post,baseKey:post.baseKey ?? post.photoKey ?? '',files:images.map((bytes,i) => new File([bytes], 'tripmate-'+(i+1)+'.webp', {type:'image/webp'}))}
      }));
  });
}

// Read the current receipt under the per-operation lock. A restored tab
// may hold an older copy from before another tab published or discarded it.
export async function outgoingReceipt(actor: string, id: string) {
  const row = await transaction<Snapshot | undefined>(store => store.get([actor, outgoing(id)]));
  if (row && row.post.operationId === id && row.expires > Date.now()) return { mediaIds: row.mediaIds };
}

// Only a definitive pre-commit rejection invalidates the publish payload.
// Keep the original expiry, sanitized bytes and slot reservations. A second
// tab might already have removed the draft, so never recreate it here.
export function requirePhotoRepair(actor: string, id: string, mediaIds: string[], current: () => boolean) {
  return transaction(store => {
    const request = store.get([actor, outgoing(id)]);
    request.onsuccess = () => {
      const row: Snapshot | undefined = request.result;
      if (!current() || !row || row.post.operationId !== id || row.mediaIds?.length !== mediaIds.length ||
          !row.mediaIds.every((media, index) => media === mediaIds[index])) return;
      delete row.mediaIds;
      store.put(row);
    };
    return request;
  });
}

// Compare and write in one IndexedDB transaction. A tab may have opened
// the same saved post before another tab edited, published or discarded it.
export class DraftChanged extends Error {}
export async function saveComposerDraft(actor:string, scope:string, post:PostDraft, current:()=>boolean) {
  const {files,...fields} = post;
  const images = await Promise.all(files.map(file => file.arrayBuffer()));
  const now = Date.now();
  let changed = false;
  await transaction(store => {
    const prior = store.get([actor,scope]);
    prior.onsuccess = () => {
      const row: Snapshot | undefined = prior.result;
      if (!current() || (row && row.expires > now ? row.post.photoKey : '') !== post.baseKey) {
        changed = true;
        return;
      }
      try {
        store.put({actor,scope,expires:now+7*86400000,post:{...fields,baseKey:post.photoKey},images} satisfies Snapshot);
      } catch {
        // A synchronous quota or clone error inside onsuccess must reject
        // the outer save just like an asynchronous IndexedDB failure.
        store.transaction.abort();
      }
    };
    return prior;
  });
  if (changed) throw new DraftChanged();
}

export function discardComposerDraft(actor:string, scope:string, baseKey:string) {
  if (!baseKey) return Promise.resolve();
  return transaction(store => {
    const prior = store.get([actor,scope]);
    prior.onsuccess = () => {
      if (prior.result?.post.photoKey === baseKey) store.delete([actor,scope]);
    };
    return prior;
  });
}

// Only saved drafts and user-submitted posts reach disk, after metadata stripping.
export const outgoing = (id:string) => 'outbox:' + id;
export async function putDraft(actor:string, scope:string, post:PostDraft, current:()=>boolean, mediaIds?:string[], source?:string, queuedAt?:number) {
  // WebKit private browsing can reject File and Blob values in IndexedDB.
  const {files,...fields} = post;
  const images = await Promise.all(files.map(file => file.arrayBuffer()));
  const expires = Date.now() + (scope.startsWith('outbox:') ? 1 : 7) * 86400000;
  await transaction(store => {
    if (!current()) throw new DOMException('Session changed', 'AbortError');
    // Move only the exact saved draft, atomically with its outgoing copy.
    // A new draft in the same composer may already have replaced it.
    const baseKey = post.baseKey || post.photoKey;
    if (source && baseKey && scope.startsWith('outbox:')) {
      const prior = store.get([actor,source]);
      prior.onsuccess = () => {
        if (prior.result?.post.photoKey === baseKey) store.delete([actor,source]);
      };
    }
    return store.put({actor,scope,expires,post:fields,images,mediaIds,queuedAt} satisfies Snapshot);
  });
}
