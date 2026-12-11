import { useSyncExternalStore } from 'react';

const query = '(min-width: 1024px)';

function subscribe(change: () => void) {
  const media = matchMedia(query);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}

export function useDesktop() {
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}
