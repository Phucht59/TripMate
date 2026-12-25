import {travelText} from '@tripmate/api-contract/search';

// A bounded bottom-k sample of four-word shingles. This is a similarity
// hint for spacing cards, never an authorization or an attribution signal.
const size=24;
export function textSketch(body:string){
  const words=travelText(body).split(' ');
  if(words.length<32)return null;
  const values=new Set<number>();
  for(let i=3;i<words.length;i++){
    const gram=words.slice(i-3,i+1).join(' ');
    let h=2166136261;
    for(let j=0;j<gram.length;j++)h=Math.imul(h^gram.charCodeAt(j),16777619);
    values.add(h>>>0);
  }
  if(values.size<size)return null;
  return [...values].sort((a,b)=>a-b).slice(0,size).map(n=>n.toString(16).padStart(8,'0')).join('');
}
export function similarText(a?:string|null,b?:string|null){
  if(a?.length!==8*size || b?.length!==8*size)return false;
  let left=0,right=0,shared=0;
  for(let n=0;n<size;n++){
    const x=a.slice(left,left+8),y=b.slice(right,right+8);
    if(x===y && ++shared===17)return true;
    if(n+1-shared>size-17)return false;
    if(x<=y)left+=8;
    if(y<=x)right+=8;
  }
  return false;
}
