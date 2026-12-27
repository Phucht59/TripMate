import { motion } from '@tripmate/design-tokens/tokens.json';

export { motion };
export const motionPreference = '(prefers-reduced-motion: reduce), (forced-colors: active)';

export function canMove() {
  return typeof window !== 'undefined' && !document.hidden &&
    typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' && !matchMedia(motionPreference).matches;
}

type View = { pathname:string; search:string };
export type Arrival = 'tab' | 'forward' | 'back' | 'profile' | 'feed' | 'thread' | 'rooms' | 'workspace' | 'saved';
const roots = ['/community','/explore','/trips','/today','/saved','/inbox','/notifications','/profile','/settings'];
const trip = /^(\/trips\/[^/]+)\/(planner|members|memories|expenses)$/;

// Only deliberate navigation may animate. A draft, a data refresh, a map
// camera move and typing into search must not restart the surrounding page.
export function arrival(from:View,to:View,action:string):Arrival | null {
  const a=from.pathname,b=to.pathname;
  if (a===b) {
    if (from.search===to.search) return null;
    const first=new URLSearchParams(from.search),second=new URLSearchParams(to.search);
    const changed=(...keys:string[])=>keys.some(key=>first.get(key)!==second.get(key));
    if ((b==='/profile'||b.startsWith('/u/')) && changed('tab','view')) return 'profile';
    if (b==='/community' && changed('feed','groupId')) return 'feed';
    return null;
  }
  // Shared trips intentionally replace one history entry across subpages.
  const previous=a.match(trip);
  if (previous && previous[1]===b.match(trip)?.[1]) return 'workspace';
  if (action==='REPLACE' || a==='/' || b==='/' || a.startsWith('/posts/') || b.startsWith('/posts/')) return null;
  if (a.startsWith('/inbox') && b.startsWith('/inbox')) return b==='/inbox'?'rooms':'thread';
  if (a.startsWith('/saved') && b.startsWith('/saved')) return 'saved';
  if (roots.includes(a) && roots.includes(b)) return 'tab';
  return action==='POP' || a.startsWith(b+'/') ? 'back' : 'forward';
}
