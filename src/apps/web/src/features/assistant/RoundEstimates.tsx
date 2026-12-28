import {useState} from 'react';
import type {Setup} from '@tripmate/api-contract/rounds';
import {currencyDigits} from '@tripmate/api-contract/journey';
import {useLanguage} from '@/lib/language';
import {money} from '../expenseMoney';
import './smartPlanner.css';

type Comparison=NonNullable<Setup['comparison']>;
export function readEstimates(form:FormData,names:string[]):Setup['comparison']{
  const currency=form.get('comparisonCurrency');
  if(!currency)return;
  const entries=names.flatMap((option,i)=>{
    const minutes=form.get('estimateMinutes'+i);
    const amount=form.get('estimateAmount'+i);
    return minutes||amount?[{option,...(minutes?{minutes:Number(minutes)}:{}),...(amount?{amount:Number(amount)}:{})}]:[];
  });
  if(entries.length)return {currency:String(currency),entries};
}

export function EstimateEditor({options,initial}:{options:string[];initial?:Comparison}){
  const en=useLanguage(s=>s.language==='en');
  const [currency,choose]=useState(initial?.currency??'VND');
  const [reset,renew]=useState(0);
  if(options.length<2 || options.length>12 || new Set(options).size!==options.length)return null;
  return <details className="tm-estimate-editor">
    <summary>{en?'Compare time and cost · optional':'So sánh thời gian và chi phí · tùy chọn'}</summary>
    <small>{en?'The group will see these estimates. Leave unknown values blank. No money is recorded.':
      'Nhóm sẽ thấy ước tính này. Bỏ trống nếu chưa rõ. Số tiền không được ghi vào sổ.'}</small>
    <label>{en?'Currency per person':'Đơn vị tính cho mỗi người'}
      <select name="comparisonCurrency" value={currency} onChange={e=>{choose(e.target.value);renew(n=>n+1)}}>
        {Intl.supportedValuesOf('currency').map(code=><option key={code} value={code}>{code}</option>)}
      </select>
    </label>
    <small>{en?'Changing currency clears all prices.':'Đổi tiền tệ sẽ xóa các mức giá đã nhập.'}</small>
    {options.map((name,i)=>{
      const row=initial?.entries.find(entry=>entry.option===name);
      return <div key={name} className="tm-round-estimate">
        <strong><bdi>{name}</bdi></strong>
        <div className="tm-round-pair">
          <label>{en?'Total minutes':'Tổng số phút'}<input name={'estimateMinutes'+i} type="number" min={1} max={14*1440} step="1"
            inputMode="numeric" defaultValue={row?.minutes}/></label>
          <label>{en?'Per person':'Mỗi người'} · {currency}
            <input key={reset} name={'estimateAmount'+i} type="number" min={0} max={1_000_000_000} inputMode="decimal"
              step={1/10**currencyDigits(currency)} defaultValue={!reset ? row?.amount:undefined}/>
          </label>
        </div>
      </div>;
    })}
  </details>;
}

export function OptionEstimate({comparison,option}:{comparison?:Comparison;option:string}){
  const en=useLanguage(s=>s.language==='en');
  if(!comparison)return null;
  const {entries,currency}=comparison;
  const item=entries.find(e=>e.option===option);
  if(!item)return <small className="tm-round-delta">{en?'No estimate yet':'Chưa có ước tính'}</small>;
  const {minutes,amount}=item;
  const times=entries.flatMap(e=>e.minutes===undefined?[]:[e.minutes]);
  const costs=entries.flatMap(e=>e.amount===undefined?[]:[e.amount]);
  const lessTime=minutes!==undefined && minutes===Math.min(...times) && Math.max(...times)>minutes;
  const lessCost=amount!==undefined && amount===Math.min(...costs) && Math.max(...costs)>amount;
  const duration=minutes===undefined?'':[Math.floor(minutes/60)?Math.floor(minutes/60)+(en?'h':' giờ'):'',
    minutes%60?minutes%60+(en?'m':' phút'):''].filter(Boolean).join(' ');
  return <small className="tm-round-delta">
    {[duration,amount===undefined?'':money(amount,currency)+(en?' per person':'/người')].filter(Boolean).join(' · ')}
    {lessTime && <span>{en?'Shortest estimate':'Thời gian ngắn nhất đã nhập'}</span>}
    {lessCost && <span>{en?'Lowest estimate':'Chi phí thấp nhất đã nhập'}</span>}
  </small>;
}
