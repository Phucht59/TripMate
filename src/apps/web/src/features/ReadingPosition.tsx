import { useRef, useLayoutEffect } from 'react';
import { useWorkspace } from '@/state/workspace';

// Store only a route family and ordinal, never a URL, media or post object.
const family=(a:HTMLAnchorElement)=>a.pathname.split('/')[1];
function links(row:HTMLElement,group:string){
  return Array.from(row.querySelectorAll<HTMLAnchorElement>('a[href]')).filter(a=>family(a)===group);
}

function departingPost(target:EventTarget|null){
  const link=target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
  const row=link?.closest<HTMLElement>('.tm-feed [data-feed-id]');
  if(!link || !row?.dataset.feedId || link.target || link.origin!==location.origin)return;
  const rows=Array.from(document.querySelectorAll<HTMLElement>('.tm-feed [data-feed-id]'));
  const index=rows.indexOf(row);
  const rect=link.getBoundingClientRect();
  if(!rect.height || rect.bottom<=0 || rect.top>=innerHeight)return;
  const group=family(link);
  const ordinal=links(row,group).indexOf(link);
  return { id:row.dataset.feedId, offset:row.getBoundingClientRect().top,
    previousId:rows[index-1]?.dataset.feedId, nextId:rows[index+1]?.dataset.feedId,
    focus:{group,ordinal,top:rect.top,index} };
}

export function ReadingPosition({ scope, feedKey, ready, depth, atEnd }: { scope: 'feedViews' | 'profileViews'; feedKey: string; ready: boolean; depth: number; atEnd: boolean }) {
  const resume = useWorkspace(state => state[scope].find(view => view.key === feedKey));
  const restored = useRef(false);
  const latest = useRef({ ready, depth, atEnd });
  useLayoutEffect(() => { latest.current = { ready, depth, atEnd }; }, [ready, depth, atEnd]);
  useLayoutEffect(() => {
    const actor = useWorkspace.getState().actor;
    // Capture the actual action before Router removes its ancestors. The
    // first post may have been read for a long time without a single scroll.
    let departure:ReturnType<typeof departingPost>;
    // A pointer press moves focus to the global nav before its click.
    // Preserve only the action the reader is actually leaving. Resolve
    // geometry again on click so a drag or a scroll cannot revive an old row.
    const navLink=(target:EventTarget|null)=>target instanceof Element?target.closest('nav a.tm-nav-link[href]'):null;
    let fromNav:{link:Element;action:Element}|undefined;
    const pressing=(event:PointerEvent)=>{
      const link=navLink(event.target);
      const action=document.activeElement;
      fromNav=link && action?.matches('.tm-feed [data-feed-id] a[href]') ? {link,action}:undefined;
    };
    const capture=(event:MouseEvent)=>{
      const source=event.detail && fromNav && navLink(event.target)===fromNav.link ? fromNav.action : event.target;
      fromNav=undefined;
      departure=event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
        ? undefined : departingPost(source);
    };
    if(scope==='feedViews'){
      document.addEventListener('pointerdown',pressing,true);
      document.addEventListener('click',capture,true);
    }
    // Scroll events run before paint. Avoid laying out a partially unmounted
    // feed to rediscover that the reader is still at the top. If the page
    // leaves before the first frame, fall back to the actual scroll position.
    let lastScroll: number | undefined;
    const measure = () => { lastScroll = window.scrollY; };
    // A sibling header may disappear before this route's layout cleanup.
    // Keep the document origin of the old content, including its safe area.
    // No layout reads are needed on scroll or extra React renders on Back.
    const main = document.getElementById('main-content');
    const origin = () => main ? main.getBoundingClientRect().top + window.scrollY : 0;
    let previousOrigin: number | undefined;
    const rememberOrigin = () => { previousOrigin = origin(); };
    const first = requestAnimationFrame(() => { measure(); rememberOrigin(); });
    window.addEventListener('resize', rememberOrigin);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      document.removeEventListener('click',capture,true);
      document.removeEventListener('pointerdown',pressing,true);
      window.removeEventListener('resize', rememberOrigin);
      window.removeEventListener('scroll', measure);
      cancelAnimationFrame(first);
      const state = useWorkspace.getState();
      if (state.actor !== actor || (actor && location.pathname.startsWith('/auth'))) return;
      // A second navigation during a fetch must preserve the last readable
      // position. Store IDs and geometry only, never post data or permissions.
      const previous = state[scope].find(view => view.key === feedKey);
      if (!latest.current.ready && !previous) return;
      // Forward after a restore does not dispatch a click.
      if(!departure && scope==='feedViews' && previous?.focus)
        departure=departingPost(document.activeElement);
      const rows = !departure && latest.current.ready && lastScroll !== 0 && feedKey !== '/community?feed=groups' && window.scrollY > 0
        ? Array.from(document.querySelectorAll<HTMLElement>(scope === 'feedViews' ? '.tm-feed [data-feed-id]' : '.tm-profile-grid [data-feed-id]')) : [];
      const moved = rows.length && previousOrigin !== undefined ? previousOrigin - origin() : 0;
      // Chromium may already have anchored the viewport by exactly the
      // header height. WebKit leaves scrollY alone. Compensate only once,
      // and ignore unrelated scrolling between the final event and cleanup.
      const anchored = moved && lastScroll !== undefined && Math.abs(lastScroll - window.scrollY - moved) < 1;
      const shift = anchored ? 0 : moved;
      const gallery = scope === 'profileViews';
      // At the beginning the header is the anchor. Tracking the first row
      // would scroll past tabs or stories when they load or change height.
      let index = rows.findIndex(item => item.getBoundingClientRect().bottom + shift > (gallery ? 90 : 120));
      // A change in gallery size can change the leading tile span on mobile.
      // Prefer a photo in the first visible row when it wraps onto a new row.
      if (gallery && index >= 0) {
        const top = rows[index].getBoundingClientRect().top;
        for (let i = index; i < rows.length && Math.abs(rows[i].getBoundingClientRect().top - top) < 1; i++) {
          if (rows[i].querySelector('img')) { index = i; break; }
        }
      }
      const row = rows[index];
      const view = !latest.current.ready && previous ? previous : {
        nextId: row && rows[index + 1]?.dataset.feedId, previousId: rows[index - 1]?.dataset.feedId,
        key: feedKey, atEnd: latest.current.atEnd, depth: latest.current.depth, id: row?.dataset.feedId ?? '', offset: row ? row.getBoundingClientRect().top + shift : 0,
        ...departure,
      };
      state.update(scope, [view, ...state[scope].filter(entry => entry.key !== feedKey)].slice(0, 8));
    };
  }, [feedKey, scope]);
  useLayoutEffect(() => {
    if (restored.current || !ready || !resume?.id) return;
    restored.current = true;
    // A removed post must never be restored from memory. Prefer its next
    // surviving neighbour in the newly authorized list, then the previous one.
    const rows = new Map(Array.from(document.querySelectorAll<HTMLElement>(scope === 'feedViews' ? '.tm-feed [data-feed-id]' : '.tm-profile-grid [data-feed-id]'),
      item => [item.dataset.feedId, item] as const));
    const {focus}=resume;
    const original=rows.get(resume.id);
    const row = original ?? rows.get(resume.nextId) ?? rows.get(resume.previousId)
      ?? (focus && Array.from(rows.values())[Math.min(focus.index,rows.size-1)]);
    if (!row) return;
    // Rejoin only to the authorized page. A neighbour may not have the
    // same actions, so move to its article rather than a random control.
    let active:HTMLElement|undefined;
    const align = () => {
      if(!row.isConnected)return;
      // On narrow screens the place catalog can arrive after the post.
      // The plan link does not exist until its places are resolved.
      const action=focus && original ? links(original,focus.group)[focus.ordinal] : undefined;
      const anchor=action??row;
      if(focus && active!==anchor){
        if(!action)row.setAttribute('tabindex','-1');
        anchor.focus({preventScroll:true});
        active=anchor;
      }
      const top=action && focus ? Math.max(0,Math.min(focus.top,innerHeight-action.offsetHeight)) :
        focus && !original ? Math.max(64,Math.min(resume.offset,innerHeight-120)) : resume.offset;
      const delta=anchor.getBoundingClientRect().top-top;
      if(Math.abs(delta)>.5)window.scrollBy({top:delta,behavior:'instant'});
    };
    align();
    const frame = requestAnimationFrame(align);
    const observer = new ResizeObserver(align);
    const changes=focus && original ? new MutationObserver(align) : undefined;
    changes?.observe(row,{subtree:true,childList:true});
    observer.observe(document.body);
    observer.observe(row);
    if (row.parentElement?.parentElement) observer.observe(row.parentElement.parentElement);
    const events = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      changes?.disconnect();
      for (const event of events) window.removeEventListener(event, stop);
      window.clearTimeout(timer);
    };
    const timer = window.setTimeout(stop, 3000);
    for (const event of events) window.addEventListener(event, stop, { passive: true });
    return stop;
  }, [ready, resume, scope]);
  return null;
}
