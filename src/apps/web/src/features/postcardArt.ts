export type CardPlace={country?:string;countryCode?:string;name:string;destination:string;placeId:string;category:string;photo?:string;photoCredit?:{title:string;url:string;license:string;author:string};coordinates?:[number,number]|null;day?:string};
type Painter=CanvasRenderingContext2D;
// All inks work with the same screen print. Draw at export size so
// neither font substitution nor a different crop changes the saved picture.
export const inks=[
  ['#ffd296','#ffeabd','#ec602f','#e38559','#994239','#602936','#2e2332','#fff7dc'],
  ['#87d4d6','#fcf3bd','#ff7641','#74b3a8','#287d82','#155563','#0a3040','#fff9d9'],
  ['#1a2350','#c78499','#ffde99','#855786','#523b71','#302854','#191931','#fff3cd'],
  ['#afa8fa','#ffe8cd','#ff9675','#f39988','#ad5880','#553968','#251e44','#fff2ed'],
  ['#b4d2a0','#f6e9b7','#ec6640','#b3ad76','#679775','#2d584a','#11312e','#faf5dc']
];
export function landscape(c:Painter,place:CardPlace,tone:number,variation=0,caption=true){
  const [sky,haze,sun,far,medium,near,ink,paper]=inks[tone];
  const gallery=/Bảo tàng|Triển lãm|Thư viện|Nhà hát|Trung tâm văn hóa/i.test(place.name);
  const shrine=/Chùa |Đền |Tháp |Miếu |Lăng |Đại Nội|Thiền viện/i.test(place.name);
  const bridge=/^Cầu |Cầu Rồng|Cầu Vàng/i.test(place.name);
  const coastal=/Hạ Long|Cát Bà|Bái Tử Long|Lan Hạ/i.test(place.name+' '+place.destination);
  const town=!coastal && (/Hội An|Huế|Hà Nội|Sài Gòn/.test(place.destination) || place.category==='Văn hóa');
  const hills=!town && !coastal && /Núi|Rừng|Đà Lạt|Tây Bắc|Cao nguyên|Hà Giang|Sa Pa|thác|đỉnh|đồi|Tam Đảo|Hang |Bắc Hà|Ninh Bình|Mai Châu/i.test([place.name,place.destination,place.category].join(' '));
  const at=(x:number,y:number,r:number,color:string)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  };
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const draw=(color:string,d:string)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const line=(color:string,d:string,w:number)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(d))};
  // Stable variations for the individual site and visit, independent of render order.
  let seed=Array.from([place.placeId,place.day,place.coordinates,variation].join('|')).reduce((a,s)=>(a*131+s.charCodeAt(0))%2147483647,1)||1;
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  c.save();
  rect(0,0,1500,1000,paper);
  c.beginPath();c.rect(28,28,1444,743);c.clip();
  const wash=c.createLinearGradient(0,0,0,570);wash.addColorStop(0,sky);wash.addColorStop(1,haze);
  c.fillStyle=wash;c.fillRect(0,0,1500,800);
  const sunX=440+rand()*670;
  at(sunX,190+rand()*150,86+rand()*80,sun);
  if(tone===2)for(let i=0;i<55;i++)at(rand()*1500,rand()*320,rand()*2.2,paper);
  c.globalAlpha=.48;
  for(let i=0;i<14;i++)rect(rand()*1460,219+rand()*245,45+rand()*205,2+rand()*3,paper);
  c.globalAlpha=1;
  for(const [base,color] of [[302,far],[404,medium]] as const){
    c.beginPath();c.moveTo(0,620);
    for(let x=0;x<=1800;){
      const gap=65+rand()*210;
      c.lineTo(x,base+(rand()-.4)*(hills?330:184));
      x+=gap;
    }
    c.lineTo(1750,620);c.closePath();c.fillStyle=color;c.fill();
  }
  rect(0,525,1500,275,medium);
  rect(0,525,1500,8,haze);
  for(let i=0;i<70;i++){
    c.globalAlpha=.18+rand()*.33;
    rect(50+rand()*1400,536+rand()*226,rand()*130,rand()*4+1,paper);
  }
  for(let i=0;i<32;i++){
    c.globalAlpha=.4+rand()*.4;
    rect(sunX-52+rand()*98,535+rand()*215,rand()*80,2+rand()*4,haze);
  }
  c.globalAlpha=1;
  const international=place.placeId.startsWith('world-');
  const city=international&&!hills&&!coastal&&!/beach|park|lake|forest|mountain|island|garden|bãi |đảo |vườn |hồ /iu.test(place.name);
  if(city&&!gallery&&!shrine&&!bridge){
    // Layered city skyline, each block derived from this place and visit.
    for(const row of [0,1]){
      for(let x=-32;x<1500;){
        const w=44+rand()*83,top=500-(row?35:90)-rand()*(row?136:231);
        const main=row?ink:near;
        rect(x,top,w,544-top,main);
        rect(x+w*.78,top,w*.22,544-top,row?near:medium);
        if(rand()<.5){rect(x+w*.23,top-12,w*.4,14,main);rect(x+w*.39,top-62,3,61,main)}
        c.globalAlpha=.51;
        for(let y=top+14;y<521;y+=19)for(let i=10;i<w*.7;i+=14)
          if(rand()>.48)rect(x+i,y,6,8,row?haze:paper);
        c.globalAlpha=1;
        x+=w+rand()*16;
      }
    }
    if(place.countryCode==='SG'||/singapore|marina bay/i.test(place.destination)){
      const shift=rand()*116;
      c.save();c.translate(shift,0);
      for(const x of [716,873,1030]){
        c.save();c.translate(x,0);
        draw(ink,'M0 533L38 207H106L123 533Z');
        draw(medium,'M29 533L48 212H71L86 533Z');
        for(let j=0;j<25;j++)rect(42-j*.95,219+j*12,58,2,haze);
        c.restore();
      }
      draw(ink,'M623 169Q932 135 1252 159L1215 195Q946 221 678 210Z');
      draw(near,'M637 178Q937 155 1235 164L1223 178Q894 195 665 191Z');
      c.restore();
    }
    rect(0,533,1500,13,ink);
    for(let i=0;i<104;i++){c.globalAlpha=rand()*.42;rect(rand()*1500,555+rand()*92,5+rand()*28,4,haze)}
    c.globalAlpha=1;
  }else if(gallery || shrine || bridge){
    const center=530+rand()*380;
    // Build a silhouette from changing spans, roofs or glass facets.
    if(bridge){
      const rise=130+rand()*175;
      const span=270+rand()*130;
      for(let x=center-span*3;x<1550;x+=2*span){
        line(ink,'M'+x+' 529q'+span+' -'+(rise*2)+' '+(span*2)+' 0',24);
        for(let j=1;j<=14;j++){
          const t=j/15,h=4*rise*t*(1-t);
          rect(x+t*span*2,526-h,5,h,near);
        }
        rect(x-20,511,40,90,ink);
      }
      rect(0,480,1500,19,ink);rect(0,499,1500,6,sun);
    }else{
      rect(0,528,1500,18,ink);
      for(let k=0;k<13;k++){
        const x=k*125-25,h=20+rand()*50;
        rect(x,538-h,9,h,ink);at(x,525-h,52+rand()*26,near);
      }
      if(gallery){
        const bays=2+Math.floor(rand()*3),span=940/bays;
        for(let i=0;i<bays;i++){
          const x=center-470+i*span,y=170+rand()*163;
          rect(x,y,span-13,535-y,ink);
          c.save();c.beginPath();c.rect(x,y,span-13,535-y);c.clip();
          draw(near,'M'+x+' '+y+'h'+span+'l-'+(span*.8)+' 266Z');
          c.globalAlpha=.42;
          for(let u=x+6;u<x+span-15;u+=23)rect(u,y+8,3,530-y,medium);
          for(let u=y+20;u<530;u+=32)rect(x,u,span,3,medium);
          c.restore();
          rect(x+span*.3,469,span*.34,63,sun);
        }
        for(let i=0;i<4;i++)rect(center-545-i*12,533+i*8,1090+i*24,5,haze);
      }else{
        const tiers=2+Math.floor(rand()*3);
        for(let i=0;i<tiers;i++){
          const w=320-i*55,y=520-i*102;
          rect(center-w*.75,y-92,w*1.5,110,far);
          for(let j=-2;j<3;j++)rect(center+j*w*.29-15,y-75,31,84,ink);
          const roof=y-80;
          draw(ink,'M'+(center-w)+' '+(roof-32)+'q'+(w*.28)+' 50 '+w+' -86q'+(w*.72)+' 136 '+w+' 86l-58 45H'+(center-w+58)+'Z');
          rect(center-w*.78,roof+13,w*1.56,7,sun);
        }
      }
      for(let i=0;i<75;i++){
        c.globalAlpha=rand()*.42;
        rect(center-470+rand()*900,571+rand()*179,38+rand()*96,2+rand()*3,ink);
      }
      c.globalAlpha=1;
    }
  }else if(town){
    for(let i=0;i<10;i++){
      const x=i*157-20,y=345+rand()*88;
      c.save();c.translate(x,y);
      rect(0,0,157,532-y,i%3===1?haze:far);
      draw(near,'M-14 3L12 -43L136 -43L170 3Z');
      rect(-10,2,176,6,ink);
      for(let n=0;n<4;n++)rect(12+n*37,19,20,35,n===1?sun:near);
      rect(10,65,128,4,near);
      rect(30,77,83,530-y-77,ink);
      for(const a of [20,55,111,144])rect(a,76,4,530-y-76,near);
      c.restore();
    }
    rect(0,527,1500,14,ink);
    line(ink,'M-20 25Q460 346 1210 10',5);
    for(const [x,y,s] of [[98,94,1.35],[234,144,.82],[391,172,1.12],[535,181,.72],[663,170,.65],[813,145,.8]]){
      c.save();c.translate(x,y);c.scale(s,s);
      line(ink,'M0 -29V135',3);at(0,75,44,sun);
      for(const b of [14,27,41]){c.beginPath();c.ellipse(0,75,b,44,0,0,Math.PI*2);c.strokeStyle=near;c.lineWidth=2;c.stroke()}
      rect(-12,27,24,8,ink);rect(-12,114,24,8,ink);rect(-3,122,6,30,sun);c.restore();
    }
  }else if(hills){
    for(let r=0;r<4;r++){
      const y=430+r*112;
      c.beginPath();c.moveTo(0,790);
      for(let x=0;x<=1500;x+=50)c.lineTo(x,y+Math.sin(x/277+r*1.9)*92-rand()*19);
      c.lineTo(1500,790);c.fillStyle=[medium,near,ink,near][r];c.fill();
      for(let n=0;n<34;n++){
        const x=rand()*1550;
        c.save();c.translate(x,y+Math.sin(x/277+r*1.9)*92+14);
        const scale=(r+1)*(.1+rand()*.28);c.scale(scale,scale);
        draw(c.fillStyle,'M0 -140L-23 -78L-14 -79L-39 -28L-23 -32L-48 3H48L23 -32L39 -28L14 -79L23 -78Z');
        c.restore();
      }
    }
  }else if(coastal){
    for(const side of [1,-1]){
      c.save();if(side===-1){c.translate(1500,0);c.scale(-1,1)}
      for(let x=-150;x<490;x+=200+rand()*150){
        const peak=138+rand()*273;
        const width=125+rand()*100;
        c.beginPath();c.moveTo(x-width,549);
        for(let i=-1;i<=1.01;i+=.125)c.lineTo(x+i*width,peak+Math.pow(i,4)*(533-peak)+rand()*53);
        c.lineTo(x+width*1.24,564);c.closePath();c.fillStyle=x<80?ink:near;c.fill();
      }
      c.restore();
    }
  }else{
    draw(near,'M0 277C321 319 373 479 542 464Q665 464 792 542H0Z M1113 542Q1322 479 1500 409V542Z');
    draw(ink,'M0 819V482Q207 437 460 724L815 777V819Z');
    for(const [x,y,s] of [[93,324,1],[258,418,.78],[370,519,.5]]){
      c.save();c.translate(x,y);c.scale(s,s);
      draw(ink,'M0 0Q-102 129 -79 345H-53Q-92 112 0 0M-1 5Q-112 -85 -232 13Q-117 -34 -1 5M0 0Q-109 5 -126 151Q-77 69 0 0M0 0Q40 -110 199 -37Q62 -47 0 0M0 0Q120 -10 170 96Q57 14 0 0M0 0Q5 -130 -76 -146Q-30 -102 0 0');
      c.restore();
    }
  }
  if(!hills && !bridge){
  c.save();c.translate(rand()*242-112,rand()*40-20);
  draw(ink,'M525 633Q634 654 819 628L780 662H570Z');
  if(!town){draw(paper,'M661 466L661 619L553 634Z M675 526L678 619L781 609Z');rect(666,460,5,190,ink)}
  else{at(631,595,11,ink);draw(ink,'M626 599L605 644L661 649L637 601Z');line(ink,'M589 558L729 698',5)}
  c.restore();
  }
  const flock=350+rand()*580;
  for(let i=0;i<4;i++){c.save();c.translate(flock+52*i,179-39*Math.sin(i));line(ink,'M-15 -4 Q-5 -7 0 4Q6 -6 19 -9',3);c.restore()}
  c.globalAlpha=.14;
  for(let i=0;i<9700;i++)rect(rand()*1500,rand()*780,1+rand()*3,1+rand()*2,i%2===0?paper:ink);
  c.restore();
  if(!caption)return;
  c.fillStyle=ink;c.textAlign='left';c.textBaseline='alphabetic';
  c.font='bold 79px Newsreader, Georgia, serif';c.fillText(place.name,54,877,1135);
  c.save();c.translate(1333,880);c.rotate(-.14);
  for(const r of [76,84])line(near,'M-'+r+' 0a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0',3);
  c.textAlign='center';c.fillStyle=near;c.font='bold 21px sans-serif';c.fillText((place.countryCode??(place.placeId.startsWith('world-')?'WORLD':'VIỆT NAM')).toUpperCase(),0,-30,130);c.fillText('TripMate',0,45);
  draw(near,'M-51 14L-22 -12L-9 0L8 -23L53 14Z');at(36,-10,7,near);c.restore();
}
