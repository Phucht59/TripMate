import { useSyncExternalStore } from 'react';

function mediaStore(query: string) {
  return {
    subscribe(change: () => void) {
      const media = matchMedia(query);
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    },
    matches: () => matchMedia(query).matches,
  };
}

const desktop = mediaStore('(min-width: 1024px)');
const rail = mediaStore('(min-width: 1280px)');

export function useDesktop() {
  return useSyncExternalStore(desktop.subscribe, desktop.matches, () => false);
}

// Must match the switch between the guide shelf and the community rail.
export function useCommunityRail() {
  return useSyncExternalStore(rail.subscribe, rail.matches, () => false);
}
const phone=mediaStore('(max-width:559px)');
export function usePhone(){
  return useSyncExternalStore(phone.subscribe,phone.matches,()=>false);
}
