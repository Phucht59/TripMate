import { useSyncExternalStore } from 'react';
import { companionEnabled } from '@/lib/companion';
import { useSession } from '@/lib/session';

// Only the preference is durable. Never persist a question, a screen or a trip ID here.
const changes = new EventTarget();
const fallback = new Map<string, boolean>();
function key(uid: string) {
  return 'tripmate:companion:ask-only:' + uid;
}
function subscribe(change: () => void) {
  changes.addEventListener('change', change);
  window.addEventListener('storage', change);
  return () => {
    changes.removeEventListener('change', change);
    window.removeEventListener('storage', change);
  };
}
function read(uid?: string) {
  if (!uid || !companionEnabled) return false;
  if (fallback.has(uid)) return fallback.get(uid)!;
  try { return localStorage.getItem(key(uid)) === '1'; }
  catch { return false; }
}

export function useAskOnly() {
  const uid = useSession(state => state.verified ? state.user?.uid : undefined);
  return useSyncExternalStore(subscribe, () => read(uid), () => false);
}

export function setAskOnly(uid: string, enabled: boolean) {
  const {user,verified} = useSession.getState();
  if (!uid || !companionEnabled || !verified || user?.uid !== uid) return false;
  try {
    if (enabled) localStorage.setItem(key(uid), '1');
    else localStorage.removeItem(key(uid));
    fallback.delete(uid);
  } catch {
    fallback.set(uid, enabled);
  }
  changes.dispatchEvent(new Event('change'));
  return !fallback.has(uid);
}
