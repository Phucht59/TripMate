export type PrintStory={title:string;story:string;stats:string};
export type PageShape='portrait'|'landscape';

// Keep Vietnamese combining marks together even when wrapping an unbroken word.
function lines(ctx:CanvasRenderingContext2D,text:string,width:number){
  const rows:string[]=[];
  let line='';
  for(const word of text.trim().normalize().split(/\s+/u)){
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width){line=next;continue;}
    if(line)rows.push(line);
    line='';
    for(const {segment} of new Intl.Segmenter('vi').segment(word)){
      if(ctx.measureText(line+segment).width>width){rows.push(line);line=''}
      line+=segment;
    }
  }
  if(line)rows.push(line);
  return rows;
}

export async function drawRecap({title,story,stats}:PrintStory,shape:PageShape,cover?:Blob){
  await document.fonts.ready;
  const portrait=shape==='portrait';
  const canvas=document.createElement('canvas');
  const w=canvas.width=portrait?1080:1920,h=canvas.height=portrait?1920:1080;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('canvas');
  ctx.fillStyle='#fff8ed';ctx.fillRect(0,0,w,h);
  const sw=portrait?w:840,sh=portrait?790:h;
  if(cover){
    const image=await createImageBitmap(cover);
    try{
      const ratio=Math.max(sw/image.width,sh/image.height);
      const iw=sw/ratio,ih=sh/ratio;
      ctx.drawImage(image,(image.width-iw)/2,(image.height-ih)/2,iw,ih,0,0,sw,sh);
    }finally{image.close()}
  }else{
    const sky=ctx.createLinearGradient(0,0,0,sh);
    sky.addColorStop(0,'#e69f71');sky.addColorStop(1,'#ffe6af');
    ctx.fillStyle=sky;ctx.fillRect(0,0,sw,sh);
    ctx.fillStyle='#fff5cf';ctx.beginPath();ctx.arc(sw*.65,sh*.36,sw*.14,0,Math.PI*2);ctx.fill();
    for(const [i,color] of ['#bd5a3c','#82402d','#263f38','#142f2d'].entries()){
      const y=sh*(.44+.13*i);
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,sh);
      for(let x=0;x<=sw;x+=2){
        const u=x/sw;
        ctx.lineTo(x,y+sh*(.081*Math.sin(u*6+i*2)+.04*Math.sin(u*13+i)+.008*Math.cos(u*57+i)));
      }
      ctx.lineTo(sw,sh);ctx.fill();
    }
  }
  const x=portrait?84:sw+84;
  const top=(portrait?sh:0)+100;
  const width=w-x-84;
  const font=(size:number,weight:number)=>{ctx.font=weight+' '+size+'px "Inter Variable", Arial, sans-serif'};
  ctx.fillStyle='#b93f18';font(32,700);ctx.fillText('TripMate',x,top);
  ctx.fillRect(x,top+38,76,6);
  ctx.fillStyle='#1b302c';
  const end=h-170;
  let titleSize=88,storySize=46;
  for(;;){
    font(titleSize,740);const head=lines(ctx,title,width);
    font(storySize,430);const body=lines(ctx,story,width);
    const total=head.length*titleSize*1.23+body.length*storySize*1.47+46;
    if(total>end-top-96){
      if(titleSize<=36 && storySize<=24)throw new Error('recap-size');
      titleSize=Math.max(36,titleSize-4);storySize=Math.max(24,storySize-2);continue;
    }
    let y=top+96+(end-top-96-total)*.36;
    font(titleSize,740);
    for(const line of head){y+=titleSize*1.23;ctx.fillText(line,x,y)}
    y+=46;
    font(storySize,430);
    for(const line of body){y+=storySize*1.47;ctx.fillText(line,x,y)}
    break;
  }
  if(stats){
    ctx.fillStyle='#dfd6c7';ctx.fillRect(x,h-132,width,2);
    ctx.fillStyle='#82402d';font(32,640);ctx.fillText(stats,x,h-62,width);
  }
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(file=>file?resolve(file):reject(new Error('png')),'image/png'));
}
