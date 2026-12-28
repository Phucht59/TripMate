// IntersectionObserver does not emit another entry for an unmoving post.
// Restart its dwell time when the tab returns.
export function observeFeedReads(read:(id:string)=>void){
  const timers=new Map<Element,number>();
  let active:IntersectionObserver|undefined;
  const clear=(node:Element)=>{window.clearTimeout(timers.get(node));timers.delete(node)};
  function stop(){
    active?.disconnect();
    active=undefined;
    timers.forEach(timer=>window.clearTimeout(timer));
    timers.clear();
  }
  function restart(){
    stop();
    if(document.hidden)return;
    const observer=new IntersectionObserver(entries=>{
      if(active!==observer)return;
      for(const entry of entries){
        const node=entry.target as HTMLElement;
        clear(node);
        const id=node.dataset.feedId;
        if(!id || entry.intersectionRatio<.35 || document.hidden)continue;
        timers.set(node,window.setTimeout(()=>{
          timers.delete(node);
          if(active!==observer || !node.isConnected || document.hidden || document.querySelector('dialog[open]'))return;
          read(id);
          observer.unobserve(node);
        },1200));
      }
    },{threshold:.35});
    active=observer;
    document.querySelectorAll('.tm-feed .tm-post[data-feed-id]').forEach(row=>observer.observe(row));
  }
  document.addEventListener('visibilitychange',restart);
  restart();
  return ()=>{document.removeEventListener('visibilitychange',restart);stop()};
}
