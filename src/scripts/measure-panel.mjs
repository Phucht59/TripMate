import assert from 'node:assert/strict';
import sharp from 'sharp';

function luminance(rgb) {
  const [r,g,b]=rgb.map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}

export async function measurePanel(page,width) {
  const data=await page.evaluate(()=>{
    const top=document.querySelector('.tm-mobile-utility')?.getBoundingClientRect().bottom??0;
    const nodes=[...document.querySelectorAll('main h1,main h2,main h3,main p,main small,main .tm-muted,main time')];
    const texts=[];
    for(const el of nodes) {
      const style=getComputedStyle(el);
      if(!el.innerText.trim()||style.visibility==='hidden'||style.clipPath!=='none'||el.closest('.sr-only'))continue;
      const range=document.createRange();
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      let text=walker.nextNode();
      while(text&&!text.nodeValue.trim())text=walker.nextNode();
      if(!text)continue;
      range.selectNodeContents(text);
      const rect=range.getClientRects()[0];
      if(!rect||rect.height<6||rect.width<5||rect.top<top-1||rect.bottom>innerHeight||rect.left<0||rect.right>innerWidth)continue;
      const {x,y,width,height}=rect;
      if(!el.contains(document.elementFromPoint(x+width/2,y+height/2)))continue;
      texts.push({text:el.innerText.slice(0,40),tag:el.tagName,x,y,width,height,ink:getComputedStyle(text.parentElement).color});
    }
    return {top,texts,gap:texts.length?Math.min(...texts.map(t=>t.y))-top:null};
  });
  const hide=await page.addStyleTag({content:'main :is(h1,h2,h3,p,small,.tm-muted,time){-webkit-text-fill-color:transparent!important;text-shadow:none!important}'});
  const {data:rgb,info}=await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
  await hide.evaluate(node=>node.remove());
  for(const t of data.texts){
    const rgbSpace=t.ink.startsWith('rgb(');
    assert(rgbSpace||t.ink.startsWith('color(srgb '),t.ink);
    const ink=luminance(t.ink.match(/[0-9.]+/g).map(v=>Number(v)*(rgbSpace?1:255)));
    let ratio=21;
    for(let x=Math.ceil(t.x);x<t.x+t.width;x+=3)for(let y=Math.ceil(t.y);y<t.y+t.height;y+=3){
      const offset=(info.width*y+x)*info.channels;
      const bg=luminance([...rgb.slice(offset,offset+3)]);
      ratio=Math.min(ratio,(Math.max(bg,ink)+.05)/(Math.min(bg,ink)+.05));
    }
    t.ratio=Number(ratio.toFixed(3));
  }
  return {width,...data};
}
