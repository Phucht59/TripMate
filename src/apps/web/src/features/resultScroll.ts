// A post may move while the tab is hidden. Save only its ID and geometry.
// Always resolve it against the newly authorized cards, never the old DOM.
export function postAnchor() {
  const row = Array.from(document.querySelectorAll<HTMLElement>('.tm-discovery-content [data-feed-id], .tm-place-post-grid [data-feed-id]'))
    .find(item => item.getBoundingClientRect().bottom > 120 && item.getBoundingClientRect().top < innerHeight);
  return row && { id: row.dataset.feedId, top: row.getBoundingClientRect().top };
}

export function returnToResults(top: number, anchor?: ReturnType<typeof postAnchor>) {
  const row = anchor && Array.from(document.querySelectorAll<HTMLElement>('[data-feed-id]'))
    .find(item => item.dataset.feedId === anchor.id);
  if (row && anchor) window.scrollBy(0, row.getBoundingClientRect().top - anchor.top);
  else window.scrollTo(0, top);
}

// Results above a returning reader can acquire a world search panel after
// the debounce. Follow the selected tile until the reader interacts.
export function alignResult(anchor:{id:string;top:number}){
  const node=Array.from(document.querySelectorAll<HTMLElement>('.tm-discovery-content [data-result]'))
    .find(row=>row.dataset.result===anchor.id);
  if(!node)return;
  const align=()=>{
    if(!node.isConnected)return;
    const delta=node.getBoundingClientRect().top-anchor.top;
    if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
  };
  align();
  const observer=new ResizeObserver(align);
  observer.observe(document.body);
  const root=node.closest('.tm-discovery-content');
  if(root)observer.observe(root);
  const events=['wheel','pointerdown','keydown','touchstart'];
  const timer=window.setTimeout(stop,2900);
  function stop(){
    observer.disconnect();
    window.clearTimeout(timer);
    for(const event of events)window.removeEventListener(event,stop);
  }
  for(const event of events)window.addEventListener(event,stop,{passive:true});
  return stop;
}
