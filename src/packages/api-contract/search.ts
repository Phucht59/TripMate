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
  let days:number|undefined,nights:number|undefined,max:number|undefined;
  let explicit:'person'|'trip'|undefined;
  const normalized=travelText(input);
  const foreign=/(?:^|\s)(?:usd|eur|aud|sgd|gbp|jpy|cny|krw|thb|cad|dollar|do la)\b|[$€£¥₩฿]/.test(searchText(input));
  const dish=/\b(?:bun bo|bun cha|bun rieu|mi quang|banh mi|banh can|banh xeo|com tam|cao lau|pho bo|pho ga)\b/.test(normalized);
  const venue=dish || /\b(?:cafe|an sang|am thuc|nha hang|mon an|an trua|an toi|quan an|khach san|homestay)\b/.test(normalized);
  const names=new Map([...areas].map(name=>[travelText(name).replaceAll(' ',''),name]));
  const locations=new Set<string>();
  for(let i=0;i<words.length;i++){
    if(!free[i])continue;
    for(let n=Math.min(8,words.length-i);n>0;n--){
      const phrase=travelText(words.slice(i,i+n).join(' '));
      const area=names.get(phrase.replaceAll(' ',''));
      if(area && phrase && !/^[.,]/.test(words[i])){
        const connector=venue && i>=2 && free[i-1] && /^in$/i.test(words[i-1]) ? 1:0;
        locations.add(area);take('area',i-connector,n+connector,area);break;
      }
      // A category followed by a city missing its last letter. Require one
      // unique completion, and leave proper names and short prefixes alone.
      if(i+n===words.length && i>0 && n>=2 && /^[a-z ]{5,}$/i.test(words.slice(i).join(' ')) &&
        /^(?:cafe|am thuc|an sang|nha hang|khach san|homestay)$/.test(travelSubject(words.slice(0,i).join(' ')))){
        const prefix=phrase.replaceAll(' ','');
        const options=[...names].filter(([key])=>key.length===prefix.length+1 && key.startsWith(prefix));
        if(options.length===1){
          const city=options[0][1];
          locations.add(city);take('area',i,n,city);break;
        }
      }
      const span=phrase.match(/^(\d{1,2})\s*(?:ngay|n)(?:\s*(\d{1,2})\s*(?:dem|d))?$/);
      if(span){
        days=Number(span[1]);nights=span[2]?Number(span[2]):undefined;
        take('duration',i,n);break;
      }
      const money=searchText(words.slice(i,i+n).join(' ')).match(/^(?:(duoi|toi da|khong qua|under|below|up to|at most)\s+)?(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d{1,2})?)\s*(trieu|tr|k|nghin|ngan|vnd|d|₫)?(?:\s+(mot nguoi|moi nguoi|1 nguoi|per person|ca chuyen|whole trip))?[,?]?$/);
      // Bare numbers in venue names (e.g. "100 Roofs") aren't prices.
      // Never round a fractional dong or guess between decimal and grouping.
      if(!foreign && money && max===undefined && (money[1] || (venue && (money[3] || money[2].replaceAll('.','').length>=4)))){
        const [,bound,amount,unit,scope]=money;
        const power=unit?.startsWith('tr')?6:['k','nghin','ngan'].includes(unit)?3:0;
        const grouped=/\.\d{3}$/.test(amount);
        if(grouped && power || !power && !grouped && /[.,]/.test(amount))continue;
        const [whole,fraction='']=grouped?[amount.replaceAll('.','')]:amount.split(/[.,]/);
        const total=Number(whole+fraction.padEnd(power,'0'));
        if(!Number.isSafeInteger(total) || total<=0 || total>999_999_999_999)continue;
        max=total-(bound==='duoi'||bound==='under'||bound==='below'?1:0);
        explicit=scope?scope==='ca chuyen'||scope==='whole trip'?'trip':'person':undefined;
        take('cost',i,n);break;
      }
      if(n===2 && phrase==='ngay mua' && /^mưa[?,.]?$/iu.test(words[i+1])){
        take('weather',i,n);break;
      }
      if(/^(?:di dau )?(?:khi )?(?:troi )?mua(?: o)?$/.test(phrase) && (n>1 || /^mưa[?,.]?$/iu.test(words[i]))){
        take('weather',i,n);break;
      }
      if(phrase==='gan' && n===1){take('near',i,n);break}
    }
  }
  const subjectWords=words.filter((_,index)=>free[index]);
  const rawSubject=subjectWords.join(' ');
  const plain=travelSubject(rawSubject);
  // Drop a stranded linking word only when both sides of the phrase
  // have been recognized. Leave proper names and the raw query intact.
  const subject=locations.size && (days!==undefined || parts.some(p=>p.kind==='weather')) &&
    /^(?:ở|tại|o|tai)$/iu.test(subjectWords.join(' ')) ? '' :
    plain.replace(/\b(cafe|an sang|nha hang|khach san|homestay) ben ho\b/g,'$1 ven ho');
  if(subject && parts.length)parts.push({kind:'subject',label:subjectWords.join(' '),remove:words.filter((_,i)=>!free[i]).join(' ')});
  const byVenue=venue && !days && !/\b(?:lich trinh|cam nang|ca chuyen|tong chi)\b/.test(normalized);
  const perPerson=max!==undefined && (explicit?explicit==='person':byVenue);
  const venueLimit=perPerson && venue && days===undefined ? max : undefined;
  return {parts,subject,locations:[...locations],days,nights,max,perPerson,venueLimit,dish,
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
