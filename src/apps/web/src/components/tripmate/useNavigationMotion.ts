import {useLayoutEffect,useRef,type RefObject} from 'react';
import {useNavigationType} from 'react-router-dom';
import {arrival,canMove,motion,motionPreference,type Arrival} from '@/lib/motion';

const panes:Partial<Record<Arrival,string>>={
  profile:'.tm-profile-content > :is(.tm-profile-grid,.tm-studio-map,.tm-profile-start,.tm-authored-guide,.tm-atlas-profile,.tm-empty)',
  feed:'.tm-feed-page .tm-feed, .tm-group-boards, .tm-community-board .tm-feed, .tm-feed-page .tm-empty',
  workspace:'.tm-trip-content',
  saved:'div.tm-saved-grid',
  thread:'.tm-inbox-thread',
  rooms:'.tm-inbox-list',
};

// Animate only freshly authorized DOM. No snapshots of the outgoing view, no
// delayed route commits, and no transforms on scroll containers or fixed UI.
export function useNavigationMotion(pathname:string, search:string, overlay:boolean) {
  const action=useNavigationType();
  const last=useRef({pathname,search});
  const lastPane=useRef(-Infinity);
  useLayoutEffect(()=>{
    if(overlay)return;
    const next={pathname,search};
    const from=last.current;
    const cue=arrival(from,next,action);
    last.current=next;
    if (!cue || !canMove())return;
    const root=document.getElementById('root');
    const html=document.documentElement;
    if(!root || html.dataset.composeMotion || html.dataset.surfaceMotion)return;
    const active:Animation[]=[];
    const media=matchMedia(motionPreference);
    let observer:MutationObserver|undefined;
    let timer:number|undefined;
    const stopWatching=()=>{
      observer?.disconnect();
      window.clearTimeout(timer);
    };
    const clear=()=>{
      stopWatching();
      for(const item of active)item.cancel();
      media.removeEventListener('change',clear);
      document.removeEventListener('visibilitychange',clear);
    };
    const present=()=>{
      const pane=from.pathname.startsWith('/settings') && pathname.startsWith('/settings')
        ? '.tm-settings-content' : panes[cue];
      const selector=pane ?? '.tm-main > .tm-screen, .tm-main > .tm-stack, main.tm-auth, .tm-admin';
      const target=Array.from(root.querySelectorAll<HTMLElement>(selector))
        .find(el=>!el.closest('[hidden],[inert],[style*="display: none"]'));
      if(!target)return false;
      stopWatching();
      if (html.dataset.composeMotion || html.dataset.surfaceMotion || document.hidden || media.matches)return true;
      // Photo/place handoffs and the notice inspector have their own entrance.
      if(target.matches('.tm-place-page,.tm-notice-page,.tm-notice-drawer'))return true;
      const effect=(el:Element,frames:Keyframe[],id:string,duration:number)=>{
        active.push(el.animate(frames,{id:'tm-'+id+'-'+cue, duration, easing:motion.easing}));
      };
      // Rapid tab changes should settle on the selected content without
      // restarting a cascade or repeatedly dimming the whole list.
      const list=cue==='profile' || cue==='feed';
      const now=performance.now();
      const rapid=list && now-lastPane.current<motion.standardMs;
      if(list)lastPane.current=now;
      const desktop=matchMedia('(min-width:1024px)').matches;
      // Never animate the feed as a single texture. A desktop grid, map or
      // workspace can be many screens tall. Give its entrance to the visible
      // header or leading items, without measuring or transforming the scroller.
      const feed=target.matches('.tm-feed');
      const community=target.matches('.tm-feed-page');
      const heading=community || list ? null : target.querySelector([
        '.tm-page-header h1','.tm-profile-heading','.tm-inbox-list h1','.tm-trip-header h1',
        '.tm-settings-nav-title','.tm-settings-content > header h1','.tm-auth-title',
        '.tm-story-head','.tm-explore-header h1','.tm-admin h1',
      ].join(','));
      const rows=list && !rapid ? Array.from(target.querySelectorAll(
        ':scope > :is(.tm-profile-story,.tm-log-entry,.tm-guide-reshare,.tm-feed-entry):nth-child(-n+3)',
      )) : [];
      let surface:Element|null=target;
      if(community)surface=target.querySelector('.tm-community-header');
      else if(feed)surface=target.querySelector(':scope > :is(.tm-feed-pending,.tm-feed-entry,.tm-empty)') ??
        target.querySelector('.tm-feed-tools');
      // Keep the search controls moving independently of incoming results.
      else if(target.matches('.tm-discover-page'))surface=target.querySelector('.tm-explore-header');
      else if(desktop)surface=target.querySelector([
        ':scope > header',':scope > .tm-page-header','.tm-inbox-conversation-heading',
        '.tm-inbox-list .tm-page-with-actions','.tm-plan-toolbar','.tm-day-heading',
      ].join(',')) ?? heading ?? target.querySelector('h2') ?? target.firstElementChild ?? target;
      const distance=cue==='back'?-12:cue==='forward'?12:0;
      const duration=rapid ? motion.fastMs : motion.standardMs;
      if(surface && !rows.includes(surface)){
        // Move the heading only once. In the community header the accessible
        // title is clipped, so the visible tabs carry the entire transition.
        const lead=desktop && (community || surface===heading);
        effect(surface,[
          {opacity:rapid ? .92 : desktop ? .76 : pane ? .63 : .78, ...(lead && {translate:'0 4px'})},
          {opacity:1,...(lead && {translate:'0 0'})},
        ],'arrive',duration);
      }
      if(heading && heading!==surface)effect(heading,[
        {translate:distance+'px '+(distance?0:5)+'px'},{translate:'0 0'},
      ],'heading',motion.sheetMs);
      // Combine translation and opacity per tile instead of nesting fading
      // layers. Rapid changes leave the grid still and only move the selection.
      rows.forEach((card,i)=>{
        const fade=desktop || card===surface;
        effect(card,[
          {translate:'0 '+(4+i*2)+'px',...(fade && {opacity:.74})},
          {translate:'0 0',...(fade && {opacity:1})},
        ],card===surface?'arrive':'row',motion.standardMs+i*15);
      });
      // Release references to rows and headings even if the route stays open.
      void Promise.allSettled(active.map(item=>item.finished)).then(()=>{
        active.length=0;
        media.removeEventListener('change',clear);
        document.removeEventListener('visibilitychange',clear);
      });
      return true;
    };
    media.addEventListener('change',clear);
    document.addEventListener('visibilitychange',clear);
    if(!present()){
      // Lazy routes initially contain only their Suspense fallback. Stop
      // listening as soon as the destination mounts or the gesture is stale.
      observer=new MutationObserver(present);
      observer.observe(root,{childList:true,subtree:true});
      timer=window.setTimeout(stopWatching,750);
    }
    return clear;
  },[pathname,search,overlay,action]);
}

// A local selection changes only one pane. Keep scroll, focus and controls
// stationary. Do not replay when background data arrives for the same choice.
export function usePanelMotion(
  pane:RefObject<HTMLElement | null>, value:string | undefined,
  name:'day' | 'notices' | 'library' | 'mailbox' | 'visits' | 'trips',
) {
  const previous=useRef(value);
  useLayoutEffect(()=>{
    const before=previous.current;
    previous.current=value;
    const node=pane.current;
    if (!node || before===undefined || value===undefined || before===value || !canMove()) return;
    const media=matchMedia(motionPreference);
    const animation=node.animate([{opacity:.64},{opacity:1}],{
      id:'tm-panel-'+name, duration:motion.standardMs, easing:motion.easing,
    });
    const stop=()=>animation.cancel();
    media.addEventListener('change',stop,{once:true});
    return ()=>{
      media.removeEventListener('change',stop);
      stop();
    };
  },[name,pane,value]);
}
