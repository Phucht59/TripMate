// Deliberately narrow grammar. A suggestion is data for a form, never
// permission to change a trip, invite someone or record a transaction.
export function abbreviatedVnd(raw:string){
  const match=/^([1-9]\d{0,6})(?:,(\d{1,2}))?\s*(k|nghìn|ngàn|triệu|tr)$/iu.exec(raw.trim());
  if(!match)return;
  const power=/^(?:triệu|tr)$/iu.test(match[3])?6:3;
  const value=Number(match[1]+(match[2]??'').padEnd(power,'0'));
  if(Number.isSafeInteger(value) && value<=1_000_000_000)return value;
}

export function privateExpenseText(raw:string){
  if(raw.length>240 || /[\r\n]/.test(raw))return;
  const phrase=raw.normalize('NFC').trim().replace(/\s+/g,' ');
  const match=/^(\d+(?:,\d+)?\s*(?:k|nghìn|ngàn|triệu|tr)) (.+?) (?:riêng (?:mình|tôi)|chỉ mình tôi|just for me)$/iu.exec(phrase);
  if(!match)return;
  const amount=abbreviatedVnd(match[1]);
  const note=match[2];
  if(!amount || note.length>200 || /[0-9₫$€]|(?:^| )(?:nhóm|chia|chung|usd|eur|vnd|gửi|mời|xóa|group|split|share|send|invite|delete)(?: |$)/iu.test(note))return;
  return {amount,note,visibility:'private' as const,currency:'VND' as const};
}

// A place may start with a short abbreviation (TP. HCM, St. Louis). Do not
// copy a second sentence into the destination, even as an editable preview.
function placeOnly(value:string){
  const name=value.replace(/^(?:TP|P|Q|Th|St|Mt)\.\s*/iu,'');
  return /^\p{L}+(?:[ '-]\p{L}+)*$/u.test(name);
}

export function budgetText(raw:string,decision?:'each'|'total'){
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
  if(!match)return;
  const people=Number(match[1]),amount=abbreviatedVnd(match[2]);
  const destination=match[4]?.replace(/\.$/,'');
  if(!amount || (destination!==undefined && !placeOnly(destination)))return;
  const mode=match[3]?(/người$/iu.test(match[3])?'each':'total'):decision;
  const totalVND=mode==='each'?amount*people:mode==='total'?amount:null;
  if(totalVND!==null && totalVND>1_000_000_000)return;
  return {people,amount,totalVND,mode,destination,priceOfMissingItems:null};
}
