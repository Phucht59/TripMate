import { useRef, type TouchEvent } from 'react';

type Finger = { id:number; x:number; y:number; locked:boolean };

// Commit on release only. Let browser zoom and edge navigation take priority.
export function useVerticalPull(up:boolean, activate:()=>void) {
  const finger=useRef<Finger|null>(null);
  const zoomed=()=> (window.visualViewport?.scale ?? 1)>1.01;
  function reset(el:HTMLElement) {
    finger.current=null;
    el.style.removeProperty('translate');
    delete el.dataset.pulling;
  }
  return {
    onTouchStart(event:TouchEvent<HTMLButtonElement>) {
      reset(event.currentTarget);
      const touch=event.touches[0];
      if (event.touches.length!==1 || zoomed() || touch.clientX<=22 || touch.clientX>=innerWidth-22) return;
      finger.current={id:touch.identifier,x:touch.clientX,y:touch.clientY,locked:false};
    },
    onTouchMove(event:TouchEvent<HTMLButtonElement>) {
      const start=finger.current, touch=event.touches[0], el=event.currentTarget;
      if (!start || zoomed() || event.touches.length!==1 || start.id!==touch.identifier) return reset(el);
      const dx=Math.abs(touch.clientX-start.x), dy=(touch.clientY-start.y)*(up?-1:1);
      if (!start.locked) {
        if (Math.max(dx,Math.abs(dy))<10) return;
        if (dy<=1.5*dx) return reset(el);
        start.locked=true;
      }
      el.dataset.pulling='true';
      el.style.translate='0 '+(up?-1:1)*Math.max(0,Math.min(80,dy))+'px';
    },
    onTouchCancel(event:TouchEvent<HTMLButtonElement>) { reset(event.currentTarget) },
    onTouchEnd(event:TouchEvent<HTMLButtonElement>) {
      const start=finger.current, touch=event.changedTouches[0];
      reset(event.currentTarget);
      if (!start?.locked || event.touches.length || zoomed() || touch?.identifier!==start.id) return;
      const dy=(touch.clientY-start.y)*(up?-1:1);
      if (dy>36 && dy>1.5*Math.abs(touch.clientX-start.x)) activate();
    },
  };
}
