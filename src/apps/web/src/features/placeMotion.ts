// A single public catalog thumbnail may be followed into its place. Keep only
// geometry for the current click, never media or a person's reading history.
let origin:{path:string;box:DOMRect;at:number}|undefined;

export function rememberCover(link:Element,path:string){
  origin=undefined;
  if(!/^\/places\/[\w-]+$/.test(path) || !link.closest('.tm-discover-page'))return;
  const image=link.querySelector<HTMLImageElement>('img[src^="/assets/catalog/"]');
  if(!image?.complete || !image.naturalWidth || matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const box=image.getBoundingClientRect();
  if(box.bottom>0 && box.top<innerHeight)origin={path,box,at:performance.now()};
}

export function enterCover(image:HTMLImageElement){
  const start=origin;
  origin=undefined;
  if(!start || start.path!==location.pathname || performance.now()-start.at>420 ||
    !image.animate || matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const to=image.getBoundingClientRect(),from=start.box;
  if(!to.width || !to.height || to.bottom<0 || to.top>=innerHeight)return;
  const scale=from.width/to.width;
  const similar=Math.abs(from.height/to.height/scale-1)<.28;
  const cover=image.closest('button');
  if(!cover)return;
  const animation=similar?cover.animate([
    {transformOrigin:'top left',transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+scale+')',opacity:.84},
    {transformOrigin:'top left',transform:'none',opacity:1},
  ],{duration:245,easing:'cubic-bezier(.22,.75,.22,1)'}):image.animate([{opacity:.5},{opacity:1}],{duration:145});
  const controller=new AbortController();
  for(const name of ['pointerdown','wheel','keydown','resize']){
    window.addEventListener(name,()=>animation.cancel(),{once:true,passive:true,signal:controller.signal});
  }
  animation.finished.then(()=>controller.abort(),()=>controller.abort());
}
