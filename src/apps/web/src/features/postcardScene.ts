import type {CardDesign,CardLayer,CardMemory} from '@tripmate/api-contract/journey';
import {landscape,inks,type CardPlace} from './postcardArt';

export const tones=['#e38559','#287d82','#855786','#ad5880','#679775'];
export const marks=['post','date','pin','plane','heart','star'] as const;
import {drawInk,drawPicture,memoryKey,pressPaper,strokeBox} from './postcardPress';
type Context=CanvasRenderingContext2D;
type Point={x:number;y:number};
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export const degrees=(v:number)=>((v%360+540)%360)-180;
export const dateOf=(place:CardPlace)=>place.day?.split('-').reverse().join(' · ')??place.destination;
export function initialCard(place:CardPlace,choice?:number,message?:string,en=false):CardDesign{
  const tone=choice??([...place.placeId].reduce((s,ch)=>s*13%997+ch.charCodeAt(0),0)%5);
  const area=place.destination||place.name;
  const title=(en?'A day in ':'Một ngày ở ')+area;
  const note=[place.name===area?'':place.name,place.day?dateOf(place):(place.country|| (place.placeId.startsWith('world-')?'':en?'Vietnam':'Việt Nam'))].filter(Boolean).join('   ·   ');
  return {version:1,layout:'travel',variation:0,tone,layers:[
    {kind:'text',x:.346,y:.829,rotation:0,scale:1.17,font:'book',align:'left',text:title.slice(0,140),color:inks[tone][6],label:false},
    {kind:'text',x:.346,y:.925,rotation:0,scale:.73,font:'type',align:'left',text:message?.trim()||note.slice(0,140),color:inks[tone][5],label:false},
    {kind:'stamp',mark:place.day?'date':'post',x:.885,y:.872,rotation:-12,scale:.8},
  ]};
}
export function innerCard(place:CardPlace,tone:number):CardDesign{
  return {version:1,layout:'letter',tone,variation:0,layers:[
    {kind:'text',text:place.destination+(place.day?'  ·  '+dateOf(place):''),font:'type',x:.29,y:.14,
      scale:.72,rotation:-3,label:false,color:inks[tone][5],align:'left'},
    {kind:'stamp',mark:'plane',x:.865,y:.79,rotation:39,scale:.54}
  ]};
}
// All shapes except freehand ink scale isotropically. The stored center is
// normalized so changing paper size keeps a layer anchored to the same point.
export function paperSize(ratio=150){
  const width=Math.min(1500,ratio*14),height=Math.round(width*100/ratio);
  return {width,height,fit:Math.min(width/1500,height/1000)};
}
export function layerScale(layer:CardLayer,fit:number){
  return layer.scale*(layer.kind==='drawing'?1:fit);
}
export function layerSize(layer:CardLayer){
  if(layer.kind==='drawing')return strokeBox(layer.lines);
  if(layer.kind==='stamp')return {w:276,h:276};
  if(layer.kind==='photo'||layer.kind==='memory')return {w:510,h:layer.kind==='photo'?438:540};
  const len=Math.max(1,...layer.text.split('\n').map(line=>[...line].length));
  const w=layer.align && layer.align!=='center'?850:clamp(46*len+54,146,850);
  return {w,h:layer.text.split('\n').length*86+26};
}
export function containsLayer(layer:CardLayer,point:Point,ratio?:number){
  const {width,height,fit}=paperSize(ratio);const zoom=layerScale(layer,fit);
  const {w,h}=layerSize(layer),angle=layer.rotation*Math.PI/180;
  const x=point.x-layer.x*width,y=point.y-layer.y*height;
  return Math.abs(x*Math.cos(angle)+y*Math.sin(angle))<=w*zoom/2+18 &&
    Math.abs(y*Math.cos(angle)-x*Math.sin(angle))<=h*zoom/2+18;
}
export function drawGround(place:CardPlace,layout:CardDesign['layout'],tone:number,variation:number,photo?:HTMLImageElement){
  const base=document.createElement('canvas');base.width=1500;base.height=1000;
  const c=base.getContext('2d')!;
  const palette=inks[tone];
  if(layout==='travel'||layout==='letter'||layout==='plain'){
    pressPaper(c,place,layout,palette,tone,variation);
    return base;
  }
  landscape(c,place,tone,variation,false);
  if(layout==='bleed'){
    // Print the local catalogue photograph in the selected ink palette.
    if(photo){
      const w=photo.naturalWidth,h=photo.naturalHeight,ratio=Math.max(1444/w,743/h);
      c.save();c.beginPath();c.rect(28,28,1444,743);c.clip();
      c.drawImage(photo,(1500-w*ratio)/2,28-(h*ratio-743)*(.29+variation%5*.09),w*ratio,h*ratio);
      c.restore();
      const pixels=c.getImageData(28,28,1444,743),p=pixels.data;
      const colors=[6,5,4,3,0,1,7].map(index=>[1,3,5].map(i=>parseInt(palette[index].slice(i,i+2),16)));
      for(let i=0;i<p.length;i+=4){
        const value=(p[i]*.3+p[i+1]*.55+p[i+2]*.15);
        const color=colors[Math.min(6,Math.floor(value/37))];
        for(let channel=0;channel<3;channel++)p[i+channel]=p[i+channel]*.38+color[channel]*.62;
      }
      c.putImageData(pixels,28,28);
    }
  }else if(layout==='paper'){
    c.fillStyle=palette[7];c.globalAlpha=.94;c.fillRect(0,0,1500,1000);
    c.globalAlpha=.18;c.fillStyle=palette[5];
    for(let x=24;x<1500;x+=31)for(let y=24;y<1000;y+=31)c.fillRect(x,y,3,3);
    c.globalAlpha=.6;
    for(let x=0;x<1500;x+=84){
      c.fillStyle=x%168?palette[2]:palette[5];
      for(const y of [0,980])c.fillRect(x,y,48,20);
    }
    c.globalAlpha=1;
  }
  return base;
}
const glyphs={
  heart:'M0 98C-190 -20 -64 -144 0 -68C64 -144 190 -20 0 98Z',
  pin:'M0 114Q-96 22 -86 -38A86 86 0 1 1 86 -38Q96 22 0 114ZM-33 -36A33 33 0 1 0 33 -36A33 33 0 1 0 -33 -36Z',
  star:'M0 -118L32 -34L122 -34L48 18L74 108L0 56L-74 108L-48 18L-122 -34L-32 -34Z',
  plane:'M0 -120Q16 -120 16 -30L106 28V53L14 24L10 80L40 103V115L0 107L-40 115V103L-10 80L-14 24L-106 53V28L-16 -30Q-16 -120 0 -120Z',
};
function drawSticker(c:Context,mark:typeof marks[number],place:CardPlace,palette:string[]){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=palette[5];c.strokeStyle=palette[5];c.lineWidth=4;
  if(mark==='post' || mark==='date'){
    for(const r of [115,125]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
    c.font='bold 27px system-ui';c.fillText(place.destination.toLocaleUpperCase('vi'),0,-59,184);
    c.fillText('TripMate',0,64);
    if(mark==='date'){c.font='bold 35px Georgia';c.fillText(dateOf(place),0,0,207)}
    else{
      c.fill(new Path2D('M-80 29L-39 -25L-14 -2L14 -37L83 29Z'));
      c.beginPath();c.arc(64,-21,11,0,Math.PI*2);c.fill();
    }
  }else{
    const path=new Path2D(glyphs[mark]);c.fillStyle=mark==='heart'?'#df513a':palette[5];
    c.strokeStyle='#fff7e7';c.lineJoin='round';c.lineWidth=24;c.stroke(path);c.fill(path,'evenodd');
  }
}
export function paintCard(c:Context,base:HTMLCanvasElement,place:CardPlace,art:CardDesign,images:Map<string,HTMLImageElement>,memories?:CardMemory[]){
  const {width,height,fit}=paperSize(art.ratio);
  c.save();c.scale(c.canvas.width/width,c.canvas.height/height);
  c.fillStyle=inks[art.tone][7];c.fillRect(0,0,width,height);
  if(!art.ratio || art.ratio===150)c.drawImage(base,0,0);
  else if(art.layout==='letter'||art.layout==='paper'){
    const scale=width/1500;
    c.drawImage(base,0,0,width,1000*scale);
    if(height>1000*scale){
      c.drawImage(base,0,560,1500,80,0,810*scale,width,height-990*scale);
      c.drawImage(base,0,820,1500,180,0,height-180*scale,width,180*scale);
    }else c.drawImage(base,0,820,1500,180,0,height-180*scale,width,180*scale);
  }else{
    const factor=Math.max(width/1500,height/1000);
    c.drawImage(base,(width-1500*factor)/2,(height-1000*factor)/2,1500*factor,1000*factor);
  }
  for(const layer of art.layers){
    const {w,h}=layerSize(layer);
    const scale=layerScale(layer,fit);
    c.save();c.translate(layer.x*width,layer.y*height);c.rotate(layer.rotation*Math.PI/180);c.scale(scale,scale);
    if(layer.kind==='text'){
      if(layer.label){c.fillStyle=layer.color.toLowerCase()==='#ffffff'?'#192424e6':'#fff9eae8';c.beginPath();c.roundRect(-w/2,-h/2,w,h,19);c.fill()}
      c.textAlign=layer.align??'center';c.textBaseline='middle';c.fillStyle=layer.color;
      c.font={pen:'italic 70px Georgia, serif',bold:'800 68px system-ui',book:'bold 80px Newsreader, Georgia, serif',
        type:'bold 52px monospace',poster:'900 79px system-ui'}[layer.font];
      const lines=layer.text.split('\n');
      const x=layer.align==='left'?17-w/2:layer.align==='right'?w/2-17:0;
      lines.forEach((line,n)=>c.fillText(layer.font==='poster'?line.toLocaleUpperCase('vi'):line,x,(n-(lines.length-1)/2)*86+4,w-34));
    }else if(layer.kind==='drawing')drawInk(c,layer);
    else if(layer.kind==='photo'||layer.kind==='memory'){
      const memory=layer.kind==='memory'?memories?.find(m=>memoryKey(m)===memoryKey(layer)):undefined;
      drawPicture(c,layer,w,h,images.get(layer.kind==='photo'?layer.image:memory?.image??''),memory);
    }else drawSticker(c,layer.mark,place,inks[art.tone]);
    c.restore();
  }
  if(art.layout==='bleed' && place.photoCredit){
    const {author,title,license}=place.photoCredit;
    c.fillStyle=inks[art.tone][7];
    c.fillRect(0,height-30,width,30);
    c.fillStyle=inks[art.tone][6];c.textAlign='center';c.textBaseline='middle';
    c.font='500 18px system-ui';
    c.fillText([title,author,license,'Crop + tint','heytripmate.me/places/'+place.placeId].join('  ·  '),width/2,height-15,width-50);
  }
  c.restore();
}
export async function readPhoto(file:File){
  if(file.size<12 || file.size>20*1024*1024)throw Error('file');
  // Some photo pickers leave File.type empty. Identify only raster images
  // by their file signature, then decode and redraw before any upload.
  const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
  const magic=String.fromCharCode(...bytes);
  const format=bytes[0]===255 && bytes[1]===216 && bytes[2]===255?'jpeg':
    bytes[0]===137 && magic.slice(1,4)==='PNG'?'png':
    magic.startsWith('RIFF') && magic.slice(8,12)==='WEBP'?'webp':
    magic.slice(4,8)==='ftyp' && /^(avif|avis|heic|heix|heim|mif1)$/.test(magic.slice(8,12))
      ? (magic.slice(8,10)==='av'?'avif':'heic'):null;
  if(!format)throw Error('file');
  const url=URL.createObjectURL(file.slice(0,file.size,'image/'+format));
  try{
    const image=new Image();image.src=url;await image.decode();
    const canvas=document.createElement('canvas');
    for(const max of [1000,800,620,450]){
      const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const encoded=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',.79));
      if(encoded?.type==='image/webp'){
        if(encoded.size>=93000)continue;
        const {plainFrame}=await import('@/lib/photoCodec');
        const frame=await plainFrame(encoded);
        return new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();
          reader.onerror=()=>reject(reader.error);
          reader.onload=()=>resolve(String(reader.result));
          reader.readAsDataURL(frame);
        });
      }
      const data=canvas.toDataURL('image/jpeg',.75);
      if(data.length<125000 && data.startsWith('data:image/jpeg;'))return data;
    }
    throw Error('too-large');
  }finally{URL.revokeObjectURL(url)}
}
