import { useEffect, useEffectEvent } from 'react';

const channelName = 'tripmate.recheck-guide.v1';

export function announceGuideWithdrawal() {
  try {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage('recheck');
    channel.close();
  } catch { /* Returning to the page rechecks access independently. */ }
}

// A browser window can lose focus without becoming hidden. A separate
// page-visibility check already handles tab switches and BFCache restores.
export function useGuideRecheck(active: boolean, recheck: () => void) {
  const refresh = useEffectEvent(recheck);
  useEffect(() => {
    if (!active) return;
    let blurred = false;
    const blur = () => { blurred = true; };
    const visibility = () => { blurred = false; };
    const focus = () => {
      if (blurred && !document.hidden) refresh();
      blurred = false;
    };
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel(channelName);
      channel.onmessage = event => {
        if (!document.hidden && event.data === 'recheck') refresh();
      };
    } catch { /* Cross-tab messaging may be disabled. */ }
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      channel?.close();
    };
  }, [active]);
}
