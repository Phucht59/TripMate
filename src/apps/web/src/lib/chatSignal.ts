import { signalKey } from './signalKey';
export { signalKey } from './signalKey';
import { useEffect, useEffectEvent, useRef } from 'react';
import { TripMateError } from './api';
import { firebaseAuth } from './session';

let connected = false;
async function signalStore() {
  if (!firebaseAuth || !crypto.subtle) throw new Error('No signal transport');
  const { initializeFirestore, getFirestore, connectFirestoreEmulator, onSnapshot, doc, disableNetwork, enableNetwork } = await import('firebase/firestore');
  // WebKit blocks insecure listeners from the HTTPS review page.
  if (!connected && import.meta.env.MODE === 'device-review' &&
      import.meta.env.VITE_FIRESTORE_REVIEW_PROXY === 'same-origin' &&
      firebaseAuth.app.options.projectId === 'demo-tripmate-foundation' &&
      location.origin === 'https://127.0.0.1:4173') {
    const local = initializeFirestore(firebaseAuth.app,{host:location.host,ssl:true});
    // WebKit can retry the local WebChannel between beforeunload and
    // pagehide. Pause only this review connection and resume on cancelled
    // navigation or a return from the back-forward cache.
    let paused = false;
    const resume = () => {
      if (!paused || document.hidden) return;
      paused = false;
      void enableNetwork(local).catch(() => { paused = true; });
    };
    window.addEventListener('beforeunload', () => {
      if (paused) return;
      paused = true;
      void disableNetwork(local).catch(resume);
      // A zero-delay task can run before WebKit commits the navigation.
      window.setTimeout(resume, 500);
    });
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    connected = true;
  }
  const db = getFirestore(firebaseAuth.app);
  if (!connected && firebaseAuth.app.options.projectId?.startsWith('demo-')) {
    if (location.hostname !== '127.0.0.1') throw new Error('Local only');
    // The isolated social test suite pairs Auth 19829 with Firestore 19830.
    const isolated = (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL === 'http://127.0.0.1:19829') ||
      (import.meta.env.MODE === 'device-review' && import.meta.env.VITE_FIRESTORE_EMULATOR_PORT === '19830');
    connectFirestoreEmulator(db, '127.0.0.1', isolated ? 19830 : 8080);
    connected = true;
  }
  return {db, onSnapshot, doc};
}

// A group can be managed separately from the trip. Its directory pointer
// is a wakeup only. Recheck HTTP before showing the room or post again.
export function useGroupSignal(uid: string | undefined, group: string | undefined, recheck: () => void) {
  const changed = useEffectEvent(recheck);
  const checked = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!firebaseAuth || !uid || !group || !/^[a-f0-9]{32}$/.test(group)) return;
    // Without the optional private pointer rule, revalidate via the
    // existing authenticated API on return, never poll a denied document.
    if (import.meta.env.VITE_GROUP_POINTER === 'off') {
      const onReturn = () => { if (!document.hidden) changed(); };
      document.addEventListener('visibilitychange', onReturn);
      return () => document.removeEventListener('visibilitychange', onReturn);
    }
    const key = uid + ':' + group;
    let disposed = false;
    let stop: (() => void) | undefined;
    const invalidate = () => {
      // Reconnecting after an HTTP recheck can report the same missing
      // pointer. Do not loop when an older deployment lacks the rule.
      if (disposed || checked.current === key) return;
      checked.current = key;
      changed();
    };
    void signalStore().then(({db, onSnapshot, doc}) => {
      if (disposed) return;
      stop = onSnapshot(doc(db, 'beta2Accounts', uid, 'threads', group),
        {includeMetadataChanges:true}, snapshot => {
          if (disposed || snapshot.metadata.fromCache) return;
          if (snapshot.exists()) checked.current = undefined;
          else invalidate();
        }, invalidate);
    }).catch(invalidate);
    return () => { disposed = true; stop?.(); };
  }, [uid, group]);
}

// A mounted trip or profile album needs just one grant listener. The
// notification only invalidates the view. All permissions come from HTTP.
export function useTripGrantSignal(id: string | undefined, role: string | undefined, uid: string | undefined, recheck: () => void) {
  const onChange = useEffectEvent(recheck);
  useEffect(() => {
    if (!firebaseAuth || !id || !uid || !role) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    const changed = () => { if (!disposed) onChange(); };
    void watchTripGrant(id, role, uid, changed).then(unsubscribe => {
      if (disposed) unsubscribe();
      else stop = unsubscribe;
    }, changed);
    return () => { disposed = true; stop?.(); };
  }, [id, role, uid]);
}

// Re-read authorized API
// projections on change, never populate the UI from Firestore cache.
export async function watchTripGrant(tripId: string, role: string, uid: string, changed: () => void) {
  const {db, onSnapshot, doc} = await signalStore();
  // The owner has no grant document. Transferring ownership changes the
  // header first, then the old owner's own grant becomes readable.
  if (role === 'OWNER') {
    return onSnapshot(doc(db, 'beta2Trips', tripId), {includeMetadataChanges:true}, snapshot => {
      if (!snapshot.metadata.fromCache && snapshot.data()?.ownerUid !== uid) changed();
    }, changed);
  }
  return onSnapshot(doc(db, 'beta2Trips', tripId, 'grants', uid),
    {includeMetadataChanges:true}, snapshot => {
      if (snapshot.metadata.fromCache) return;
      const row = snapshot.data();
      if (row?.state !== 'ACTIVE' || row.role !== role) changed();
    }, changed);
}

export async function watchDecisions(tripId: string, role: string, uid: string, changed: (revision: number, decision?: string) => void, failed: () => void, includeFirst=false) {
  const {db, onSnapshot, doc} = await signalStore();
  let previous: string | undefined;
  // A grant can change without any write to the trip itself. Listening to
  // the header alone leaves an already open sheet visible after revocation.
  // Viewers can read their grant but cannot subscribe to the trip header.
  if (role === 'VIEWER') return watchTripGrant(tripId, role, uid, failed);
  const grant = role !== 'OWNER' && await watchTripGrant(tripId, role, uid, failed);
  const header = onSnapshot(doc(db, 'beta2Trips', tripId), {includeMetadataChanges:true}, snapshot => {
    if (snapshot.metadata.fromCache) return;
    const row = snapshot.data();
    if (!row || typeof row.revision !== 'number' || (role === 'OWNER' && row.ownerUid !== uid)) return failed();
    const version = JSON.stringify([row.revision, row.decisionVersion]);
    if (previous !== version && (includeFirst || previous || row.decisionVersion)) {
      // Never suppress the initial snapshot after subscribing again.
      changed(row.revision, previous && typeof row.decisionVersion === 'string' ? row.decisionVersion : undefined);
    }
    previous = version;
  }, failed);
  return () => { header(); if (grant) grant(); };
}

async function listen(uid: string, thread: string, wake: (latest?: string) => void, fallback: (offline?: boolean) => void) {
  const {db, onSnapshot, doc} = await signalStore();
  const key = await signalKey(thread, 'message');
  let previous: unknown;
  return onSnapshot(doc(db, 'beta2Accounts', uid, 'notifications', key), { includeMetadataChanges: true }, snap => {
    fallback(snap.metadata.fromCache);
    if (snap.metadata.fromCache) return;
    const row = snap.data();
    const version = row?.latest ?? row?.createdAt;
    if (previous !== version) wake(typeof row?.latest === 'string' ? row.latest : undefined);
    previous = version;
  }, () => fallback());
}

// Only the user's own notification is observed. Message content always comes from the API.
export function useChatSignal(uid: string | undefined, thread: string | undefined, onChange: (latest?: string) => void,
  history: { loading: boolean; refreshing: boolean; error?: Error; items: readonly {id: string}[] }) {
  // Firestore also emits an initial server snapshot on every subscription.
  // Don't abort an authorized history read for a message it may already contain.
  const busy = history.loading || history.refreshing;
  const retry = useRef({ failures: 0, after: 0 });
  useEffect(() => {
    retry.current = { failures: 0, after: 0 };
  }, [uid, thread]);
  useEffect(() => {
    if (busy) return;
    if (history.error instanceof TripMateError && [429, 503].includes(history.error.status)) {
      const failures = Math.min(retry.current.failures + 1, 4);
      const delay = Math.max(history.error.retryAfterSeconds ?? 0, Math.min(60, 5 * 2 ** failures));
      retry.current = { failures, after: Date.now() + delay * 1000 };
    } else {
      retry.current = { failures: 0, after: 0 };
    }
  }, [busy, history.error]);
  // A timer has no newer message to announce. Drop missed ticks instead
  // of queuing a second read behind a slow one. Live signals still queue.
  const canPoll = useEffectEvent(() => !busy && Date.now() >= retry.current.after);
  const pending = useRef<{ latest?: string } | null>(null);
  const flush = useEffectEvent(() => {
    const signal = pending.current;
    if (!signal || busy) return;
    pending.current = null;
    if (document.hidden || (signal.latest && history.items.some(item => item.id === signal.latest))) return;
    onChange(signal.latest);
  });
  useEffect(() => {
    if (!uid || !thread) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    let timer: number | undefined;
    let polling: number | undefined;
    let queued: string | undefined;
    const wake = (latest?: string) => {
      if (disposed || document.hidden) return;
      queued = latest ?? queued;
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (disposed || document.hidden) return;
        pending.current = { latest: queued ?? pending.current?.latest };
        queued = undefined;
        flush();
      }, 150);
    };
    const fallback = (offline = true) => {
      if (!offline) { window.clearInterval(polling); polling = undefined; return; }
      if (!disposed && polling === undefined) polling = window.setInterval(() => {
        if (!disposed && !document.hidden && canPoll()) wake();
      }, 5000);
    };
    fallback();
    listen(uid, thread, wake, fallback).then(stop => {
      if (disposed) stop();
      else unsubscribe = stop;
    }).catch(() => fallback());
    const online = () => wake();
    window.addEventListener('online', online);
    return () => {
      disposed = true;
      unsubscribe?.();
      window.clearTimeout(timer);
      window.clearInterval(polling);
      pending.current = null;
      window.removeEventListener('online', online);
    };
  }, [uid, thread]);
  useEffect(() => { if (!busy) flush(); }, [busy]);
}

// The header carries an opaque invalidation token. Amounts and permissions
// always come from a fresh, authorized overview.
export function useFinanceSignal(id: string | undefined, version: string | undefined, refresh: () => void) {
  const compare = useEffectEvent((value: string) => { if (value !== version) refresh(); });
  useEffect(() => {
    if (!firebaseAuth || !id) return;
    let disposed = false;
    let stop: (()=>void) | undefined;
    const fallback = () => { if (!disposed) stop = poll(); };
    const poll = () => {
      const timer = window.setInterval(refreshVisible, 60_000);
      return () => window.clearInterval(timer);
    };
    function refreshVisible() { if (!disposed && !document.hidden) compare(''); }
    void signalStore().then(({db,onSnapshot,doc})=>{
      if (disposed) return;
      stop = onSnapshot(doc(db,'beta2Trips',id),{includeMetadataChanges:true}, snapshot=>{
        if (!disposed && !snapshot.metadata.fromCache) compare(snapshot.data()?.financeVersion ?? 'initial');
      },fallback);
    },fallback);
    return ()=>{disposed=true;stop?.();};
  }, [id]);
}

// A watcher on the current account costs one initial read while the main
// inbox is open. Only compare the version here. The API must still authorize
// every visible row, including pinned rooms outside the first page.
export function useInboxPinSignal(uid: string | undefined, version: number | undefined, refresh: () => void,
  activityVersion?: number) {
  const newest = useRef(0);
  const latestActivity = useRef(0);
  const compare = useEffectEvent(() => {
    if (!document.hidden && version !== undefined &&
      (newest.current > version || (activityVersion !== undefined && latestActivity.current > activityVersion))) refresh();
  });
  const ensure = useEffectEvent(() => { if (!document.hidden && version !== undefined) refresh(); });
  useEffect(() => {
    newest.current = 0;
    latestActivity.current = 0;
    if (!uid || !firebaseAuth) return;
    let disposed = false;
    let stop: (() => void) | undefined;
    let timer: number | undefined;
    // If the signal cannot be connected, recheck on return or reconnect.
    // Never read an old browser cache as an authorization decision.
    let fallback = false;
    const resume = () => { if (fallback) ensure(); else compare(); };
    let recovery: number|undefined;
    const failed = () => {
      if (disposed || fallback) return;
      fallback=true;
      // Visible-only recovery for networks where the live channel is unavailable.
      recovery=window.setInterval(ensure,60_000);
    };
    void signalStore().then(({db, onSnapshot, doc}) => {
      if (disposed) return;
      stop = onSnapshot(doc(db, 'beta2Accounts', uid), {includeMetadataChanges:true}, snapshot => {
        if (disposed || snapshot.metadata.fromCache) return;
        const incoming = snapshot.get('inboxPins.revision');
        const activity = snapshot.get('inboxRecent.revision');
        const pinsChanged = Number.isSafeInteger(incoming) && incoming > newest.current;
        const orderChanged = Number.isSafeInteger(activity) && activity > latestActivity.current;
        if (!pinsChanged && !orderChanged) return;
        if (pinsChanged) newest.current = incoming;
        if (orderChanged) latestActivity.current = activity;
        // Allow the response to this device's own PUT to win the race.
        window.clearTimeout(timer);
        timer = window.setTimeout(compare, 180);
      }, failed);
    }).catch(failed);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    return () => {
      disposed = true;
      stop?.();
      window.clearTimeout(timer);
      window.clearInterval(recovery);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
    };
  }, [uid]);
  useEffect(() => { compare(); }, [version, activityVersion]);
}
