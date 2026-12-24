import {useTranslate} from '@/lib/language';
import {currencies,type CostDraft,type Estimate,emptyCost,readEstimate} from '@/lib/postEstimate';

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
  const estimate=readEstimate(value);
  const reversed=value && Number(value.min.replace(',','.'))>Number(value.max.replace(',','.'));
  return <div className="tm-estimate-fields">
    <label className="tm-check-row">
      <input name="shareEstimate" type="checkbox" checked={!!value} onChange={event=>change(event.target.checked?emptyCost():undefined)}/>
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
          onChange={e=>change({...value,currency:e.target.value,min:'',max:''})}>
          {currencies.map(code=><option key={code}>{code}</option>)}
        </select></label>
        {(['min','max','people','days'] as const).map(name=><label key={name}>
          {t(({min:'Từ',max:'Đến',people:'Số người',days:'Số ngày'})[name])}
          <input name={'cost-'+name} type="text" inputMode={name==='min'||name==='max'?'decimal':'numeric'} maxLength={18}
            value={value[name]} onChange={event=>change({...value,[name]:event.target.value})}/>
        </label>)}
      </div>
      {estimate?<PostEstimate value={estimate}/>:<small role="status">{t(reversed?'Số tiền ở ô “Đến” cần lớn hơn hoặc bằng ô “Từ”.':'Nhập đủ khoảng tiền, số người và số ngày. Không dùng dấu phân nhóm hàng nghìn.')}</small>}
    </>}
  </div>;
}
