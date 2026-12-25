// Server-only visual spacing. No crop is encoded by the model or saved as an image.
// In the 224px grayscale frame, compare both diagonals of each 2x2 group of
// cells on a 5x5 grid. Only the 32 signs per view survive the worker.
const views=[
  [0,0,224],[11,11,202],[22,22,180],
  [0,11,202],[22,11,202],[11,0,202],[11,22,202],
  [9,9,186],[29,9,186],[9,29,186],[29,29,186],
];
const width=224,stride=width+1;
// Coarse colour only guards against lookalike structures. Sample the decoded
// sRGB buffer already in memory. Never infer a place or topic from this.
export function meanColor(rgb:Uint8Array,w:number,h:number){
  const sums=[0,0,0];
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const i=(Math.floor((y+.5)*h/32)*w+Math.floor((x+.5)*w/32))*3;
    for(let c=0;c<3;c++)sums[c]+=rgb[i+c];
  }
  return sums.map(sum=>Math.round(sum/1024));
}
export function cropSketch(gray:Uint8Array,color:number[]){
  if(gray.length!==width**2)return;
  // Summed areas let the extra views share a single linear pass over pixels.
  const sums=new Uint32Array(stride*stride);
  for(let y=0;y<width;y++){
    let sum=0;
    for(let x=0;x<width;x++){
      sum+=gray[y*width+x];
      sums[(y+1)*stride+x+1]=sums[y*stride+x+1]+sum;
    }
  }
  const data=Buffer.alloc(views.length*4+3);
  data.set(color,views.length*4);
  const means=new Float64Array(25);
  for(const [i,[left,top,size]] of views.entries()){
    for(let y=0;y<5;y++){
      const t=top+Math.round(y*size/5),b=top+Math.round((y+1)*size/5);
      for(let x=0;x<5;x++){
        const l=left+Math.round(x*size/5),r=left+Math.round((x+1)*size/5);
        means[y*5+x]=(sums[b*stride+r]+sums[t*stride+l]-sums[b*stride+l]-sums[t*stride+r])/((b-t)*(r-l));
      }
    }
    let code=0,detail=0;
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const j=y*5+x;
      const a=means[j]-means[j+6],b=means[j+1]-means[j+5];
      detail+=Number(Math.abs(a)>5)+Number(Math.abs(b)>5);
      code=code<<2 | (a>0?2:0) | (b>0?1:0);
    }
    if(detail<12 || bits(code)<3 || bits(code)>29){
      if(!i)return;
      continue;
    }
    data.writeInt32LE(code,i*4);
  }
  return '1'+data.toString('base64url');
}

function bits(n:number){
  n-=(n>>>1)&0x55555555;
  n=(n&0x33333333)+((n>>>2)&0x33333333);
  return Math.imul((n+(n>>>4))&0x0f0f0f0f,0x01010101)>>>24;
}

export function readSketch(key?:string){
  if(typeof key!=='string' || !/^1[A-Za-z0-9_-]{63}$/.test(key))return;
  const bytes=Buffer.from(key.slice(1),'base64url');
  const values=new Int32Array(views.length);
  for(let i=0;i<values.length;i++)values[i]=bytes.readInt32LE(i*4);
  return values[0]?{values,color:bytes.subarray(views.length*4)}:undefined;
}

// Match an entire frame against views of the other, never two partial views.
type Sketch=NonNullable<ReturnType<typeof readSketch>>;
export function cropDistance(left?:Sketch,right?:Sketch){
  if(!left || !right)return Infinity;
  const a=left.values,b=right.values;
  let error=0;
  for(let i=0;i<3;i++)error+=(left.color[i]-right.color[i])**2;
  if(error>3*16**2)return Infinity;
  let best=Infinity;
  for(let i=1;i<views.length;i++){
    if(b[i])best=Math.min(best,bits(a[0]^b[i]));
    if(a[i])best=Math.min(best,bits(b[0]^a[i]));
  }
  return best;
}

export function visualKey(hash?:string|null,cropKey?:string){
  if(!hash || !/^[a-f0-9]{16}$/i.test(hash))return;
  return {high:parseInt(hash.slice(0,8),16),low:parseInt(hash.slice(8),16),views:readSketch(cropKey)};
}
export type VisualKey=NonNullable<ReturnType<typeof visualKey>>;
export function similarCover(a:VisualKey,b:VisualKey){
  const diff=bits(a.high^b.high)+bits(a.low^b.low);
  // Keep the original full-frame rule. Additional matches must also agree
  // on overall structure, so common horizons do not suffice by themselves.
  return diff<9 || diff<=22 && cropDistance(a.views,b.views)<=3;
}

// Keep one copy per sampled frame. Only the selected cover's key is in the
// candidate projection, so the pool query never needs the whole album.
type Frame={id:string;checksum:string;cropKey?:string};
export function storeFrames<T extends Frame>(photos:T[],cover?:T){
  if(!cover?.cropKey)return {photos};
  return {cropKey:cover.cropKey,photos:photos.map(p=>{
    if(p.id!==cover.id)return p;
    const copy={...p};
    delete copy.cropKey;
    return copy;
  })};
}
export function cachedFrames<T extends Frame>(photos:T[],cover?:string,image?:string,key?:string){
  if(!key || !image || !cover)return photos;
  return photos.map(p=>p.id===cover && p.checksum===image?{...p,cropKey:key}:p);
}
