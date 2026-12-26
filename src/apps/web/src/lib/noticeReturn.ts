import {useLayoutEffect} from 'react';
import type {MouseEvent} from 'react';
import type {Location, NavigateFunction} from 'react-router-dom';
import {useSession} from './session';

type Caller = 'settings' | 'bell';
type Visit = {
  key:string; index:number; generation:number; caller:Caller; top:number;
  source:Location;
};
// The browser's state can survive a reload. Only trust a click captured in
// this document, in the current account, immediately before the drawer entry.
let visit:Visit | undefined;
useSession.subscribe((next,prev)=>{
  if(next.generation!==prev.generation)visit=undefined;
});

export function noticeLink(source:Location,caller:Caller) {
  if(source.pathname==='/notifications')return {};
  return {
    'data-notice-caller':caller,
    state:{noticeOrigin:source.key},
    onClick(event:MouseEvent<HTMLAnchorElement>){
      if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      visit={key:source.key, index:window.history.state?.idx, generation:useSession.getState().generation,
        caller, top:window.scrollY, source};
    }
  };
}

export function noticeBackground(state:unknown){
  if(!visit || visit.generation!==useSession.getState().generation || visit.index+1!==window.history.state?.idx ||
    !state || typeof state!=='object' || !('noticeOrigin' in state) || state.noticeOrigin!==visit.key)return;
  const {source}=visit;
  if(!/^\/(?:community|explore|search|places|guides|trips|today|settings|create|profile|saved|u|inbox|invites)(?:\/|$)/.test(source.pathname) ||
    Array.from(source.pathname).some(ch=>ch==='\\' || ch.charCodeAt(0)<32))return;
  return source;
}

export function closeNotices(navigate:NavigateFunction,state:unknown){
  if(noticeBackground(state))navigate(-1);
  else navigate('/community',{replace:true});
}

export function useNoticeReturn(location:Location){
  useLayoutEffect(()=>{
    const origin=visit;
    if(!origin || location.key!==origin.key || window.history.state?.idx!==origin.index)return;
    let frame=0;
    let disposed=false;
    const watch=new ResizeObserver(()=>schedule());
    const stop=()=>{
      disposed=true;
      watch.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown',stop,true);
      window.removeEventListener('keydown',stop,true);
      window.removeEventListener('wheel',stop,true);
    };
    function schedule(){
      if(disposed)return;
      cancelAnimationFrame(frame);
      // Popstate, route layout effects and native dialog dismissal may all
      // restore scroll in the current frame. Apply the caller's position last.
      frame=requestAnimationFrame(()=>{
        frame=requestAnimationFrame(()=>{
          if(disposed || visit!==origin || !origin)return;
          const link=Array.from(document.querySelectorAll<HTMLElement>('[data-notice-caller="'+origin.caller+'"]'))
            .find(el=>el.getClientRects().length);
          if(!link)return;
          link.focus({preventScroll:true});
          window.scrollTo({top:origin.top,behavior:'instant'});
          if(Math.abs(window.scrollY-origin.top)<2)stop();
        });
      });
    }
    const timer=window.setTimeout(stop,2000);
    watch.observe(document.body);
    window.addEventListener('pointerdown',stop,true);
    window.addEventListener('keydown',stop,true);
    window.addEventListener('wheel',stop,true);
    schedule();
    return stop;
  },[location.key]);
}
