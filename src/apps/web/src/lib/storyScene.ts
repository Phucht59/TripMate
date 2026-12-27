// One coordinate space for touch, the preview and the published portrait.
// Keep the original photo transient. Only the flattened WebP leaves the device.
export const frameW=900, frameH=1600;
export type Point={x:number;y:number};
export type PhotoPosition=Point & {zoom:number};
export type StoryType='modern'|'serif'|'mono';
export type TravelMark='ticket'|'tape'|'seal';
export type Letter=Point & {text:string;color:string;size:number;style:StoryType;badge:boolean;angle?:number;mark?:TravelMark};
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
export function newMark(mark:TravelMark,index:number,en:boolean):Letter{
  const ticket=mark==='ticket',seal=mark==='seal';
  return {...newLetter(index),mark,angle:ticket?-8:seal?10:-5,size:ticket?56:seal?48:64,
    style:ticket?'mono':seal?'modern':'serif',badge:true,color:ticket?inks[2]:seal?inks[4]:inks[0],
    text:ticket?(en?'One way':'Một chiều'):seal?(en?'Wander':'Đi trốn'):(en?'Wish you were here':'Nhớ nơi này')};
}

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
export type TextBox={left:number;top:number;w:number;h:number;angle:number;width:number;height:number};
export function hitLetter(box:TextBox,p:Point){
  const x=p.x-box.left-box.w/2,y=p.y-box.top-box.h/2;
  const c=Math.cos(box.angle),s=Math.sin(box.angle);
  return Math.abs(x*c+y*s)<=box.width/2+15 && Math.abs(y*c-x*s)<=box.height/2+15;
}
function wrap(ctx:CanvasRenderingContext2D,content:string,maxWidth:number){
  const lines:string[]=[];
  for(const part of content.split('\n')){
    let line='';
    for(const token of part.split(/(\s+)/)){
      if(!token)continue;
      if(ctx.measureText(line+token).width>maxWidth && line.trim()){
        lines.push(line.trim());line='';
      }
      if(ctx.measureText(token).width>maxWidth){
        for(const ch of Array.from(token)){
          if(ctx.measureText(line+ch).width>maxWidth){lines.push(line);line=''}
          line+=ch;
        }
      }else line+=token;
    }
    lines.push(line.trim());
  }
  return lines;
}
// Print in the same coordinate space for the on-screen proof and the final
// image. Nothing is added from a user's location, account, clock or EXIF.
function printMark(ctx:CanvasRenderingContext2D,l:Letter,w:number,h:number){
  const ink=l.color===inks[1]?'#fff7dc':'#142734';
  ctx.save();
  ctx.translate(-w/2,-h/2);
  ctx.fillStyle=l.color;
  ctx.strokeStyle=ink;
  ctx.lineWidth=4;
  ctx.lineCap='round';
  ctx.shadowColor='#06142738';ctx.shadowOffsetY=3;ctx.shadowBlur=7;
  ctx.beginPath();
  if(l.mark==='ticket'){
    // A clipped ticket stub with a perforated edge and tiny flight trail.
    ctx.moveTo(10,0);ctx.lineTo(w-10,0);ctx.lineTo(w,10);ctx.lineTo(w,h/2-15);
    ctx.arc(w,h/2,15,-Math.PI/2,Math.PI/2,true);
    ctx.lineTo(w,h-10);ctx.lineTo(w-10,h);ctx.lineTo(10,h);ctx.lineTo(0,h-10);
    ctx.arc(0,h/2,15,Math.PI/2,-Math.PI/2,true);ctx.lineTo(0,10);ctx.closePath();
    ctx.fill();ctx.shadowColor='transparent';
    ctx.setLineDash([6,10]);ctx.beginPath();ctx.moveTo(102,7);ctx.lineTo(102,h-7);ctx.stroke();
    ctx.setLineDash([]);ctx.translate(56,h/2);ctx.rotate(-.42);ctx.fillStyle=ink;
    ctx.fill(new Path2D('M-29 -3 L-21 -3 L-16 0 L-14 -2 L-19 -23 L-11 -23 L5 -4 L25 -4 Q35 0 25 4 L5 4 L-11 23 L-19 23 L-14 2 L-16 0 L-21 3 L-29 3 Z'));
  }else if(l.mark==='seal'){
    ctx.roundRect(0,0,w,h,Math.min(w,h)/2);ctx.fill();
    ctx.shadowColor='transparent';ctx.beginPath();ctx.roundRect(9,9,w-18,h-18,Math.min(w,h)/2);ctx.stroke();
    ctx.translate(w/2,40);ctx.beginPath();ctx.arc(0,0,13,Math.PI,Math.PI*2);ctx.stroke();
    for(let i=-2;i<=2;i++){
      const a=i*.68;
      ctx.beginPath();ctx.moveTo(Math.sin(a)*20,-Math.cos(a)*20);ctx.lineTo(Math.sin(a)*25,-Math.cos(a)*25);ctx.stroke();
    }
    ctx.beginPath();ctx.moveTo(-46,1);ctx.lineTo(46,1);ctx.stroke();
    ctx.translate(0,h-72);ctx.stroke(new Path2D('M-42 0 Q-35 -10 -28 0 T-14 0 T0 0 T14 0 T28 0 T42 0'));
  }else{
    ctx.moveTo(9,0);ctx.lineTo(w-7,0);
    for(let i=1;i<=12;i++)ctx.lineTo(w-(i%2?2:11),i*h/12);
    ctx.lineTo(7,h);
    for(let i=1;i<=12;i++)ctx.lineTo(i%2?0:9,h-i*h/12);
    ctx.closePath();ctx.globalAlpha=.92;ctx.fill();
  }
  ctx.restore();
  return ink;
}

function paintLetter(ctx:CanvasRenderingContext2D,l:Letter):TextBox{
  ctx.save();
  const style=l.style==='modern'?'750 $px system-ui, sans-serif':l.style==='serif'?'italic bold $px Newsreader, "Times New Roman", serif':'bold $px monospace';
  const mark=l.badge && l.mark;
  const ticket=mark==='ticket',seal=mark==='seal';
  const insetX=ticket?156:seal?116:mark?82:48;
  const insetY=ticket?72:seal?100:mark?28:24;
  const angle=(l.angle??0)*Math.PI/180;
  const ac=Math.abs(Math.cos(angle)),as=Math.abs(Math.sin(angle));
  let size=l.size,lines:string[]=[],height=0,width=0,scale=1,w=0,h=0;
  do{
    ctx.font=style.replace('$',String(size));
    lines=wrap(ctx,l.text.trim(),808-insetX);
    width=Math.max(mark?168:90,...lines.map(line=>ctx.measureText(line).width))+insetX;
    height=lines.length*size*1.32+insetY;
    w=ac*width+as*height;h=as*width+ac*height;
    scale=Math.min(1,(frameW-28)/w,1264/h);
    if(scale>=1 || size<=21)break;
    size-=3;
  }while(size>0);
  w*=scale;h*=scale;
  const cx=clamp(l.x,14+w/2,frameW-14-w/2),cy=clamp(l.y,115+h/2,frameH-64-h/2);
  ctx.translate(cx,cy);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  let ink=l.color;
  if(mark)ink=printMark(ctx,l,width,height);
  else if(l.badge){
    ctx.fillStyle=l.color===inks[1]?'#fffdf4f5':'#10151ae6';
    ctx.beginPath();ctx.roundRect(-width/2,-height/2,width,height,25);ctx.fill();
  }else{
    ctx.shadowOffsetY=3;ctx.shadowColor=l.color===inks[1]?'#ffffffb0':'#000b';ctx.shadowBlur=10;
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
  lines.forEach((line,i)=>ctx.fillText(line,ticket?47:0,(i+.55-lines.length/2)*size*1.32+(seal?4:0)));
  ctx.restore();
  return {left:cx-w/2,top:cy-h/2,w,h,angle,width:width*scale,height:height*scale};
}

export function markProof(mark:TravelMark,en:boolean){
  const canvas=document.createElement('canvas');canvas.width=354;canvas.height=175;
  const ctx=canvas.getContext('2d');
  if(!ctx)return '';
  const letter=newMark(mark,0,en);
  const box=paintLetter(ctx,letter);
  const scale=Math.min(325/box.w,155/box.h);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.scale(scale,scale);ctx.translate(-letter.x,-letter.y);
  paintLetter(ctx,letter);
  return canvas.toDataURL('image/png');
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
