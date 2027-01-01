import {createContext,useLayoutEffect,useRef} from 'react';

export const DockHost=createContext<HTMLElement|null>(null);

// Keep the document as the scroll owner (history, anchors, virtual lists).
// Bound paint and hit testing by the two actual bars, even mid-restoration.
function reserveDock(host:HTMLElement) {
  const main=host.parentElement?.querySelector('main');
  const nav=host.querySelector('nav');
  if(!main || !nav)return;
  const header=host.parentElement?.querySelector<HTMLElement>(':scope > .tm-mobile-utility');
  const topEdge=()=>Math.max(0,header?.getBoundingClientRect().bottom??0);
  const update=()=>{
    const bar=nav.getBoundingClientRect();
    const origin=main.getBoundingClientRect().top;
    const top=topEdge();
    // Resolve 100% in layout, including frames when lazy images resize the feed.
    const visible=Math.max(0,Math.floor(bar.top-origin-6));
    const upper=top?`${Math.ceil(top-origin)}px`:'-100vh';
    const lower=bar.height?`max(0px, 100% - ${visible}px)`:'-100vh';
    const clip=bar.height||top?`inset(${upper} -100vw ${lower} -100vw)`:'';
    if(main.style.clipPath!==clip)main.style.clipPath=clip;
  };
  const reveal=(event:FocusEvent)=>{
    const el=event.target;
    if(!(el instanceof HTMLElement) || el===main || el.closest('dialog') || !el.matches(':focus-visible'))return;
    const bar=nav.getBoundingClientRect();
    const rect=el.getBoundingClientRect();
    const top=topEdge();
    if((top && rect.top<top) || (bar.height && rect.bottom>bar.top-8)){
      el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      update();
    }
  };
  // The browser coalesces document scroll events for each paint. Deferring
  // this work to a later frame leaves the previous clip active during a
  // reverse scroll. Only change the clip, never the observed box dimensions.
  const resize=new ResizeObserver(update);
  resize.observe(nav);
  if(header)resize.observe(header);
  resize.observe(main);
  main.addEventListener('focusin',reveal);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  window.visualViewport?.addEventListener('resize',update);
  update();
  return ()=>{
    resize.disconnect();
    main.removeEventListener('focusin',reveal);
    window.removeEventListener('scroll',update);
    window.removeEventListener('resize',update);
    window.visualViewport?.removeEventListener('resize',update);
    main.style.removeProperty('clip-path');
  };
}

export function useDock(visit:string,menu:boolean,desktop:boolean){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!desktop && ref.current)return reserveDock(ref.current);
  },[desktop,visit]);
  useLayoutEffect(()=>{
    const host=ref.current;
    const bar=host?.querySelector('nav');
    if(!host || !bar || menu)return;
    const nav=bar;
    const links=Array.from(nav.querySelectorAll('a'));
    const active=nav.querySelector('a[aria-current]');
    const motion=matchMedia('(prefers-reduced-motion:no-preference)');
    const mobile=matchMedia('(max-width:1023px)');
    let start=0, pointer=-1, index=-1, timer=0;
    let first:DOMRect | undefined, frame=0, pendingX=0;
    let dismissClick:(()=>void)|undefined;
    const reset=()=>{
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame=0;first=undefined;
      if(pointer>=0 && nav.hasPointerCapture(pointer))nav.releasePointerCapture(pointer);
      pointer=-1;index=-1;
      delete nav.dataset.tracking;
      nav.style.removeProperty('--lens');
      for(const link of links)delete link.dataset.lens;
    };
    function drag(x:number){
      // Read geometry once per gesture. Resize cancels the gesture below.
      first??=links[0].getBoundingClientRect();
      if(!first.width)return;
      const step=Math.max(0,Math.min(links.length-1,(x-first.left)/first.width-.5));
      nav.style.setProperty('--lens',String(step));
      const next=Math.round(step);
      if(index===next)return;
      if(index>=0)delete links[index].dataset.lens;
      index=next;
      links[index].dataset.lens='';
    }
    function down(e:PointerEvent){
      if(!mobile.matches || !e.isPrimary || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
      dismissClick?.();
      if(!active || !motion.matches)return;
      start=e.clientX;
      pointer=e.pointerId;
      timer=window.setTimeout(()=>track(start),220);
    }
    function track(x:number){
      clearTimeout(timer);
      if(pointer<0 || !nav.ownerDocument.contains(nav))return;
      if(!nav.hasAttribute('data-tracking')){
        if(!nav.hasPointerCapture(pointer))nav.setPointerCapture(pointer);
        nav.dataset.tracking='true';
      }
      pendingX=x;
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;drag(pendingX)});
    }
    function move(e:PointerEvent){
      if(e.pointerId===pointer && (frame || index!==-1 || Math.abs(e.clientX-start)>6))track(e.clientX);
    }
    function swallow(){
      // Ignore only the click generated by the finishing physical gesture.
      const stop=(event:MouseEvent)=>{
        if(!event.isTrusted || !event.detail)return;
        event.preventDefault();event.stopPropagation();
        dismissClick?.();
      };
      nav.addEventListener('click',stop,true);
      const clear=()=>{
        nav.removeEventListener('click',stop,true);
        if(dismissClick===clear)dismissClick=undefined;
      };
      dismissClick=clear;
      window.setTimeout(clear,400);
    }
    function up(e:PointerEvent){
      if(pointer!==e.pointerId)return;
      // A fast swipe can end before the next paint.
      if(frame || index!==-1)drag(e.clientX);
      const link=links[index];
      const bounds=nav.getBoundingClientRect();
      reset();
      if(!link)return;
      swallow();
      if(e.clientY>=bounds.top-28 && e.clientY<=bounds.bottom+28 && link!==active)link.click();
    }
    const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:reset,lostpointercapture:(e:PointerEvent)=>{if(e.target===nav)reset()}};
    for(const [name,handler] of Object.entries(events))nav.addEventListener(name,handler as EventListener);
    window.addEventListener('resize',reset);
    window.addEventListener('pointerup',reset);
    window.addEventListener('blur',reset);
    motion.addEventListener('change',reset);
    return ()=>{
      reset();
      dismissClick?.();
      for(const [name,handler] of Object.entries(events))nav.removeEventListener(name,handler as EventListener);
      window.removeEventListener('resize',reset);
      window.removeEventListener('pointerup',reset);
      window.removeEventListener('blur',reset);
      motion.removeEventListener('change',reset);
    };
  },[visit,menu]);
  return ref;
}
