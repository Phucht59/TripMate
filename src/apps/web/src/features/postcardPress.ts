import type {CardLayer,CardMemory} from '@tripmate/api-contract/journey';
import {landscape,type CardPlace} from './postcardArt';

type Context=CanvasRenderingContext2D;
type Drawing=Extract<CardLayer,{kind:'drawing'}>;
type Picture=Extract<CardLayer,{kind:'photo'|'memory'}>;
export const memoryKey=({source,id}:Pick<CardMemory,'source'|'id'>)=>source+':'+id;
export function strokeBox(lines:Drawing['lines']){
  let x=1500,y=1500,r=0,b=0;
  for(const line of lines)for(let k=0;k<line.length;k+=2){
    x=Math.min(x,line[k]);y=Math.min(y,line[k+1]);r=Math.max(r,line[k]);b=Math.max(b,line[k+1]);
  }
  return {cx:(x+r)/2,cy:(y+b)/2,w:r-x+38,h:b-y+38};
}
export function drawInk(c:Context,layer:Drawing){
  const {cx,cy}=strokeBox(layer.lines);
  c.translate(-cx,-cy);c.strokeStyle=layer.color;c.lineWidth=layer.thickness;c.lineCap=c.lineJoin='round';
  for(const line of layer.lines){
    c.beginPath();c.moveTo(line[0],line[1]);
    for(let i=2;i<line.length-2;i+=2)c.quadraticCurveTo(line[i],line[i+1],(line[i]+line[i+2])/2,(line[i+1]+line[i+3])/2);
    c.lineTo(line.at(-2)!+.01,line.at(-1)!);c.stroke();
  }
}
function perforate(c:Context,w:number,h:number){
  c.beginPath();c.rect(0,0,w,h);
  for(let x=10;x<w;x+=20)for(const y of [0,h]){c.moveTo(x+5,y);c.arc(x,y,5,0,Math.PI*2,true)}
  for(let y=10;y<h;y+=20)for(const x of [0,w]){c.moveTo(x+5,y);c.arc(x,y,5,0,Math.PI*2,true)}
  c.fill('evenodd');
}
export function pressPaper(c:Context,place:CardPlace,layout:'plain'|'letter'|'travel',palette:string[],tone:number,variation:number){
  const [, ,accent,,,ink,dark,paper]=palette;
  c.fillStyle=paper;c.fillRect(0,0,1500,1000);
  const band=(y:number)=>{
    for(let i=0;i<35;i++){
      c.fillStyle=i%2?ink:accent;c.beginPath();c.moveTo(i*44,y);c.lineTo(i*44+20,y);
      c.lineTo(i*44+10,y+14);c.lineTo(i*44-10,y+14);c.fill();
    }
  };
  if(layout==='travel'){
    c.save();c.translate(8,2);c.scale(.99,.963);landscape(c,place,tone,variation,false);c.restore();
    c.save();c.translate(73,63);c.fillStyle=paper;c.fillRect(0,0,273,55);
    c.font='bold 25px monospace';c.fillStyle=dark;c.fillText('T R I P M A T E',22,37,226);c.restore();
    c.save();c.strokeStyle=ink;c.lineWidth=3;c.beginPath();c.moveTo(1183,795);c.lineTo(1183,957);c.stroke();
    for(let i=0;i<3;i++){c.globalAlpha=.43;c.stroke(new Path2D('M1010 '+(847+i*24)+' q43 -19 86 0t86 0t86 0'))}
    c.restore();
  }else if(layout==='letter'){
    band(0);band(986);
    c.save();c.translate(1163,76);c.rotate(.092);
    c.fillStyle='#fffefa';c.shadowColor='#413a2740';c.shadowBlur=11;c.shadowOffsetY=5;
    perforate(c,240,260);c.shadowColor='transparent';
    c.save();c.beginPath();c.rect(15,15,210,185);c.clip();c.translate(-54,6);c.scale(.235,.255);
    landscape(c,place,tone,variation,false);c.restore();
    c.fillStyle=dark;c.font='bold 23px monospace';c.textAlign='center';c.fillText(place.destination.toLocaleUpperCase('vi'),120,232,198);
    c.restore();
    c.save();c.translate(1080,255);c.rotate(-.23);c.globalAlpha=.68;c.strokeStyle=ink;c.lineWidth=3;
    for(let i=0;i<4;i++)c.stroke(new Path2D('M-100 '+(i*23)+' q49 -24 98 0t98 0t98 0'));
    c.restore();
    c.fillStyle=ink;c.font='bold 24px monospace';c.fillText('T R I P M A T E   /   '+(place.countryCode??(place.placeId.startsWith('world-')?'WORLD':'VN')).toUpperCase().split('').join(' '),69,931,525);
    c.textAlign='right';c.fillText(place.name.toUpperCase(),1428,931,827);
  }
  // Ink flecks stay stable when the foreground, rotation or type changes.
  let seed=variation+43;
  const random=()=>((seed=seed*48271%2147483647)/2147483647);
  c.fillStyle=dark;c.globalAlpha=.056;
  for(let n=0;n<18000;n++)c.fillRect(random()*1500,random()*1000,1+random()*2,1+random()*2);
  c.globalAlpha=1;
}
function wrap(c:Context,text:string,width:number,limit:number){
  const words=text.trim().split(/\s+/),lines=[''];
  for(const word of words){
    const candidate=(lines.at(-1)+' '+word).trim();
    if(c.measureText(candidate).width<=width||!lines.at(-1))lines[lines.length-1]=candidate;
    else if(lines.length===limit){lines[limit-1]=lines[limit-1].replace(/.{1,2}$/u,'…');break}
    else lines.push(word);
  }
  return lines;
}
export function drawPicture(c:Context,layer:Picture,w:number,h:number,img?:HTMLImageElement,memory?:CardMemory){
  const {frame,crop={zoom:1,x:0,y:0}}=layer;
  const attached=layer.kind==='memory';
  const caption=attached&&!!memory?.text;
  const inset=frame==='ink'?10:frame==='instant'?18:0;
  const radius=frame==='round'?Math.min(w,h)*.24:1;
  c.translate(-w/2,-h/2);
  c.fillStyle=frame==='ink'?'#182326':'#fffcf3';c.shadowColor='#1b172742';c.shadowBlur=18;c.shadowOffsetY=10;
  c.beginPath();c.roundRect(0,0,w,h,radius);c.fill();c.shadowColor='transparent';
  c.save();c.beginPath();c.roundRect(inset,inset,w-inset*2,h-inset*2,Math.max(0,radius-inset));c.clip();
  const dx=w-2*inset,dy=h-inset*2-(caption?112:frame==='instant'?36:0);
  if(img){
    const ratio=Math.max(dx/img.width,dy/img.height)*crop.zoom,iw=img.width*ratio,ih=img.height*ratio;
    c.save();c.beginPath();c.rect(inset,inset,dx,dy);c.clip();
    c.drawImage(img,inset+(dx-iw)*(1+crop.x)/2,inset+(dy-ih)*(1+crop.y)/2,iw,ih);c.restore();
  }
  if(attached){
    const y=img?inset+dy:inset;
    c.fillStyle='#fff9ec';if(!img||caption)c.fillRect(inset,y,dx,h-inset-y);
    c.fillStyle='#253534';c.textBaseline='middle';c.textAlign='center';
    if(!img){c.font='italic 90px Georgia';c.fillText('“',w/2,86)}
    c.font=img?'bold 31px Georgia':'italic 41px Georgia';
    const lines=wrap(c,memory?.text||(!img?'—':''),dx-66,img?2:5);
    lines.forEach((line,i)=>c.fillText(line,w/2,(img?y+55:h*.53)+(i-(lines.length-1)/2)*(img?38:51),dx-55));
    if(memory && !img){c.font='22px monospace';c.fillText(new Date(memory.createdAt).toLocaleDateString('vi-VN'),w/2,h-52)}
  }
  c.restore();
  if(frame==='tape'){c.save();c.translate(w/2,0);c.rotate(-.075);c.fillStyle='#f1db9bcf';c.fillRect(-105,-23,210,52);c.restore()}
}
