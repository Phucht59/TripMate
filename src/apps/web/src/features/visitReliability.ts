import {factState,proofs,type Evidence,type VisitorPlace} from './placeVerification';

export type VisitSource=VisitorPlace & {admissionRangeVnd?:[number,number]};

// Only a completed response with nothing to attribute may share the other
// café's empty state. Keep disputes, dated checks and partial evidence local.
export function noVisitEvidence(place:VisitSource | undefined){
  if(!place || place.admissionRangeVnd)return false;
  const evidence=proofs(place);
  return (['hours','admission'] as const).every(name=>{
    const proof=evidence[name];
    return !place[name]?.trim() && !proof.checkedAt && !proof.link && !proof.editorial &&
      !proof.disputed && !(name==='hours' && evidence.hours.sources?.length);
  });
}

export function sourceLink(proof:Evidence){
  if(!proof.link)return;
  try{
    const url=new URL(proof.link);
    if(url.protocol==='https:' && !url.username && !url.password)return url;
  }catch{/* An unusable reference can't establish that a fact is current. */}
}

// Hours may contain ticket cut-offs, seasonal rules or several time ranges.
// Compare only a single unqualified local window, with an exclusive close.
const hhmm='(?:[01]\\d|2[0-3]):[0-5]\\d';
const clock=new RegExp('^'+hhmm+'$');
const singleWindow=new RegExp('^('+hhmm+')\\s*[-–—]\\s*('+hhmm+')$');
function timeFit(hours:string|null,arrival:string):'inside'|'outside'|'unknown'{
  if(!hours || !clock.test(arrival))return 'unknown';
  const range=singleWindow.exec(hours);
  if(!range || range[2]<=range[1])return 'unknown';
  return range[1]<=arrival && arrival<range[2]?'inside':'outside';
}

function priceFit(range:VisitSource['admissionRangeVnd'],limit:string):'within'|'over'|'depends'|'unknown'{
  if(!range || !/^\d{1,12}$/.test(limit))return 'unknown';
  const [low,high]=range;
  if(!Number.isSafeInteger(low) || !Number.isSafeInteger(high) || low<0 || high<low)return 'unknown';
  return Number(limit)>=high?'within':Number(limit)<low?'over':'depends';
}

// A map source cannot stand in for evidence of the venue's hours or price.
export function visitReliability(place:VisitSource,arrival='',limit='',now=Date.now()){
  const evidence=proofs(place);
  function field(name:'hours'|'admission'){
    const proof=evidence[name],link=sourceLink(proof);
    const text=place[name]?.trim() || null;
    const state=factState(text,{...proof,link:link?.href},now);
    return {state,link,editorial:proof.editorial,checkedAt:proof.checkedAt,value:state==='checked'?text:null} as const;
  }
  const hours=field('hours'),admission=field('admission');
  return {hours,admission,openAtArrival:timeFit(hours.value,arrival),
    withinBudget:priceFit(admission.value?place.admissionRangeVnd:undefined,limit)} as const;
}
