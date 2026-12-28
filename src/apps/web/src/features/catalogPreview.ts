import catalog from './catalog-images.json';

// Only local catalog artwork has paired sizes. User photos, gallery media
// and arbitrary URLs keep their original delivery and access checks.
const dimensions:Record<string,number[]>=catalog;
export const cardPhotos:Record<string,string>={
  danang:'son-tra',dalat:'da-lat',hue:'dai-noi',hoian:'hoi-an',hanoi:'hoa-lo',phuquoc:'bai-sao',saigon:'dinh-doc-lap',
};
const squares=new Set(Object.values(cardPhotos));
export const compactPhoto=(pin:string)=>squares.has(pin)
  ? '/assets/catalog/cards/'+pin+'.webp' : '/assets/catalog/'+pin+'-thumb.webp';

export function catalogPreview(cover:string, slot:'pocket'|'rail', density=window.devicePixelRatio){
  if(!Object.hasOwn(dimensions,cover) || !Number.isFinite(density) || density<=0)return cover;
  const [width,height,thumb]=dimensions[cover];
  // Cover crop must have enough pixels in BOTH dimensions. Small rail
  // tiles are at most 76px. The phone carousel is up to 17rem at 1.8:1.
  const pin=cover.slice('/assets/catalog/'.length,-5);
  if(slot==='rail' && squares.has(pin) && 76*density<=176)return compactPhoto(pin);
  const w=slot==='rail'?76:272;
  const h=slot==='rail'?76:152;
  if(thumb>=w*density && Math.floor(thumb*height/width)>=h*density)
    return cover.replace(/\.webp$/,'-thumb.webp');
  return cover;
}
