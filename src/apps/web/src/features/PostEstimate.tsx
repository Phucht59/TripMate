import {useId,useState} from 'react';
import {MoneyInput} from './MoneyInput';
import {useTranslate} from '@/lib/language';
import {currencies,type CostDraft,type Estimate,emptyCost,checkEstimate,type EstimateKey} from '@/lib/postEstimate';

export function PostEstimate({value}:{value?:Estimate}){
  const t=useTranslate();
  if(!value)return null;
  const {min,max,currency,scope,people,days}=value;
  const money=new Intl.NumberFormat(document.documentElement.lang==='en'?'en-US':'vi-VN',{style:'currency',currency,currencyDisplay:'code'});
  return <div className="tm-post-estimate">
    <strong>{min===max?money.format(min):money.format(min)+' – '+money.format(max)}</strong>
    <span>{t(scope==='person'?'Mỗi người':'Cả chuyến')} · {people} {t('người',people)} · {days} {t('ngày',days)}</span>
    <small>{t('Ước tính do tác giả chia sẻ')}</small>
  </div>;
}

export function EstimateForm({value,change}:{value?:CostDraft;change:(draft?:CostDraft)=>void}){
  const t=useTranslate();
  const prefix=useId();
  const [seen,mark]=useState<Partial<Record<EstimateKey,boolean>>>({});
  const {estimate,errors,reversed}=checkEstimate(value??emptyCost());
  return <div className="tm-estimate-fields">
    <label className="tm-check-row">
      <input name="shareEstimate" type="checkbox" checked={!!value} onChange={event=>{mark({});change(event.target.checked?emptyCost():undefined)}}/>
      <span>{t('Chia sẻ khoảng chi phí')}</span>
    </label>
    {value && <>
      <small>{t('Chỉ chia sẻ các số bạn nhập ở đây với người xem bài. Sổ chi và công nợ vẫn riêng tư.')}</small>
      <div className="tm-estimate-grid">
        <label>{t('Phạm vi')}<select name="costScope" value={value.scope} onChange={e=>change({...value,scope:e.target.value as CostDraft['scope']})}>
          <option value="trip">{t('Cả chuyến')}</option>
          <option value="person">{t('Mỗi người')}</option>
        </select></label>
        <label>{t('Loại tiền')}<select name="costCurrency" value={value.currency}
          onChange={e=>change({...value,currency:e.target.value})}>
          {currencies.map(code=><option key={code}>{code}</option>)}
        </select></label>
        {(['min','max','people','days'] as const).map(name=>{
          const label=t(({min:'Từ',max:'Đến',people:'Số người',days:'Số ngày'})[name]);
          const error=(seen[name]||value[name]) && errors[name];
          const id=prefix+'-'+name;
          const props={name:'cost-'+name,maxLength:18,'aria-label':label,'aria-invalid':error?true:undefined,
            'aria-describedby':error?id:undefined,onBlur:()=>mark(last=>({...last,[name]:true}))};
          const update=(text:string)=>change({...value,[name]:text});
          return <label key={name}>{label}
            {name==='min'||name==='max'?
              <MoneyInput {...props} allowUnits amount={value[name]} currency={value.currency} onChange={update}/>:
              <input {...props} type="text" inputMode="numeric" value={value[name]} onChange={event=>update(event.target.value)}/>}
            {error && <small id={id} role="status">{t(error)}</small>}
          </label>;
        })}
      </div>
      {reversed && <button type="button" className="tm-inline-action" onClick={()=>change({...value,min:value.max,max:value.min})}>
        {t('Đổi chỗ hai số')}
      </button>}
      {estimate?<PostEstimate value={estimate}/>:!reversed && (['min','max','people','days'] as const).some(k=>!value[k]) && <small>{t('Điền đủ bốn ô để xem trước khoảng chi phí.')}</small>}
    </>}
  </div>;
}
