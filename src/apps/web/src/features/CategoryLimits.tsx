import {useState} from 'react';
import {currencyCode,currencyDigits,expenseCategories,usageLevel,type CategoryPlan} from '@tripmate/api-contract/journey';
import {Modal,Message} from '@/components/tripmate/Controls';
import {TripMateError,useMutation} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {money,parseMinor} from './expenseMoney';
import {wholeVnd} from './assistant/companionInput';

type Category=typeof expenseCategories[number];
type Scope='shared'|'private';
type Limit=CategoryPlan['limits'][number]['limit'];
type Draft={version:string;category:Category;limit?:Limit};

export function CategoryLimits({plan,visibility,canEdit,record,refresh,syncing}:{
  plan:CategoryPlan;visibility:Scope;canEdit:boolean;record:(action:'finance/limits',input:object)=>Promise<unknown>;
  refresh:()=>void;syncing:boolean;
}){
  const t=useTranslate();
  const lang=useLanguage(state=>state.language);
  const shared=visibility==='shared';
  const [draft,setDraft]=useState<Draft>();
  const [amount,setAmount]=useState('');
  const [code,setCode]=useState('');
  const [unitChanged,markUnitChange]=useState(false);
  const [threshold,setThreshold]=useState('80');
  const [removing,setRemoving]=useState(false);
  const limitFor=(category:Category)=>plan.limits.find(item=>item.category===category)?.limit;
  const begin=(category:Category)=>{
    const limit=limitFor(category);
    setDraft({limit,category,version:plan.version});
    setRemoving(false);
    markUnitChange(false);
    setCode(limit?.currency??'VND');
    setThreshold(String(limit?.warnAt??80));
    setAmount(limit?new Intl.NumberFormat(lang,{maximumFractionDigits:currencyDigits(limit.currency)})
      .format(limit.minorAmount/10**currencyDigits(limit.currency)):'');
  };
  const save=useMutation((limit:Limit|null)=>record('finance/limits',{
    version:draft?.version,category:draft?.category,visibility,limit,
  }),draft);
  const stale=plan.version!==draft?.version || (save.error instanceof TripMateError && [403,404,409].includes(save.error.status));
  const close=()=>{setDraft(undefined);if(stale)refresh();};
  const currency=currencyCode.safeParse(code).success?code:'';
  const minorAmount=currency==='VND' ? wholeVnd(amount)??parseMinor(amount,0,lang)
    : currency?parseMinor(amount,currencyDigits(currency),lang):0;
  const warnAt=/^\d+$/.test(threshold)?Number(threshold):0;
  const valid=!!minorAmount && warnAt>=1 && warnAt<=100;
  const scope=shared?t('Hạn mức nhóm'):t('Hạn mức riêng');
  const rows=expenseCategories.map(category=>{
    const limit=limitFor(category);
    const values=plan.totals?.filter(line=>line.category===category);
    const spent=values?.find(item=>item.currency===limit?.currency)?.amount??0;
    const other=values?.filter(item=>item.currency!==limit?.currency)??[];
    return {category,limit,spent,other,level:limit && values?usageLevel(spent,limit):'ok'};
  });
  // Keep category order stable within the configured and unconfigured groups.
  rows.sort((a,b)=>Number(!!b.limit)-Number(!!a.limit));
  const alerts=rows.filter(item=>item.level!=='ok');
  if(!canEdit&&!plan.limits.length)return null;
  return <details className="tm-finance-details tm-limits">
    <summary>{scope}{alerts.length>0 && <span> · {t('Cảnh báo')} · {alerts.map(row=>t(row.category)).join(', ')}</span>}</summary>
    <p>{shared?t('Theo dõi chi chung theo từng danh mục. Hạn mức này không đổi ngân sách cả chuyến.'):
      t('Chỉ bạn thấy hạn mức và các khoản chi riêng.')}</p>
    {plan.totals===null && <p role="status">{t('Sổ cũ chưa đủ tổng theo danh mục. Chưa thể cảnh báo chính xác.')}</p>}
    {rows.map(({category,limit,spent,other,level})=>(canEdit||limit||other.length>0)&&
      <div className="tm-limit-line" key={category} data-level={level}>
        <div className="tm-money-person">
          <strong>{t(category)}</strong>
          {canEdit && <button className="tm-text-button" type="button" onClick={()=>begin(category)}
            aria-label={(limit?t('Sửa hạn mức'):t('Đặt hạn mức'))+' · '+t(category)}>{limit?t('Sửa'):t('Đặt hạn mức')}</button>}
        </div>
        {limit && <>
          <span>{plan.totals && money(spent,limit.currency,true)+' / '}{money(limit.minorAmount,limit.currency,true)}</span>
          {plan.totals && <progress aria-label={t(category)} max={limit.minorAmount} value={Math.min(spent,limit.minorAmount)}/>}
          <small>{level==='over'?t('Vượt')+' '+money(spent-limit.minorAmount,limit.currency,true):
            (level==='warn'?t('Đã chạm ngưỡng'):t('Nhắc ở mức'))+' '+limit.warnAt+'%'}</small>
        </>}
        {!!other.length && <small>{limit?t('Ngoài hạn mức'):t('Đã chi')} · {other.map(row=>money(row.amount,row.currency,true)).join(' · ')}</small>}
      </div>)}
    {draft && <Modal title={scope+' · '+t(draft.category)} close={close} busy={save.pending} className="tm-limit-dialog">
      <form className="tm-form" onSubmit={async event=>{
        event.preventDefault();
        if(!canEdit || stale || syncing || save.pending || (!removing && !valid))return;
        if(await save.run(removing?null:{currency,minorAmount,warnAt})){setDraft(undefined);refresh();}
      }}>
        {removing?<p>{t('Gỡ hạn mức này? Các khoản chi đã ghi vẫn được giữ lại.')}</p>:<>
          <label>{t('Hạn mức')}<input name="amount" inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)} data-initial-focus/></label>
          {currency && amount && !minorAmount && <small role="alert">{t('Số tiền không hợp lệ.')}</small>}
          <label>{t('Loại tiền')}<input name="currency" maxLength={3} required value={code} onChange={e=>{
            const next=e.target.value.toUpperCase();
            if(next===code)return;
            if(amount)markUnitChange(true);
            setAmount('');
            setCode(next);
          }}/></label>
          {unitChanged && !amount && currency && <small role="status">{t('Đã đổi loại tiền. Nhập lại số tiền theo')} <bdi>{currency}</bdi>.</small>}
          {!currency && <small role="alert">{t('Kiểm tra mã tiền tệ, ví dụ VND hoặc USD.')}</small>}
          <label>{t('Ngưỡng nhắc (%)')}<input name="threshold" type="number" min={1} max={100} required value={threshold} onChange={e=>setThreshold(e.target.value)}/></label>
          {valid && <p>{money(minorAmount,currency,true)} · {t('Nhắc ở mức')} {warnAt}%</p>}
          <small>{shared?t('Cả nhóm thấy hạn mức này.'):t('Chỉ bạn thấy hạn mức và các khoản chi riêng.')}</small>
        </>}
        {stale || !canEdit?<p role="alert">{t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p>:<>
          <Message error={save.error}/>
          <button className="tm-button tm-primary" type="submit" disabled={syncing || save.pending || (!removing&&!valid)}>
            {removing?t('Xác nhận gỡ'):t('Lưu hạn mức')}</button>
          {draft.limit&&!removing && <button type="button" disabled={save.pending} className="tm-text-button" onClick={()=>setRemoving(true)}>{t('Gỡ hạn mức')}</button>}
        </>}
        <button className="tm-text-button" type="button" disabled={save.pending} onClick={()=>removing&&!stale?setRemoving(false):close()}>
          {stale?t('Cập nhật'):t('Quay lại')}</button>
      </form>
    </Modal>}
  </details>;
}
