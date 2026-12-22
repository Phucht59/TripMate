import {useLanguage} from '@/lib/language';

export function money(amount: number, currency: string, fromMinor = false) {
  const format = new Intl.NumberFormat(useLanguage.getState().language, { style: 'currency', currency });
  const factor = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2);
  return format.format(fromMinor ? amount / factor : amount);
}

export function parseMinor(value:string,digits:number,lang:string){
  const point=lang==='vi'?',':'.';
  const group=lang==='vi'?'.':',';
  const [whole,fraction,...extra]=value.trim().split(point);
  const grouped=lang==='vi'?/^\d{1,3}(?:\.\d{3})+$/:/^\d{1,3}(?:,\d{3})+$/;
  if(extra.length || (!/^\d+$/.test(whole) && !grouped.test(whole)))return 0;
  if(fraction!==undefined && (!/^\d+$/.test(fraction) || fraction.length>digits))return 0;
  const result=Number(whole.split(group).join('')+(fraction??'').padEnd(digits,'0'));
  return Number.isSafeInteger(result)&&result>0&&result<=1_000_000_000*10**digits?result:0;
}
