// One coordinate space for touch, the preview and the published portrait.
// Keep the original photo transient. Only the flattened WebP leaves the device.
export const frameW=900, frameH=1600;
export type Point={x:number;y:number};
export type PhotoPosition=Point & {zoom:number};
export type StoryType='modern'|'serif'|'mono';
export type Letter=Point & {text:string;color:string;size:number;style:StoryType;badge:boolean};
export type StoryScene={photo:PhotoPosition;letters:Letter[];backdrop:number};
export type Dimensions={width:number;height:number};
export const skies=[
  ['#1d3440','#734839'],['#101418','#101418'],['#ffdfc1','#ec835a'],
  ['#9ee0dd','#17455b'],['#eedcff','#8c74a6'],['#fffdf1','#ded9c6']
];
export const inks=['#ffffff','#161923','#ffc768','#ff9cba','#90f4dd','#acd5ff'];
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(n,hi));
export const initialPhoto=():PhotoPosition=>({zoom:1,x:450,y:800});
export const blankScene=():StoryScene=>({photo:initialPhoto(),letters:[],backdrop:0});
export const newLetter=(index:number):Letter=>({x:450,y:[955,650,1200,365][index]??830,text:'',color:inks[0],size:76,style:'modern',badge:false});

export function photoBounds(image:Dimensions,photo:PhotoPosition){
  const scale=Math.min(frameW/image.width,frameH/image.height)*photo.zoom;
  const w=image.width*scale,h=image.height*scale;
  return {left:photo.x-w/2,top:photo.y-h/2,w,h};
}
export function limitPhoto(image:Dimensions,changed:PhotoPosition){
  const zoom=clamp(changed.zoom,.48,6);
  const {w,h}=photoBounds(image,{...changed,zoom});
  // At least part of the image stays in reach even when it's a panorama.
  const x=clamp(changed.x,Math.min(120,w*.5)-w/2,frameW+w/2-Math.min(120,w*.5));
  const y=clamp(changed.y,Math.min(120,h*.5)-h/2,frameH+h/2-Math.min(120,h*.5));
  return {zoom,x,y};
}
export function scaleAt(image:Dimensions,start:PhotoPosition,zoom:number,anchor:Point,to=anchor){
  const next=clamp(zoom,.48,6),ratio=next/start.zoom;
  return limitPhoto(image,{zoom:next,x:to.x+(start.x-anchor.x)*ratio,y:to.y+(start.y-anchor.y)*ratio});
}
export type TextBox={left:number;top:number;w:number;h:number};
function wrap(ctx:CanvasRenderingContext2D,content:string){
  const lines:string[]=[];
  for(const part of content.split('\n')){
    let line='';
    for(const token of part.split(/(\s+)/)){
      if(!token)continue;
      if(ctx.measureText(line+token).width>760 && line.trim()){
        lines.push(line.trim());line='';
      }
      if(ctx.measureText(token).width>760){
        for(const ch of Array.from(token)){
          if(ctx.measureText(line+ch).width>760){lines.push(line);line=''}
          line+=ch;
        }
      }else line+=token;
    }
    lines.push(line.trim());
  }
  return lines;
}
function paintLetter(ctx:CanvasRenderingContext2D,l:Letter):TextBox{
  ctx.save();
  const style=l.style==='modern'?'750 $px system-ui, sans-serif':l.style==='serif'?'italic bold $px Georgia, serif':'bold $px monospace';
  let size=l.size,lines:string[]=[];
  do{
    ctx.font=style.replace('$',String(size));
    lines=wrap(ctx,l.text.trim());
    if(lines.length*size*1.32<1240 || size<=21)break;
    size-=3;
  }while(size>0);
  const widths=lines.map(line=>ctx.measureText(line).width);
  const lineHeight=size*1.32,w=Math.max(90,...widths)+48,h=lines.length*lineHeight+24;
  const cx=clamp(l.x,14+w/2,frameW-14-w/2),cy=clamp(l.y,115+h/2,frameH-64-h/2);
  const left=cx-w/2,top=cy-h/2;
  if(l.badge){
    ctx.fillStyle=l.color===inks[1]?'#fffdf4f5':'#10151ae6';
    ctx.beginPath();ctx.roundRect(left,top,w,h,25);ctx.fill();
  }else{
    ctx.shadowOffsetY=3;ctx.shadowColor=l.color===inks[1]?'#ffffffb0':'#000b';ctx.shadowBlur=10;
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=l.color;
  lines.forEach((line,i)=>ctx.fillText(line,cx,top+12+(i+.55)*lineHeight));
  ctx.restore();
  return {left,top,w,h};
}

export function paintStory(ctx:CanvasRenderingContext2D,image:HTMLImageElement|ImageBitmap,scene:StoryScene){
  ctx.save();
  ctx.scale(ctx.canvas.width/frameW,ctx.canvas.height/frameH);
  const [top,bottom]=skies[scene.backdrop]??skies[0];
  const g=ctx.createLinearGradient(0,0,frameW*.35,frameH);
  g.addColorStop(0,top);g.addColorStop(1,bottom);
  ctx.fillStyle=g;ctx.fillRect(0,0,frameW,frameH);
  if(!scene.backdrop){
    // Frosted edge colours from this photo. A tiny intermediate works on
    // browsers without canvas filters and never requires an extra download.
    const tiny=document.createElement('canvas');tiny.width=7;tiny.height=12;
    const small=tiny.getContext('2d');
    if(small){
      small.drawImage(image,0,0,7,12);
      ctx.globalAlpha=.6;ctx.drawImage(tiny,-40,-40,frameW+80,frameH+80);
      ctx.globalAlpha=1;
      ctx.fillStyle='#07111755';ctx.fillRect(0,0,frameW,frameH);
    }
  }
  const rect=photoBounds(image,scene.photo);
  ctx.drawImage(image,rect.left,rect.top,rect.w,rect.h);
  const boxes=scene.letters.map(l=>paintLetter(ctx,l));
  ctx.restore();
  return boxes;
}
