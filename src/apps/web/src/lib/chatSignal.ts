import { useEffect, useEffectEvent } from 'react';
import { firebaseAuth } from './session';

let connected = false;
async function listen(uid: string, thread: string, wake: () => void, fallback: (offline?: boolean) => void) {
  if (!firebaseAuth || !crypto.subtle) throw new Error('No signal transport');
  const { getFirestore, connectFirestoreEmulator, onSnapshot, doc } = await import('firebase/firestore');
  const db = getFirestore(firebaseAuth.app);
  if (!connected && firebaseAuth.app.options.projectId?.startsWith('demo-')) {
    if (location.hostname !== '127.0.0.1') throw new Error('Local only');
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connected = true;
  }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([thread, 'message'])));
  const key = Array.from(new Uint8Array(hash).slice(0, 16), n => n.toString(16).padStart(2, '0')).join('');
  let previous: unknown;
  return onSnapshot(doc(db, 'beta2Accounts', uid, 'notifications', key), { includeMetadataChanges: true }, snap => {
    fallback(snap.metadata.fromCache);
    if (snap.metadata.fromCache) return;
    const row = snap.data();
    const version = row?.latest ?? row?.createdAt;
    if (previous !== version) wake();
    previous = version;
  }, () => fallback());
}

// Only the user's own notification is observed. Message content always comes from the API.
export function useChatSignal(uid: string | undefined, thread: string | undefined, onChange: () => void) {
  const notify = useEffectEvent(onChange);
  useEffect(() => {
    if (!uid || !thread) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    let timer: number | undefined;
    let polling: number | undefined;
    const wake = () => {
      if (disposed || document.hidden || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!disposed && !document.hidden) notify();
      }, 150);
    };
    const fallback = (offline = true) => {
      if (!offline) { window.clearInterval(polling); polling = undefined; return; }
      if (!disposed && polling === undefined) polling = window.setInterval(wake, 5000);
    };
    fallback();
    listen(uid, thread, wake, fallback).then(stop => {
      if (disposed) stop();
      else unsubscribe = stop;
    }).catch(() => fallback());
    window.addEventListener('online', wake);
    return () => {
      disposed = true;
      unsubscribe?.();
      window.clearTimeout(timer);
      window.clearInterval(polling);
      window.removeEventListener('online', wake);
    };
  }, [uid, thread]);
}
