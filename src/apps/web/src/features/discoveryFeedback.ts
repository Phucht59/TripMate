import {useEffect} from 'react';
import type {z} from 'zod';
import type {discoveryFeedback} from '@tripmate/api-contract/social';
import {api} from '@/lib/api';
import {useSession} from '@/lib/session';

type Interaction=z.infer<typeof discoveryFeedback>['events'][number];
export function visibleFraction(rect:DOMRectReadOnly,visible:DOMRectReadOnly,width:number,height:number){
  // Tall cards can fill a screen while covering less than half their own area.
  const possible=Math.min(rect.height,height)*Math.min(rect.width,width);
  return possible>0?Math.min(1,(visible.height*visible.width)/possible):0;
}
export function useDiscoveryFeedback(active:boolean,selector='.tm-discover-page'){
  const generation=useSession(s=>s.generation);
  useEffect(()=>{
    if(!active || typeof IntersectionObserver==='undefined')return;
    const root=document.querySelector<HTMLElement>(selector);
    if(!root)return;
    const pending:Interaction[]=[];
    const qualified=new Set<string>();
    const queued=new Set<string>();
    let sendTimer:number|undefined;
    const flush=()=>{
      clearTimeout(sendTimer);sendTimer=undefined;
      while(pending.length){
        const events=pending.splice(0,16);
        if(generation===useSession.getState().generation)
          void api('/v1/discovery/feedback',{method:'POST',generation,body:{events},priority:'low'}).catch(()=>undefined);
      }
    };
    function record(display:string,action:Interaction['action']){
      const key=display+'_'+action;
      if(queued.has(key))return;
      queued.add(key);pending.push({display,action});
      if(action!=='seen'||pending.length>=8)flush();
      else sendTimer??=window.setTimeout(flush,1800);
    }
    const timers=new Map<HTMLElement,number>();
    const observing=new Map<HTMLElement,string>();
    const clear=(node:HTMLElement)=>{clearTimeout(timers.get(node));timers.delete(node)};
    const available=()=>!document.hidden && document.hasFocus() && !document.querySelector('dialog[open],[aria-modal="true"]');
    function update(node:HTMLElement,ratio:number){
      const token=node.dataset.display;
      if(!token || !node.isConnected || !available() || ratio<.5 || qualified.has(token)){clear(node);return}
      if(timers.has(node))return;
      timers.set(node,window.setTimeout(()=>{
        clear(node);
        if(!available() || !node.isConnected || node.dataset.display!==token || fraction(node)<.5)return;
        qualified.add(token);node.dataset.qualified=token;record(token,'seen');
      },1000));
    }
    function fraction(node:HTMLElement){
      const rect=node.getBoundingClientRect();
      return visibleFraction(rect,new DOMRect(0,0,Math.max(0,Math.min(innerWidth,rect.right)-Math.max(0,rect.left)),
        Math.max(0,Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top))),innerWidth,innerHeight);
    }
    const visible=new Set<HTMLElement>();
    const observer=new IntersectionObserver(entries=>{
      for(const e of entries){
        const node=e.target as HTMLElement;
        if(!observing.has(node))continue;
        if(e.isIntersecting)visible.add(node);else visible.delete(node);
        update(node,visibleFraction(e.boundingClientRect,e.intersectionRect,innerWidth,innerHeight));
      }
    },{threshold:[0,.25,.5,.75,1]});
    function scan(){
      for(const [node,token] of observing)if(!root?.contains(node) || node.dataset.display!==token){
        delete node.dataset.qualified;observer.unobserve(node);observing.delete(node);visible.delete(node);clear(node);
      }
      root?.querySelectorAll<HTMLElement>('[data-display]').forEach(node=>{
        if(observing.has(node) || !node.dataset.display)return;
        observing.set(node,node.dataset.display);
        observer.observe(node);
      });
    }
    function refresh(){
      if(!available()){timers.forEach((_,node)=>clear(node));flush();return}
      for(const node of visible)if(node.getBoundingClientRect().height>innerHeight || !timers.has(node))update(node,fraction(node));
    }
    function suspend(){timers.forEach((_,node)=>clear(node));flush()}
    function click(e:MouseEvent){
      if(!e.isTrusted || !(e.target instanceof Element) || !available())return;
      const display=e.target.closest<HTMLElement>('[data-display]')?.dataset.display;
      if(!display || !qualified.has(display))return;
      if(e.target.closest('[data-save-kind][aria-disabled="false"]'))record(display,'bookmark');
      else if(e.target.closest('a:not(.tm-result-person)'))record(display,'open');
      else if(e.target.closest('.tm-location-link,[data-open-map]'))record(display,'map');
    }
    const changed=new MutationObserver(()=>{scan();refresh()});
    changed.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-display']});
    const dialogs=new MutationObserver(refresh);
    dialogs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','aria-modal']});
    scan();
    root.addEventListener('click',click,true);
    window.addEventListener('focus',refresh);
    window.addEventListener('blur',suspend);
    window.addEventListener('resize',refresh);
    window.addEventListener('scroll',refresh,{passive:true,capture:true});
    document.addEventListener('visibilitychange',refresh);
    return ()=>{
      changed.disconnect();dialogs.disconnect();observer.disconnect();
      observing.forEach((_,node)=>{delete node.dataset.qualified});
      root.removeEventListener('click',click,true);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('blur',suspend);
      window.removeEventListener('resize',refresh);
      window.removeEventListener('scroll',refresh,true);
      document.removeEventListener('visibilitychange',refresh);
      suspend();
    };
  },[active,generation,selector]);
}
