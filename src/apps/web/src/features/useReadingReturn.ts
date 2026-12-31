import { canMove, motion } from '@/lib/motion';
import {useLayoutEffect,type MouseEvent} from 'react';
import {useLocation} from 'react-router-dom';
import {rememberCover} from './placeMotion';
import {useWorkspace} from '@/state/workspace';

// Per browser entry, session memory only. Never keep a post, photo URL or API response.
// Reapply the position only when the freshly authorized link is actually present.
export function useReadingReturn(context?:'composer'){
  const {key}=useLocation();
  useLayoutEffect(()=>{
    const lookup=useWorkspace.getState().readingReturns;
    const mark=lookup.get(key);
    if(!mark)return;
    let frame=0;
    const root=context==='composer'?document.body:document.querySelector<HTMLElement>('.tm-discover-page,.tm-place-page,.tm-profile-content');
    if(!root)return;
    function restore(){
      if(!root || frame)return;
      // The same destination can appear below the panel in the editorial links.
      // Wait for the checked list instead of focusing that other occurrence.
      const links=[...root.querySelectorAll<HTMLAnchorElement>(context==='composer'?'.tm-dialog-composer a[href]':mark?.panel?'.tm-place-links a[href]':'a[href]')];
      const card=root.classList.contains('tm-discover-page') && mark && new URL(mark.href,location.origin).searchParams.get('post');
      // Changing photo in the reader changes the tile href. Only fall back to a
      // currently visible tile of the very same post, never to a cached item.
      const link=links.filter(el=>el.getAttribute('href')===mark?.href)[mark?.ordinal??0] ??
        (card?links.find(el=>el.closest<HTMLElement>('.tm-moment')?.dataset.feedId===card &&
          new URL(el.href).searchParams.get('post')===card):undefined);
      if(!link || !link.getClientRects().length)return;
      frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
        if(link.isConnected && useWorkspace.getState().readingReturns.get(key)===mark && mark){
          if(context==='composer'){
            const scroller=link.closest('.tm-dialog-body');
            link.focus();
            if(scroller)scroller.scrollBy({top:link.getBoundingClientRect().top-mark.top,behavior:'instant'});
            stop();
            return;
          }
          link.focus({preventScroll:true});
          const top=Math.max(60,Math.min(innerHeight-115,mark.top));
          window.scrollBy({top:link.getBoundingClientRect().top-top,behavior:'instant'});
          const photo = link.querySelector<HTMLElement>('.tm-moment-photo');
          if (photo?.animate && canMove()) {
            photo.animate([{ scale: '0.965', opacity: .82 }, { scale: '1', opacity: 1 }],
              { id: 'tm-return', duration: motion.sheetMs, easing: motion.settle });
          }
        }
        stop();
      })});
    }
    const observer=new MutationObserver(restore);
    const timer=window.setTimeout(stop,8000);
    function stop(){
      observer.disconnect();window.clearTimeout(timer);cancelAnimationFrame(frame);
      for(const name of ['wheel','pointerdown','keydown'])window.removeEventListener(name,stop,true);
    }
    for(const name of ['wheel','pointerdown','keydown'])window.addEventListener(name,stop,true);
    observer.observe(root,{childList:true,subtree:true});
    restore();
    return stop;
  },[key,context]);
  return (event:MouseEvent<HTMLElement>)=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    const link=event.target instanceof Element?event.target.closest('a[href]'):null;
    const href=link?.getAttribute('href');
    if(!link || !href?.startsWith('/') || href.startsWith('//') || link.hasAttribute('target'))return;
    rememberCover(link,href);
    const panel=!!link.closest('.tm-place-links');
    const links=[...event.currentTarget.querySelectorAll(panel?'.tm-place-links a[href]':'a[href]')].filter(el=>el.getAttribute('href')===href);
    const readingReturns=new Map(useWorkspace.getState().readingReturns);
    readingReturns.delete(key);
    readingReturns.set(key,{href,panel,ordinal:link===event.currentTarget?0:links.indexOf(link),top:link.getBoundingClientRect().top});
    if(readingReturns.size>24)readingReturns.delete(readingReturns.keys().next().value!);
    useWorkspace.setState({readingReturns});
  };
}
