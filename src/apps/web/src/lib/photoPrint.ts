export type PrintFrame='photo'|'paper'|'film';
export type PrintLook='original'|'sun'|'sea'|'silver';
export type PrintSettings={frame:PrintFrame;look:PrintLook;strength:number;line:string};
export const frames:PrintFrame[]=['photo','paper','film'];
export const looks:PrintLook[]=['original','sun','sea','silver'];
export const plainPrint:PrintSettings={frame:'photo',look:'original',strength:80,line:''};

// Work from the original each time. Both the contact sheet and the final
// photo use these same curves, including on browsers without canvas filters.
export function shade(pixels:Uint8ClampedArray,look:PrintLook,strength:number){
  if(look==='original'||!strength)return;
  const amount=Math.min(1,Math.max(0,strength/100));
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    const luminance=.26*r+.64*g+.10*b;
    const lift=1-luminance/255;
    if(look==='silver'){
      const value=1.12*luminance-8;
      pixels[i]=r+(value+4-r)*amount;
      pixels[i+1]=g+(value+2-g)*amount;
      pixels[i+2]=b+(value-b)*amount;
    }else if(look==='sun'){
      pixels[i]=r+(23-9*lift+(luminance-r)*.08)*amount;
      pixels[i+1]=g+(5+4*lift+(luminance-g)*.1)*amount;
      pixels[i+2]=b+(-17+31*lift+(luminance-b)*.16)*amount;
    }else{
      pixels[i]=r+(-16+19*lift+(luminance-r)*.2)*amount;
      pixels[i+1]=g+(10+7*lift+(luminance-g)*.12)*amount;
      pixels[i+2]=b+(19-4*lift+(luminance-b)*.08)*amount;
    }
  }
}

export function printPhoto(canvas:HTMLCanvasElement,source:HTMLImageElement,style:PrintSettings,limit:number){
  const {look,frame,strength,line}=style;
  const ratio=source.naturalHeight/source.naturalWidth;
  const margin=frame==='film'?52:frame==='paper'?36:0;
  const footer=frame==='photo'?0:line.trim()?140:frame==='film'?52:90;
  const w=1000,h=Math.round((w-2*margin)*ratio)+margin+footer;
  const scale=Math.min(limit/Math.max(w,h),source.naturalWidth/(w-2*margin));
  canvas.width=Math.max(1,Math.round(w*scale));
  canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('Canvas');
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(canvas.width/w,canvas.height/h);
  ctx.drawImage(source,margin,margin,w-2*margin,h-margin-footer);
  if(look!=='original' && strength){
    const raw=ctx.getImageData(0,0,canvas.width,canvas.height);
    shade(raw.data,look,strength);
    ctx.putImageData(raw,0,0);
  }
  if(frame==='photo')return;
  const film=frame==='film';
  ctx.fillStyle=film?'#13161c':'#fff6df';
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(margin,margin,w-2*margin,h-margin-footer);ctx.fill('evenodd');
  ctx.fillStyle=film?'#ffd599':'#21343a';
  if(film){
    for(let x=margin;x<w-margin;x+=60){
      for(const y of [15,h-37]){
        ctx.beginPath();ctx.roundRect(x,y,36,21,5);ctx.fill();
      }
    }
  }else{
    // Sunset postmark, printed without a date or geolocation.
    ctx.save();
    ctx.translate(w-112,h-footer/2);ctx.rotate(-.13);ctx.strokeStyle='#a84922';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(0,0,34,0,2*Math.PI);ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,13,Math.PI,2*Math.PI);ctx.stroke();
    ctx.stroke(new Path2D('M-22 0 H22 M-16 8 H16 M-8 16 H8 M-78 -9 Q-68 -16 -58 -9 T-38 -9 M-78 3 Q-68 -4 -58 3 T-38 3 M-78 15 Q-68 8 -58 15 T-38 15'));
    ctx.restore();
  }
  if(line.trim()){
    const family=film?'monospace':'Newsreader, "Times New Roman",serif';
    const font='600 ';
    const size=film?43:55;
    ctx.font=font+size+'px '+family;
    const factor=Math.min(1,(film?890:740)/Math.max(1,ctx.measureText(line.trim()).width));
    ctx.font=font+(size*factor)+'px '+family;
    ctx.textBaseline='middle';ctx.fillText(line.trim(),margin+9,h-footer/2-(film?19:0));
  }
}
