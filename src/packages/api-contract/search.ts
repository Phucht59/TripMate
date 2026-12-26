export const searchText = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');

// Join syllables within a field, without matching across the end of one
// label and the start of an unrelated one.
export function matchesSearch(query:string, ...fields: (string | null | undefined)[]) {
  const term = searchText(query);
  const joined = term.replaceAll(' ', '');
  return !term || fields.some(field => {
    const normal = searchText(field ?? '');
    return normal.includes(term) || (joined.length >= 4 && normal.replaceAll(' ', '').includes(joined));
  });
}

// Deterministic parsing for public catalog and permitted guide results.
// Keep the user's words alongside normalized tokens so a chip can be removed
// without losing accents, names or the other constraints.
export const travelText=(value:string)=>searchText(value)
  .replace(/[^a-z0-9]+/g,' ').trim()
  .replace(/\b(?:ca phe|ca fe|caphe|coffee)\b/g,'cafe')
  .replace(/\b(?:bua sang|diem tam)\b/g,'an sang')
  .replace(/\b(?:sai gon|saigon|tphcm|tp hcm|hcm)\b/g,'tp ho chi minh')
  .replace(/\bquanh ho\b/g,'ven ho')
  .replace(/\bhn\b/g,'ha noi')
  .replace(/\b(?:tp )?(?:ho chi minh|hcmc)\b/g,'tp ho chi minh')
  .replace(/\bsapa\b/g,'sa pa')
  .replace(/\b(?:view|nhin ra|sat|gan bo|canh) ho\b/g,'ven ho')
  .replace(/\b(?:tre nho|tre em|em be|con nho|tre con|kids)\b/g,'gia dinh')
  .replace(/\b(?:khong mat phi|khong mat tien|free|khong ton tien)\b/g,'mien phi')
  .replace(/\b(?:noi an|quan an|mon ngon|an uong|do an|food)\b/g,'am thuc');

export function travelSubject(words:string){
  return travelText(words)
    .replace(/\ban gi\b/g,'am thuc')
    .replace(/^(?:(?:goi y|cho minh|minh muon|thich|tim|muon|thu|dia diem|diem den|diem tham quan|lich trinh|du lich)\b *)+/,'')
    .replace(/\b(?:di cung|danh cho|phu hop voi|phu hop cho|cho)(?= gia dinh\b)/g,'')
    .replace(/\bco (?=ven ho|view |gia dinh)/g,'')
    .replace(/^(?:o|tai) | (?:o|tai)$/g,'')
    .replace(/\bquan (?=cafe\b|bun\b|pho\b|banh\b)/g,'')
    .replace(/\s+/g,' ').trim();
}

export function tripIntent(input:string,areas:Iterable<string>=[]){
  const words=input.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  const parts:{kind:'area'|'duration'|'cost'|'weather'|'near'|'subject';label:string;remove:string}[]=[];
  const free=words.map(()=>true);
  function take(kind:typeof parts[number]['kind'],from:number,count:number,label?:string){
    const end=from+count;
    parts.push({kind,label:label??words.slice(from,end).join(' '),remove:words.filter((_,i)=>i<from || i>=end).join(' ')});
    free.fill(false,from,end);
  }
  let days:number|undefined,nights:number|undefined,max:number|undefined,perPerson=false;
  const names=new Map([...areas].map(name=>[travelText(name).replaceAll(' ',''),name]));
  const locations=new Set<string>();
  for(let i=0;i<words.length;i++){
    if(!free[i])continue;
    for(let n=Math.min(6,words.length-i);n>0;n--){
      const phrase=travelText(words.slice(i,i+n).join(' '));
      const area=names.get(phrase.replaceAll(' ',''));
      if(area && phrase && !/^[.,]/.test(words[i])){
        locations.add(area);take('area',i,n,area);break;
      }
      const span=phrase.match(/^(\d{1,2})\s*(?:ngay|n)(?:\s*(\d{1,2})\s*(?:dem|d))?$/);
      if(span){
        days=Number(span[1]);nights=span[2]?Number(span[2]):undefined;
        take('duration',i,n);break;
      }
      const money=searchText(words.slice(i,i+n).join(' ')).match(/^(?:duoi|toi da|khong qua)\s+(\d+(?:[.,]\d{1,2})?)\s*(trieu|tr|k|nghin|vnd|₫)(?:\s+(mot nguoi|moi nguoi|1 nguoi|ca chuyen))?[,?]?$/);
      if(money){
        max=Math.round(Number(money[1].replace(',','.'))*(money[2].startsWith('tr')?1e6:['k','nghin'].includes(money[2])?1000:1));
        if(searchText(words[i])==='duoi')max--;
        perPerson=!!money[3]?.endsWith('nguoi');take('cost',i,n);break;
      }
      if(/^(?:di dau )?(?:khi )?(?:troi )?mua(?: o)?$/.test(phrase) && (n>1 || /^mưa[?,.]?$/iu.test(words[i]))){
        take('weather',i,n);break;
      }
      if(phrase==='gan' && n===1){take('near',i,n);break}
    }
  }
  const subjectWords=words.filter((_,index)=>free[index]);
  const subject=travelSubject(subjectWords.join(' '));
  if(subject && parts.length)parts.push({kind:'subject',label:subjectWords.join(' '),remove:words.filter((_,i)=>!free[i]).join(' ')});
  return {parts,subject,locations:[...locations],days,nights,max,perPerson,
    rain:parts.some(p=>p.kind==='weather'),near:parts.some(p=>p.kind==='near')};
}

export function matchesTravelSubject(subject:string,...fields:string[]){
  if(!subject)return false;
  const haystack=' '+travelText(fields.join(' '))+' ';
  return subject.split(' ').every(word=>haystack.includes(' '+word+' '));
}

export function guideMeetsIntent(intent:ReturnType<typeof tripIntent>,guide:{
  destination:string;itinerary:unknown[];costRange?:{max:number;currency:string};title:string;summary?:string;tips?:string
}){
  if(intent.near || intent.rain || !intent.parts.length || intent.locations.length>1)return false;
  if(intent.locations.length && !intent.locations.includes(guide.destination))return false;
  if(intent.days!==undefined && (guide.itinerary.length!==intent.days ||
    (intent.nights!==undefined && intent.nights!==intent.days-1)))return false;
  if(intent.max!==undefined && (intent.perPerson || !guide.costRange || guide.costRange.currency!=='VND' || guide.costRange.max>intent.max))return false;
  return !intent.subject || matchesTravelSubject(intent.subject,guide.title,guide.summary??'',guide.tips??'');
}
