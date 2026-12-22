import { useEffect } from 'react';

// A signal only invalidates cached views. It cannot add access. Never put
// the actor, other account, content, or a token into another tab's message.
type Change = 'follow' | 'unfollow' | 'block' | 'unblock';
const channelName = 'tripmate.social-access.v1';
const storageKey = 'tripmate.recheck-social';

function invalidate(change: Change, handle?: string) {
  window.dispatchEvent(new CustomEvent('tripmate:following', {
    detail: { handle, enabled: change === 'follow', blockChanged: change === 'block' || change === 'unblock' },
  }));
}

export function updateSocialAccess(change: Change, handle?: string) {
  invalidate(change, handle);
  try {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage(change);
    channel.close();
  } catch {
    // Storage events also reach other windows. A generic invalidation is
    // sufficient if the browser does not support BroadcastChannel.
    try {
      localStorage.setItem(storageKey, '1');
      localStorage.removeItem(storageKey);
    } catch { /* Reconcile on return when both transports are disabled. */ }
  }
}

export function useSocialAccessSignals() {
  useEffect(() => {
    const storage = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue === '1') invalidate('block');
    };
    window.addEventListener('storage', storage);
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel(channelName);
      channel.onmessage = ({ data }) => {
        if (data === 'follow' || data === 'unfollow' || data === 'block' || data === 'unblock') invalidate(data);
      };
    } catch { /* Storage fallback above. */ }
    return () => {
      window.removeEventListener('storage', storage);
      channel?.close();
    };
  }, []);
}
