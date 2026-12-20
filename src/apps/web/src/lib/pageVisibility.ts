import { useEffectEvent, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

type Listener = (hidden: boolean) => void;
const listeners = new Set<Listener>();
let suspended = false;
let leaving = false;
let hidden = false;

function notify() {
  const next = suspended || document.hidden;
  if (leaving || next === hidden) return;
  hidden = next;
  const publish = () => listeners.forEach(listener => listener(next));
  // Drop private surfaces together before a restorable snapshot. For a real
  // unload React may already be tearing down the tree and no page can resume.
  if (next) flushSync(publish);
  else publish();
}

function hide(event: PageTransitionEvent) {
  leaving = !event.persisted;
  suspended = event.persisted;
  notify();
}

function show() {
  leaving = false;
  suspended = false;
  notify();
}

// Keep pagehide and visibilitychange in sync even when they arrive in opposite
// orders. A visible tab alone cannot unlock a still-suspended page.
export function usePageVisibility(onChange: Listener) {
  const change = useEffectEvent(onChange);
  useLayoutEffect(() => {
    if (!listeners.size) {
      hidden = document.hidden;
      document.addEventListener('visibilitychange', notify);
      window.addEventListener('pagehide', hide);
      window.addEventListener('pageshow', show);
    }
    const listener: Listener = value => change(value);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size) return;
      document.removeEventListener('visibilitychange', notify);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      suspended = leaving = false;
    };
  }, []);
}

export function usePageHidden() {
  const [hidden, setHidden] = useState(() => globalThis.document?.hidden ?? false);
  usePageVisibility(setHidden);
  return hidden;
}

// Use this only where displayed content requires a current remote grant.
// Browser connectivity is a suspension signal, never proof of access.
export function useDisconnected(onReconnect?:()=>void) {
  const [offline,setOffline]=useState(()=>globalThis.navigator?.onLine===false);
  const resume=useEffectEvent(()=>onReconnect?.());
  useLayoutEffect(()=>{
    const hide=()=>flushSync(()=>setOffline(true));
    const show=()=>{resume();setOffline(false)};
    window.addEventListener('offline',hide);
    window.addEventListener('online',show);
    return ()=>{
      window.removeEventListener('offline',hide);
      window.removeEventListener('online',show);
    };
  },[]);
  return offline;
}
