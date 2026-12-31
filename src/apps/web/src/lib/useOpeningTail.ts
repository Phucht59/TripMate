import {useEffect, useRef} from 'react';

// The first request covers the viewport. Continue on first approach, keyboard
// navigation, or a filter that needs the rest of the directory. Keep the
// ordinary manual More control and its error/retry behavior in every case.
export function useOpeningTail(enabled:boolean,filtering:boolean,next:()=>void) {
  const edge=useRef<HTMLDivElement>(null);
  const action=useRef(next);
  useEffect(()=>{ action.current=next; },[next]);
  useEffect(()=>{
    if(!enabled)return;
    const el=edge.current;
    if(!el)return;
    let sent=false;
    const load=()=>{
      if(sent || document.hidden)return;
      sent=true;
      action.current();
    };
    if(filtering || typeof IntersectionObserver==='undefined'){
      const timer=window.setTimeout(load,filtering?140:0);
      return ()=>window.clearTimeout(timer);
    }
    const observer=new IntersectionObserver(entries=>{
      if(entries.at(-1)?.isIntersecting)load();
    });
    observer.observe(el);
    const approach=(event:Event)=>{
      if(event.target!==document && event.target instanceof Element && !event.target.contains(el))return;
      if(el.getBoundingClientRect().top<window.innerHeight+300)load();
    };
    document.addEventListener('scroll',approach,{capture:true,passive:true});
    return ()=>{
      observer.disconnect();
      document.removeEventListener('scroll',approach,true);
    };
  },[enabled,filtering]);
  return edge;
}
