import { canMove, motion as timing, motionPreference } from '@/lib/motion';

// The dock expands around its lower edge. Keep text invisible during the
// compressed part of the motion and let a second tap reverse the actual frame.
const motions = new WeakMap<HTMLElement, { body:Animation; labels:Animation[]; closing:boolean }>();

export function expandGlass(surface: HTMLElement, anchor: HTMLElement) {
  if (!canMove() || !surface.animate || !anchor.offsetWidth) return;
  const from = anchor.getBoundingClientRect();
  const to = surface.getBoundingClientRect();
  if (!to.height || !to.width) return;
  const dock = surface.tagName === 'DIALOG';
  const width = Math.min(1, from.width/to.width);
  const height = Math.min(1, from.height/to.height);
  const x = from.left + from.width/2 - to.left - to.width/2;
  const y = from.bottom - to.bottom;
  surface.style.transformOrigin = 'center bottom';
  const frame = (offset:number, dx:number, dy:number, sx:number, sy:number, radius:number) => ({
    offset, easing:offset === .17 ? 'cubic-bezier(.42,0,.78,.6)' : offset === .38 ? 'cubic-bezier(.12,.45,.35,1)' : 'ease-in-out',
    transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')',
    borderRadius: radius/sx+'px / '+radius/sy+'px',
  });
  const radius = parseFloat(getComputedStyle(surface).borderTopLeftRadius) || 20;
  const body = surface.animate([
    frame(0,x,y,width,height,from.height/2),
    frame(.17,x,y,width*1.025,height*1.06,from.height/2),
    frame(.38,x*.58,y*.55,Math.max(.84,width*.96),.54,27),
    frame(.68,0,-2,.985,1.035,Math.min(radius+4,28)),
    frame(.87,0,0,1.003,.994,radius),
    frame(1,0,0,1,1,radius),
  ], { duration:timing.expandMs, easing:'linear' });
  const labels = Array.from(surface.querySelectorAll(dock ? '.tm-dialog-header,.tm-dialog-body' : 'a'),
    el => el.animate([{opacity:0},{opacity:0,offset:.44},{opacity:1,offset:.8},{opacity:1}],{duration:timing.expandMs}));
  if (dock) labels.push(surface.animate([
    { boxShadow:'inset 0 0 0 1px #ffffff35' },
    { boxShadow:'inset 0 0 52px 9px #ffffff52', offset:.2 },
    { boxShadow:'inset 0 1px 0 #ffffff00' },
  ], {duration:timing.expandMs}));
  const state = { body, labels, closing:false };
  motions.set(surface,state);
  const preference = matchMedia(motionPreference);
  const stop = () => { for (const a of [body,...labels]) a.finish(); };
  preference.addEventListener('change',stop,{once:true});
  const release = () => preference.removeEventListener('change',stop);
  body.onfinish = body.oncancel = release;
}

export function foldGlass(surface:HTMLElement, close:()=>void) {
  const motion = motions.get(surface);
  if (!motion || !canMove()) return close();
  if (motion.closing) return;
  motion.closing = true;
  const {body, labels} = motion;
  for (const animation of [body,...labels]) {
    animation.playbackRate = -1.45;
    animation.play();
  }
  const done = () => { if (motions.get(surface) === motion) close(); };
  void body.finished.then(done,done);
}
