import { useEffect, useRef, useState } from 'react';

type Strip='portraits'|'covers'|'saved';
const approaching=new WeakMap<HTMLElement,()=>void>();

// Admit a few neighboring rows in the same turn, so one request can check
// the whole strip. Never traverse another feed or chain into a third strip.
// Don't compete with first paint, keyboard navigation or constrained links.
function nearby(el:HTMLElement,strip:Strip) {
  if (document.hidden || window.scrollY<2 || document.activeElement && el.contains(document.activeElement))return;
  // A short peek should not download a whole group of off-screen faces.
  if(strip==='portraits' && window.scrollY<=window.innerHeight+1)return;
  const net=(navigator as Navigator & { connection?:{saveData?:boolean;effectiveType?:string} }).connection;
  if(net?.saveData || ['slow-2g','2g','3g'].includes(net?.effectiveType??''))return;
  const root=el.closest(strip==='saved'?'.tm-saved-grid':'.tm-feed');
  if(!root)return;
  const selector=strip==='saved'?'.tm-saved-image-card':strip==='covers'?'.tm-photo-story':'.tm-author-photo .tm-avatar';
  const cells=root.querySelectorAll<HTMLElement>(selector);
  const index=Array.prototype.indexOf.call(cells,el);
  if(index<0)return;
  const count=strip==='saved'?6:strip==='covers'?3:5;
  const bottom=Math.min(window.innerHeight*(strip==='saved'?2:strip==='covers'?2.65:3),window.innerHeight+1500);
  for(let i=index+1;i<Math.min(index+count,cells.length);i++){
    const next=approaching.get(cells[i]);
    if(!next)continue;
    const box=cells[i].getBoundingClientRect();
    if(box.top>=bottom)break;
    if(box.bottom>0 && box.width && box.height)next();
  }
}

export function useNearTile<T extends HTMLElement = HTMLAnchorElement>(enabled: boolean, directional = false, strip?:Strip) {
  const tile = useRef<T>(null);
  const [arrival, setArrival] = useState<'initial' | 'later'>();
  const visible = Boolean(arrival);
  useEffect(() => {
    if (!tile.current || !enabled || visible) return;
    return observeApproach(tile.current, setArrival, '240px', directional,0,strip);
  }, [enabled, visible, directional,strip]);
  return { tile, visible, initiallyVisible: arrival === 'initial' };
}

// Admit the first viewport immediately. A later row has to remain nearby
// as scrolling settles. Keyboard focus always bypasses the wait.
export function observeApproach(element: HTMLElement, arrive: (when: 'initial' | 'later') => void, rootMargin = '240px', directional = false, bottomInset = 0,strip?:Strip) {
  let initial = true;
  // The first intersection is direction-independent. Reading scrollY from
  // each ref callback would force the browser to lay out the incoming feed.
  let previousY = 0;
  let stopped = false;
  let timer: number | undefined;
  let releaseMargin: (() => void) | undefined;
  const enter = (group:boolean) => {
    if (stopped) return;
    stopped = true;
    if(strip)approaching.delete(element);
    releaseMargin?.();
    window.clearTimeout(timer);
    observer.disconnect();
    if(group && strip && (!initial || strip==='saved'))nearby(element,strip);
    arrive(initial ? 'initial' : 'later');
  };
  const reveal=()=>enter(true);
  if(strip)approaching.set(element,()=>enter(false));
  // A wide grid can keep several passing rows inside the preload margin.
  // Sample only newly approaching tiles, without a permanent scroll handler.
  const waitForReading = (samples = 0) => {
    const top = window.scrollY;
    timer = window.setTimeout(() => {
      if (Math.abs(window.scrollY - top) <= 160) return reveal();
      // Continuous scrolling can keep a tall album visible even at speed.
      // After three samples, let on-screen content start without waiting for
      // a full stop. Ignore rows that have already passed the viewport.
      if (samples >= 2) {
        const rect = element.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight) return reveal();
      }
      waitForReading(samples + 1);
    }, 100);
  };
  const observer = new IntersectionObserver(entries => {
    if (stopped) return;
    window.clearTimeout(timer);
    releaseMargin?.();
    const entry = entries[entries.length - 1];
    const y = directional ? window.scrollY : 0;
    if (entry?.isIntersecting) {
      const rect = entry.boundingClientRect;
      const below = rect.top >= window.innerHeight - bottomInset;
      const above = rect.bottom <= 0;
      const movingAway = below ? y < previousY : y > previousY;
      if (directional && (initial || movingAway) && (below || above)) {
        // Avoid competing with visible albums on entry and when jumping back
        // past a row. Layout changes can bring it on screen without scrolling.
        const visible = new IntersectionObserver(rows => {
          if (!stopped && releaseMargin === release && rows.at(-1)?.isIntersecting) reveal();
        }, bottomInset ? {rootMargin:`0px 0px -${bottomInset}px`} : undefined);
        let last = y;
        const advance = () => {
          const delta = window.scrollY - last;
          last = window.scrollY;
          if (below ? delta <= 0 : delta >= 0) return;
          releaseMargin?.();
          if (!stopped) waitForReading();
        };
        const release = () => {
          visible.disconnect();
          window.removeEventListener('scroll', advance);
          releaseMargin = undefined;
        };
        releaseMargin = release;
        visible.observe(element);
        window.addEventListener('scroll', advance, {passive:true});
      } else if (initial) reveal();
      else waitForReading();
    }
    previousY = y;
    initial = false;
  }, { rootMargin });
  observer.observe(element);
  element.addEventListener('focus', reveal, true);
  return () => {
    stopped = true;
    if(strip)approaching.delete(element);
    releaseMargin?.();
    window.clearTimeout(timer);
    element.removeEventListener('focus', reveal, true);
    observer.disconnect();
  };
}
