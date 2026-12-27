export const inks=['auto','dawn','noon','sunset','stars'] as const;
export type CoverInk=typeof inks[number];
export type DayScene='port'|'island'|'oldTown'|'city'|'lake';
const inkKey='tm.agenda.ink';

export function readInk():CoverInk {
  try {
    const saved=localStorage.getItem(inkKey);
    return inks.find(value=>value===saved)??'auto';
  } catch {return 'auto'}
}

// A device preference only. Never put a destination, trip ID or date in storage.
export function rememberInk(ink:CoverInk){
  try {
    if(ink==='auto')localStorage.removeItem(inkKey);
    else localStorage.setItem(inkKey,ink);
  } catch { /* The in-memory preference still works. */ }
}

export function dayInk(ink:CoverInk,first?:string){
  if(ink!=='auto')return ink;
  const hour=Number(first?.slice(0,2)??12);
  return hour>=19 || hour<5?'stars':hour<10?'dawn':hour>=16?'sunset':'noon';
}

// Prefer a known stop over a broad trip title. These are decorative landscapes,
// not assertions about the weather, the route or a particular landmark.
export function dayScene(destination:string):DayScene{
  const text=destination.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
  if(/\b(ha long|halong|lan ha|cat ba|bai tu long|quang ninh|ninh binh|trang an|tam coc)\b/.test(text))return 'port';
  if(/\b(hoi an|hue|pho co|ha noi|hanoi|co tran|kyoto|chua|den tho)\b/.test(text))return 'oldTown';
  if(/\b(da nang|nha trang|phu quoc|vung tau|mui ne|phan thiet|quy nhon|con dao|cam ranh|phu yen|bai bien|bai tam|bai sao|cu lao|ly son|bali|phuket|beach|island)\b/.test(text))return 'island';
  if(/\b(ho chi minh|sai gon|saigon|hcm|hcmc|hai phong|singapore|tokyo|seoul|bangkok|paris|london|new york)\b/.test(text))return 'city';
  return 'lake';
}

// Group an unscheduled tail into one target and preserve simultaneous starts.
export function dayMarks<T extends {time?:string|null}>(stops:T[]){
  const scheduled=stops.filter(item=>!!item.time);
  const untimed=stops.find(item=>!item.time);
  return untimed?[...scheduled,untimed]:scheduled;
}
