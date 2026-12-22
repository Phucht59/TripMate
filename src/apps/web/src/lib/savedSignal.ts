import { useEffect, useEffectEvent } from 'react';
import { useSession } from './session';

// A signal is only a hint. No titles, collection names, media or grants
// cross documents. Readers fetch their own current state from the API.
type Listener = (path: string) => void;
type Group = { channel: BroadcastChannel; listeners: Set<Listener> };
const groups = new Map<string, Group>();
const topic = (uid: string) => 'tripmate.saved.v1.' + uid;

export function notifySavedTabs(generation: number, path: string) {
  const session = useSession.getState();
  if (session.generation !== generation || !session.user || !session.verified) return;
  const uid = session.user.uid;
  try {
    const existing = groups.get(uid);
    const channel = existing?.channel ?? new BroadcastChannel(topic(uid));
    try { channel.postMessage(path); }
    finally { if (!existing) channel.close(); }
  } catch { /* Fresh visits still check the server when storage is restricted. */ }
}

export function useSavedSignal(active: boolean, onChange: Listener) {
  const uid = useSession(state => state.verified ? state.user?.uid : undefined);
  const receive = useEffectEvent(onChange);
  useEffect(() => {
    if (!uid || !active) return;
    let group = groups.get(uid);
    if (!group) {
      let channel: BroadcastChannel;
      try { channel = new BroadcastChannel(topic(uid)); } catch { return; }
      const listeners = new Set<Listener>();
      channel.onmessage = ({ data }) => {
        if (useSession.getState().user?.uid !== uid || typeof data !== 'string') return;
        if (data === '/v1/saved-collections' || /^\/v1\/saved\/(place|post|guide)\/[^/]+$/.test(data))
          listeners.forEach(fn => fn(data));
      };
      group = { channel, listeners };
      groups.set(uid, group);
    }
    const listener: Listener = path => receive(path);
    group.listeners.add(listener);
    return () => {
      group.listeners.delete(listener);
      if (!group.listeners.size) {
        group.channel.close();
        groups.delete(uid);
      }
    };
  }, [uid, active]);
}
