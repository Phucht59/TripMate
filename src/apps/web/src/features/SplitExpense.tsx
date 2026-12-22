import {useRef,useState} from 'react';
import type {z} from 'zod';
import {allocateExpense,refundAllocation,costAllocation,currencyCode,currencyDigits,expenseCategories,plannedExpense,
  type expense,type expensesOverview,type refundable,type Allocation} from '@tripmate/api-contract/journey';
import {Modal,Message} from '@/components/tripmate/Controls';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {money} from './expenseMoney';
import type {TripResult} from './journey';

type Item=z.infer<typeof expense>;
type Overview=z.infer<typeof expensesOverview>;
type Body=z.infer<typeof plannedExpense>;
type Amounts=Record<string,string>;

function parseMinor(value:string,digits:number,lang:string){
  const point=lang==='vi'?',':'.';
  const group=lang==='vi'?'.':',';
  const [whole,fraction,...extra]=value.trim().split(point);
  const grouped=lang==='vi'?/^\d{1,3}(?:\.\d{3})+$/:/^\d{1,3}(?:,\d{3})+$/;
  if(extra.length || (!/^\d+$/.test(whole) && !grouped.test(whole)))return 0;
  if(fraction!==undefined && (!/^\d+$/.test(fraction) || fraction.length>digits))return 0;
  const result=Number(whole.split(group).join('')+(fraction??'').padEnd(digits,'0'));
  return Number.isSafeInteger(result)&&result>0&&result<=1_000_000_000*10**digits?result:0;
}

function Lines({allocation,total,currency,names,refund}:{
  refund?:boolean;
  allocation:Allocation;total:number;currency:string;names:Map<string,string>;
}){
  const t=useTranslate();
  const lines=allocateExpense(total,allocation);
  if(!lines)return null;
  const name=(uid:string)=>names.get(uid)??t('Thành viên cũ');
  return <div className="tm-split-lines">
    <strong>{refund?t('Hoàn cho người ứng'):t('Đã ứng')}</strong>
    {lines.paid.map(line=><div key={'p'+line.uid}><bdi>{name(line.uid)}</bdi><b>{money(line.minorAmount,currency,true)}</b></div>)}
    <strong>{refund?t('Giảm phần phải chịu'):t('Phần phải chịu')}</strong>
    {lines.shares.map(line=><div key={'s'+line.uid}><bdi>{name(line.uid)}</bdi><b>{money(line.minorAmount,currency,true)}</b></div>)}
  </div>;
}

export function SplitExpense({trip,overview,item,close,saved}:{
  trip:TripResult;overview:Overview;item?:Item;close:()=>void;saved:()=>void;
}){
  const t=useTranslate();
  const lang=useLanguage(state=>state.language);
  const generation=useSession(state=>state.generation);
  const [code,setCode]=useState(item?.currency??'VND');
  const [raw,setRaw]=useState('');
  const [method,setMethod]=useState<Allocation['method']>('equal');
  const [payments,setPayments]=useState<Amounts>({});
  const [weights,setWeights]=useState<Amounts>({});
  const [excluded,setExcluded]=useState<string[]>([]);
  const [review,setReview]=useState<Body>();
  const attempts=useRef(new Map<string,string>());
  const [invalid,setInvalid]=useState('');
  const names=new Map(overview.members.map(person=>[person.uid,person.name]));
  const path='/v1/trips/'+trip.trip.id+'/finance/expenses';
  const canRefund=!!item && !item.refundOf && !!overview.finance && overview.canManage && trip.trip.state==='OPEN';
  const remaining=useResource<z.infer<typeof refundable>>(canRefund?path+'/'+item.id:null);
  const save=useMutation(async(body:Body)=>{
    const result=await api<{id:string}>(path,{method:'POST',generation,body});
    if(result && useSession.getState().generation===generation)saved();
    return result;
  },review);
  const currency=currencyCode.safeParse(code).success?code:'VND';
  const digits=currencyDigits(currency);
  const total=parseMinor(raw,digits,lang);
  const paid=Object.entries(payments).filter(([,value])=>value!=='').map(([uid,value])=>({uid,minorAmount:parseMinor(value,digits,lang)}));
  const selected=overview.members.filter(member=>!excluded.includes(member.uid));
  const split=selected.map(({uid})=>({uid,minorAmount:method==='equal'?1:parseMinor(weights[uid]??'',method==='parts'?0:method==='percent'?2:digits,lang)}));
  const allocation=costAllocation.safeParse({paid,weights:split,method});
  const lines=allocation.success && allocateExpense(total,allocation.data);
  const paidAmount=paid.reduce((n,row)=>n+row.minorAmount,0);
  const methods={equal:t('Chia đều'),parts:t('Theo phần'),percent:t('Theo tỷ lệ %'),exact:t('Số tiền cụ thể')};
  const stale=save.error instanceof TripMateError && [403,404,409].includes(save.error.status);
  const current=item?.allocation;
  const refund=review?.kind==='refund' && remaining.data && review.expected===remaining.data.version && total<=remaining.data.amount
    ? refundAllocation(remaining.data,total) : null;
  const name=(id:string)=>names.get(id)??t('Thành viên cũ');
  function preview(f:FormData){
    const note=String(f.get('note')??'').trim();
    if(!note || !total || currency!==code)return setInvalid(t('Kiểm tra tên khoản, mã tiền và số tiền.'));
    if(!item && (!lines || paid.some(person=>!names.has(person.uid))))return setInvalid(t('Tổng tiền ứng và phần chia phải khớp. Kiểm tra từng người.'));
    if(item && (!remaining.data || total>remaining.data.amount))return setInvalid(t('Số hoàn vượt phần còn lại.'));
    const draft=item?{kind:'refund',sourceId:item.id,minorAmount:total,expected:remaining.data?.version,note}
      :{kind:'purchase',originalAmount:total/10**digits,allocation:allocation.data,currency,category:f.get('category'),note,
        ...(f.get('activity') && {activityId:f.get('activity')})};
    const key=JSON.stringify(draft);
    const operationId=attempts.current.get(key)??operationKey();
    attempts.current.set(key,operationId);
    const parsed=plannedExpense.safeParse({...draft,operationId});
    if(!parsed.success)return setInvalid(t('Kiểm tra lại khoản chi.'));
    setReview(parsed.data);
  }
  const activity=trip.activities.find(stop=>stop.id===item?.activityId);
  return <Modal title={item?.note??t('Chia khoản chi chung')} close={close} busy={save.pending} className="tm-split-dialog">
    {review && <div className="tm-stack">
      <h3>{review.note} · {money(total,currency,true)}</h3>
      {item?.funded && <strong>{t('Hoàn vào quỹ chung')}</strong>}
      {review.kind==='purchase'?<Lines allocation={review.allocation} total={total} names={names} currency={currency}/>:
        refund && <Lines allocation={{method:'exact',weights:refund.shares,paid:refund.paid}} refund total={total} names={names} currency={currency}/>}
      <small>{review.kind==='refund'?t('Hoàn theo tỷ lệ còn lại của người ứng và người chịu. Khoản gốc vẫn ở trong sổ.'):
        t('Cả nhóm thấy khoản này. Khi cần sửa, hãy ghi khoản hoàn và tạo lại.')}</small>
      {stale?<p role="alert">{t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p>:<Message error={save.error}/>}
      {!stale && <button type="button" className="tm-button tm-primary" disabled={save.pending} onClick={()=>void save.run(review)}>
        {review.kind==='purchase'?t('Ghi vào sổ chung'):t('Xác nhận ghi hoàn')}</button>}
      <button type="button" className="tm-text-button" disabled={save.pending} onClick={()=>{setReview(undefined);if(stale)remaining.refresh();}}>{t('Quay lại')}</button>
    </div>}
    <div hidden={!!review}>
      {item && current && <div className="tm-stack">
        <strong>{item.funded && t('Quỹ chung')+' · '}{item.refundOf?t('Khoản hoàn'):methods[current.method]} · {money(item.originalAmount,currency)}</strong>
        {activity && <span>{activity.title}</span>}
        <small>{item.refundOf?t('Tham chiếu khoản gốc'):t('Mã khoản chi')} · {(item.refundOf??item.id).slice(0,8)}</small>
        <Lines refund={!!item.refundOf} allocation={current} total={Math.round(item.originalAmount*10**digits)} names={names} currency={currency}/>
        <Message loading={remaining.loading} error={remaining.error} retry={remaining.refresh}/>
        {remaining.data && <strong>{t('Có thể hoàn')} · {money(remaining.data.amount,currency,true)}</strong>}
      </div>}
      {(!item || (remaining.data && remaining.data.amount>0)) && <form className="tm-form" onChange={()=>setInvalid('')} onSubmit={event=>{
        event.preventDefault();preview(new FormData(event.currentTarget));
      }}>
        <label>{item?t('Lý do hoàn'):t('Tên khoản chi')}<input name="note" maxLength={200} required/></label>
        <div className="tm-round-pair">
          <label>{item?t('Số hoàn'):t('Số tiền')}<input name="total" inputMode="decimal" value={raw} onChange={event=>setRaw(event.target.value)} required/></label>
          {!item && <label>{t('Loại tiền')}<input name="currency" value={code} maxLength={3} onChange={event=>setCode(event.target.value.toUpperCase())}/></label>}
        </div>
        {raw && !total && <small role="alert">{t('Số tiền không hợp lệ.')}</small>}
        {code!==currency && <small role="alert">{t('Kiểm tra mã tiền tệ, ví dụ VND hoặc USD.')}</small>}
        {!item && <>
          <label>{t('Danh mục chi phí')}<select name="category">{expenseCategories.map(cat=><option value={cat} key={cat}>{t(cat)}</option>)}</select></label>
          <label>{t('Gắn với hoạt động')}<select name="activity">
            <option value="">{t('Không gắn')}</option>
            {trip.activities.map(stop=><option key={stop.id} value={stop.id}>{[stop.title,stop.date,stop.time].filter(Boolean).join(' · ')}</option>)}
          </select></label>
          <strong>{t('Đã ứng')} · {money(paidAmount,currency,true)}</strong>
          <small>{t('Để trống người không ứng tiền.')}</small>
          {overview.members.map(person=><label className="tm-share-entry" key={person.uid}>
            <bdi>{person.name}</bdi><input name={'pay-'+person.uid} inputMode="decimal" value={payments[person.uid]??''}
              aria-invalid={payments[person.uid] && !parseMinor(payments[person.uid],digits,lang)?true:undefined}
              onChange={event=>setPayments({...payments,[person.uid]:event.target.value})}/>
          </label>)}
          <label>{t('Cách chia')}<select name="method" value={method} onChange={event=>{setMethod(event.target.value as Allocation['method']);setWeights({});}}>
            {Object.entries(methods).map(([id,title])=><option key={id} value={id}>{title}</option>)}
          </select></label>
          {overview.members.map(({uid})=><div className="tm-share-entry" key={uid}>
            <label className="tm-check-row"><input type="checkbox" checked={!excluded.includes(uid)}
              onChange={event=>setExcluded(event.target.checked?excluded.filter(id=>id!==uid):[...excluded,uid])}/>{name(uid)}</label>
            {method!=='equal' && !excluded.includes(uid) && <input name={'share-'+uid} aria-label={methods[method]+' · '+name(uid)}
              inputMode="decimal" required value={weights[uid]??''} onChange={event=>setWeights({...weights,[uid]:event.target.value})}/>}
          </div>)}
          <small>{t('Phần lẻ ưu tiên số dư lớn nhất. Nếu bằng nhau, chia theo thứ tự mã tài khoản.')}</small>
        </>}
        {invalid && <small role="alert">{invalid}</small>}
        <button className="tm-button tm-primary">{item?t('Xem trước khoản hoàn'):t('Xem trước phần chia')}</button>
      </form>}
    </div>
  </Modal>;
}
