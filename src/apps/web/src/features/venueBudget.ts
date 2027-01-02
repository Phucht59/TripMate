import {travelText,type tripIntent} from '@tripmate/api-contract/search';
type Range={low:number;high:number}
type Intent=ReturnType<typeof tripIntent>;
export function compareRange(row:Range|undefined,max:number){
  if(!row)return 'unknown';
  if(max<row.low*1000)return 'above';
  return max>=row.high*1000?'within':'depends';
}
// tripIntent stores the greatest allowable whole dong. Keep the user's
// original comparison operator for the editable value and the list label.
export function strictBudget(intent:Intent){
  const cost=intent.parts.find(p=>p.kind==='cost');
  return !!cost && /^(duoi|under|below)\b/.test(travelText(cost.label));
}
export function displayedLimit(max:number,strict:boolean){
  return max+(strict?1:0);
}
export function comparisonLimit(input:string,strict:boolean){
  return strict && /^\d{1,12}$/.test(input)?String(Math.max(0,Number(input)-1)):input;
}
export function switchScope(intent:Intent,person:boolean){
  const price=intent.parts.find(part=>part.kind==='cost');
  if(!price)return;
  const label=price.label.replace(/\s+(?:(?:một|mot|mỗi|moi|1)\s+ng[uư][oờ]i|c[ảa] chuy[ếe]n|per person|whole trip)[?,]?$/iu,'').replace(/[?,]$/u,'');
  const en=/\b(under|below|up to|at most|per person|whole trip)\b/i.test(price.label);
  return [price.remove,label,person?(en?'per person':'mỗi người'):(en?'whole trip':'cả chuyến')].filter(Boolean).join(' ');
}
export function venueText(intent:Intent,query:string){
  if(intent.venueLimit===undefined)return query;
  return intent.parts.find(p=>p.kind==='cost')?.remove??query;
}
function oneEdit(a:string,b:string){
  if(a===b || Math.abs(a.length-b.length)>1)return false;
  if(b.length<a.length)return oneEdit(b,a);
  let i=0;
  while(i<a.length && a[i]===b[i])i++;
  return a.slice(i+(a.length===b.length?1:0))===b.slice(i+1);
}
export function spellingOptions<T extends {name:string;destination:string}>(items:T[],subject:string,city:string){
  if(!city || subject.length<4)return [];
  return items.filter(p=>p.destination===city&&oneEdit(subject,travelText(p.name))).slice(0,3);
}
