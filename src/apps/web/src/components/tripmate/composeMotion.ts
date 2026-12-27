import { canMove, motion } from '@/lib/motion';
import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';

function ready(selector:string) {
  return new Promise<void>(resolve=>{
    const observer=new MutationObserver(check);
    const timer=window.setTimeout(done,850);
    function done(){observer.disconnect();window.clearTimeout(timer);resolve()}
    function check(){if(document.querySelector(selector))done()}
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    check();
  });
}

// Some engines support named transitions for dialogs but lose the page
// while capturing the entire scrolling shell. Expand a fixed surface first
// there, without retaining any copy of the feed or the traveller's form.
async function expandSurface(back:boolean,commit:()=>void,selector:string,source?:HTMLAnchorElement){
  const root=document.documentElement;
  const start=document.getElementById('tm-create-actions');
  const from=start?.getBoundingClientRect();
  if(!from && !back){commit();return}
  const surface=document.createElement('div');
  surface.className='tm-compose-surface';
  surface.inert=true;
  surface.setAttribute('aria-hidden','true');
  if(source){
    const label=document.createElement('span');
    const icon=source.querySelector('svg');
    if(icon)label.append(icon.cloneNode(true));
    label.append(source.textContent??'');
    surface.append(label);
  }
  document.body.append(surface);
  const full='inset(0px 0px 0px 0px round 0px)';
  const inset=(box:DOMRect,r:number)=>'inset('+[box.top,innerWidth-box.right,innerHeight-box.bottom,box.left].join('px ')+'px round '+r+'px)';
  const timing={easing:motion.easing,fill:'both' as const};
  const play=async (frames:Keyframe[],duration:number)=>{
    const animation=surface.animate(frames,{...timing,duration});
    await animation.finished.catch(()=>{});
  };
  root.dataset.surfaceMotion='true';
  try{
    if(!back && from){
      const clipped=inset(from,24);
      await play([{clipPath:clipped,opacity:0},{clipPath:clipped,opacity:.96,offset:.1},{clipPath:full,opacity:1}],motion.expandMs);
    }else await play([{opacity:0},{opacity:1}],motion.pressMs);
    if(source && !source.isConnected)return;
    commit();
    await ready(selector);
    const trigger=Array.from(document.querySelectorAll<HTMLElement>('[data-create-trigger]')).find(node=>node.offsetWidth);
    if(back && trigger){
      await play([{clipPath:full,opacity:1},{clipPath:inset(trigger.getBoundingClientRect(),30),opacity:0}],motion.sheetMs);
    }else await play([{opacity:1},{opacity:0}],motion.fastMs);
  }finally{
    surface.remove();
    delete root.dataset.surfaceMotion;
  }
}

// The old snapshot is just the floating menu. Give the new page (or editor
// sheet) that same identity. The browser interpolates both size and position.
function morph(mode:'open'|'post'|'return',commit:()=>void,selector:string,source?:HTMLAnchorElement){
  const root=document.documentElement;
  if(!canMove()){
    commit();return;
  }
  if(root.dataset.composeMotion || root.dataset.surfaceMotion)return;
  if(!document.startViewTransition || (mode!=='post' && !CSS.supports('view-transition-group:contain'))){
    void expandSurface(mode==='return',commit,selector,source);
    return;
  }
  root.dataset.composeMotion=mode;
  const transition=document.startViewTransition(async()=>{
    commit();
    await ready(selector);
    root.dataset.composeTarget='true';
  });
  const skip=()=>transition.skipTransition();
  document.addEventListener('visibilitychange',skip);
  window.addEventListener('resize',skip);
  void transition.ready.catch(()=>{});
  const clean=()=>{
    delete root.dataset.composeMotion;
    delete root.dataset.composeTarget;
    document.removeEventListener('visibilitychange',skip);
    window.removeEventListener('resize',skip);
  };
  void transition.finished.then(clean,clean);
}

export function useComposeLink(){
  const navigate=useNavigate();
  return (event:MouseEvent<HTMLAnchorElement>,href:string)=>{
    if(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    const post=href.startsWith('/community');
    const target=href==='/community?create=story' ? '.tm-story-compose[open] .tm-dialog-panel' :
      post ? '.tm-dialog-composer[open] .tm-dialog-panel' : href==='/trips/new' ? '.tm-trip-create' : '.tm-write-guide';
    morph(post?'post':'open',()=>navigate(href,{state:{quickCreate:true}}),target,event.currentTarget);
  };
}

export function returnFromCreate(back:()=>void){
  morph('return',back,'.tm-shell:not(:has(.tm-trip-create,.tm-write-guide)) [data-create-trigger]');
}
