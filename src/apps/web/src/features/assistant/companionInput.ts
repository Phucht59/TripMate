// Deliberately narrow grammar. A suggestion is data for a form, never
// permission to change a trip, invite someone or record a transaction.
export function abbreviatedVnd(raw:string,maximum=1_000_000_000){
  const compact=/^([1-9]\d{0,2})tr(\d)$/iu.exec(raw.trim());
  if(compact){
    const amount=Number(compact[1]+compact[2])*100_000;
    return amount<=maximum?amount:undefined;
  }
  const match=/^([1-9]\d{0,6})(?:,(\d{1,2}))?\s*(k|nghìn|ngàn|triệu|tr)$/iu.exec(raw.trim());
  if(!match)return;
  const power=/^(?:triệu|tr)$/iu.test(match[3])?6:3;
  const value=Number(match[1]+(match[2]??'').padEnd(power,'0'));
  if(Number.isSafeInteger(value) && value<=maximum)return value;
}

/** VND only. A unitless value is a whole amount, never a multiplier. */
export function wholeVnd(raw:string,maximum=1_000_000_000){
  if(raw.length>64 || /[\r\n]/.test(raw))return
  const value=raw.trim().replace(/[\u00a0\u202f]/g,' ')
  const digits=value.replace(/ ?(?:đ|₫|vnd)$/iu,'')
  // Never strip a decimal or a mix of grouping conventions. In Vietnamese,
  // a single comma can be a decimal separator, so require repeated groups.
  if(!/^(?:[1-9]\d{0,9}|[1-9]\d{0,2}(?:(?:\.\d{3}){1,3}|(?:,\d{3}){2,3}|(?: \d{3}){1,3}))$/.test(digits))
    return abbreviatedVnd(value,maximum)
  const result=Number(digits.replace(/[., ]/g,''))
  if(result<=maximum)return result
}

function suggestedCategory(note:string){
  const words=note.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
  const matches=[
    [/\b(khach san|nghi dem|nha nghi|hotel|hostel|homestay|resort)\b/,'Lưu trú'],
    [/\b(taxi|grab|xang|xe om|xe buyt|may bay|thue xe|bus|cab|train)\b/,'Di chuyển'],
    [/\b(ca phe|cafe|coffee|tra sua|com|an sang|an trua|an toi|pho|lunch|dinner|breakfast)\b/,'Ăn uống'],
    [/\b(ve tham quan|ve vao cong|admission)\b/,'Vé tham quan'],
    [/\b(qua luu niem|mua sam|shopping)\b/,'Mua sắm']
  ] as const
  const hits=matches.filter(([test])=>test.test(words))
  return hits.length===1?hits[0][1]:'Khác' as const
}

const unitPrice=/^([2-9]|[1-9]\d) ((?:ly|cốc|phần|vé|suất|chai|cups?|tickets?) .+?) (\d+(?:[.,]\d+)*\s*(?:k|nghìn|ngàn|triệu|tr)?)$/iu
const onePrice=/^(\d+(?:[.,]\d+| \d{3})*(?: ?(?:k|nghìn|ngàn|triệu|tr\d?|đ|₫|vnd))?) (.+)$/iu
const privateSuffix=/ (?:riêng (?:mình|tôi)|chỉ mình tôi|just for me)$/iu

/** A phrase is a preview for the private book. The current scope may supply
 * privacy, never permission to post to the group. No payment is made here. */
export function expensePreview(raw:string,privateBook:boolean){
  if(raw.length>240 || /[\r\n]/.test(raw))return
  const phrase=raw.normalize('NFC').trim().replace(/\s+/g,' ')
  if(!privateBook && !privateSuffix.test(phrase))return
  const body=phrase.replace(privateSuffix,'')
  const units=unitPrice.exec(body)
  const single=onePrice.exec(body)
  if(!units && !single)return
  const amount=wholeVnd(units?.[3]??single![1])
  const label=units?.[2]??single![2]
  const note=units?units[1]+' '+label:label
  if(!amount || note.length>200 || !/^\p{L}/u.test(label) ||
    /[\p{N}\p{Sc}+\-–—=]|(?:^|[^\p{L}])(?:nhóm|chia|chung|usd|eur|vnd|đồng|riêng|triệu|nghìn|ngàn|gửi|mời|xóa|group|split|share|send|invite|delete|just for me)(?!\p{L})/iu.test(label))return
  return {amount,note,category:suggestedCategory(label),count:units?Number(units[1]):1}
}

export function privateExpenseText(raw:string){
  const result=expensePreview(raw,false)
  if(result && result.count===1)return {amount:result.amount,note:result.note,visibility:'private' as const,currency:'VND' as const}
}

// A place may start with a short abbreviation (TP. HCM, St. Louis). Do not
// copy a second sentence into the destination, even as an editable preview.
function placeOnly(value:string){
  const name=value.replace(/^(?:TP|P|Q|Th|St|Mt)\.\s*/iu,'');
  return /^\p{L}+(?:[ '-]\p{L}+)*$/u.test(name);
}

// Parse explicit fields in either order, keeping a narrow grammar. A span
// is a check on the weekend, not a command to pick dates on its own.
function planSentence(text:string,decision?:'each'|'total'){
  const count=/(?:^|[, ]+)([1-9]\d?) (?:người|đứa)(?=[, ]|$)/iu;
  const price=/(?:^|[, ]+)([1-9]\d*(?:,\d{1,2})?\s*(?:k|nghìn|ngàn|triệu|tr))(?: (mỗi người|một người|cả nhóm|tổng cộng))?(?=[, ]|$)/iu;
  const duration=/(?:^|[, ]+)([1-9]\d?) ngày(?: (\d{1,2}) đêm)?(?=[, ]|$)/iu;
  const weekend=/(?:^|[, ]+)cuối tuần này(?=[, ]|$)/iu;
  const party=count.exec(text),amountText=price.exec(text),span=duration.exec(text);
  if(!party || !amountText || !/(?:^| )đi |cuối tuần này|\d ngày/iu.test(text))return;
  const period=weekend.test(text);
  if(span && ((span[2]!==undefined && Number(span[2])+1!==Number(span[1])) || (period && span[1]!=='2')))return;
  const city=text.replace(weekend,' ').replace(count,' ').replace(price,' ').replace(duration,' ')
    .replace(/^[ ,]+|[ ,]+$/g,'').replace(/^đi /iu,'').trim();
  if(city.length<2 || city.length>80 || !placeOnly(city) ||
    /(?:^| )(?:đi|gửi|mời|nhập|đêm|ngày|tuần|triệu|người|nhóm|usd|eur|thb|vnd)(?: |$)/iu.test(city))return;
  const people=Number(party[1]),amount=abbreviatedVnd(amountText[1]);
  if(!amount)return;
  const mode=amountText[2]?(/người$/iu.test(amountText[2])?'each':'total'):decision;
  const totalVND=mode==='each'?amount*people:mode==='total'?amount:null;
  if(totalVND!==null && totalVND>1_000_000_000)return;
  return {people,amount,totalVND,mode,destination:city,weekend:period,light:false,priceOfMissingItems:null};
}

export function budgetText(raw:string,decision?:'each'|'total'):{
  people:number;amount:number;totalVND:number|null;mode?:'each'|'total';
  destination?:string;weekend?:boolean;light?:boolean;priceOfMissingItems:null
}|undefined{
  if(raw.length>240 || /[\r\n]/.test(raw))return;
  const normalized=raw.normalize('NFC').trim().replace(/\s+/g,' ');
  const phrase=normalized.replace(/^([1-9]\d?) people, (\d+(?:\.\d{1,2})?)\s*(k|million)( each| total)?(?=, |$)/iu,
    (_,count:string,value:string,unit:string,scope?:string)=>
      count+' người, '+value.replace('.',',')+(unit.toLowerCase()==='k'?'k':' triệu')+
        (scope?.toLowerCase()===' each'?' mỗi người':scope?' cả nhóm':''));
  // Do not infer dates, people or intent from an arbitrary description.
  const trip=/^(?:tụi mình |bọn mình )?([1-9]\d?) (?:người|đứa), đi ([\p{L} .'-]{2,80}?) cuối tuần(?: này)?, mỗi (?:người|đứa) (\d+(?:,\d+)?\s*(?:k|nghìn|ngàn|triệu|tr))(, đi ít thôi)?[.!]?$/iu.exec(phrase);
  if(trip){
    const people=Number(trip[1]),amount=abbreviatedVnd(trip[3]);
    if(!amount || people*amount>1_000_000_000 || !placeOnly(trip[2]))return;
    return {people,amount,totalVND:people*amount,mode:'each' as const,destination:trip[2],
      weekend:true,light:!!trip[4],priceOfMissingItems:null};
  }
  const match=/^([1-9]\d?) (?:người|đứa)[, ]+([1-9]\d*(?:,\d+)?\s*(?:k|nghìn|ngàn|triệu|tr))(?: (mỗi người|một người|cả nhóm|tổng cộng))?(?:, ([\p{L} .'-]{2,80}))?$/iu.exec(phrase);
  if(!match)return planSentence(phrase,decision);
  const people=Number(match[1]),amount=abbreviatedVnd(match[2]);
  const destination=match[4]?.replace(/\.$/,'');
  if(!amount || (destination!==undefined && !placeOnly(destination)))return;
  const mode=match[3]?(/người$/iu.test(match[3])?'each':'total'):decision;
  const totalVND=mode==='each'?amount*people:mode==='total'?amount:null;
  if(totalVND!==null && totalVND>1_000_000_000)return;
  return {people,amount,totalVND,mode,destination,priceOfMissingItems:null};
}
