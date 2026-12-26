import {useState,useEffect} from 'react';

// One timer per active screen. All cards use the same instant, in their own timezone.
export function useTripClock() {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(tick, 60_000 - Date.now() % 60_000);
    }
    function tick() {
      if (!document.hidden) setClock(new Date());
      schedule();
    }
    schedule();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, []);
  return clock;
}
