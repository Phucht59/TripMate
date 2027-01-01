import {companionEnabled} from '@/lib/companion';
import {useRef,useState} from 'react';
import type {z} from 'zod';
import {allocateExpense,refundAllocation,costAllocation,currencyCode,currencyDigits,expenseCategories,plannedExpense,
  type expense,type expensesOverview,type refundable,type Allocation} from '@tripmate/api-contract/journey';
import {Modal,Message} from '@/components/tripmate/Controls';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {money,parseMinor} from './expenseMoney';
import type {TripResult} from './journey';

type Item=z.infer<typeof expense>;
type Overview=z.infer<typeof expensesOverview>;
type Body=z.infer<typeof plannedExpense>;
type Amounts=Record<string,string>;
type Access='read'|'manage'|'revoked'|'closed'|'unavailable';

function Lines({allocation,total,currency,names,refund,pending}:{
  refund?:boolean;pending?:boolean;
  allocation:Allocation;total:number;currency:string;names:Map<string,string>;
}){
  const t=useTranslate();
  const lines=allocateExpense(total,allocation);
  if(!lines)return null;
  const name=(uid:string)=>names.get(uid)??t('Thành viên cũ');
  return <div className="tm-split-lines">
    <strong>{refund?t('Hoàn cho người ứng'):t('Đã ứng')}</strong>
    {lines.paid.map(line=><div key={'p'+line.uid}><bdi>{name(line.uid)}</bdi><b>{money(line.minorAmount,currency,true)}</b></div>)}
    <strong>{pending?(refund?t('Giảm phần chia dự kiến'):t('Dự kiến chia khi tính chi phí')):refund?t('Giảm phần phải chịu'):t('Phần phải chịu')}</strong>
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
  const [unitChanged,markUnitChange]=useState(false);
  const [raw,setRaw]=useState('');
  const [deposit,setDeposit]=useState(false);
  const held=item?.deposit==='held';
  const [applying,setApplying]=useState(false);
  const [method,setMethod]=useState<Allocation['method']>('equal');
  const [payments,setPayments]=useState<Amounts>({});
  const [weights,setWeights]=useState<Amounts>({});
  const [excluded,setExcluded]=useState<string[]>([]);
  const [review,setReview]=useState<Body>();
  const attempts=useRef(new Map<string,string>());
  const [invalid,setInvalid]=useState('');
  const names=new Map(overview.members.map(person=>[person.uid,person.name]));
  const path='/v1/trips/'+trip.trip.id+'/finance/expenses';
  // This endpoint handles advanced splits, deposits and refunds. A member
  // without the separate grant can still inspect a recorded allocation.
  const canManage=trip.role!=='VIEWER' && !!overview.finance && overview.canManage && trip.trip.state==='OPEN';
  const [access,setAccess]=useState<Access>(item && !canManage?'read':'manage');
  const writable=access==='manage' && canManage;
  const canRefund=writable && !!item && !item.refundOf;
  const remaining=useResource<z.infer<typeof refundable>>(canRefund?path+'/'+item.id:null);
  const save=useMutation(async(body:Body)=>{
    if(!writable)return;
    const result=await api<{id:string}>(path,{method:'POST',generation,body});
    if(result && useSession.getState().generation===generation)saved();
    return result;
  },review);
  // An old confirmation must not become actionable again after a re-grant.
  // Keep the refusal even when disabling the remaining-balance query clears its error.
  const failure=save.error??remaining.error;
  if(access==='manage'){
    if(trip.trip.state!=='OPEN' || (failure instanceof TripMateError && failure.code==='trip-closed'))setAccess('closed');
    else if(!canManage || (failure instanceof TripMateError && failure.status===403))setAccess('revoked');
    else if(failure instanceof TripMateError && failure.status===404)setAccess('unavailable');
  }
  const notice=access==='closed'?t('Chuyến đi đã đóng.'):
    access==='revoked'?t('Vai trò của bạn không có quyền thực hiện thao tác này.'):
    access==='unavailable'?t('Nội dung này hiện không khả dụng.'):'';
  const currency=currencyCode.safeParse(code).success?code:'VND';
  const digits=currencyDigits(currency);
  const total=parseMinor(raw,digits,lang);
  const noAdvance=(raw:string)=>raw==='' || (companionEnabled && raw.trim()==='0');
  const paid=Object.entries(payments).filter(([,value])=>!noAdvance(value)).map(([uid,value])=>({uid,minorAmount:parseMinor(value,digits,lang)}));
  const selected=overview.members.filter(member=>!excluded.includes(member.uid));
  const split=selected.map(({uid})=>({uid,minorAmount:method==='equal'?1:parseMinor(weights[uid]??'',method==='parts'?0:method==='percent'?2:digits,lang)}));
  const allocation=costAllocation.safeParse({paid,weights:split,method});
  const lines=allocation.success && allocateExpense(total,allocation.data);
  const paidAmount=paid.reduce((n,row)=>n+row.minorAmount,0);
  const assigned=split.reduce((n,row)=>n+row.minorAmount,0);
  const target=method==='percent'?10000:method==='exact'?total:0;
  const showUnits=(units:number)=>method==='percent'?new Intl.NumberFormat(lang,{maximumFractionDigits:2}).format(units/100)+'%':money(units,currency,true);
  const shareSummary=target && split.length && split.every(row=>row.minorAmount>0)?
    t('Đã chia')+' '+showUnits(assigned)+' / '+showUnits(target)+(assigned===target?'':' · '+t(assigned<target?'Còn thiếu':'Vượt')+' '+showUnits(Math.abs(assigned-target))):'';
  const methods={equal:t('Chia đều'),parts:t('Theo phần'),percent:t('Theo tỷ lệ %'),exact:t('Số tiền cụ thể')};
  const similar=save.error instanceof TripMateError && save.error.code==='possible-activity-payment' && review?.kind==='purchase';
  const stale=!similar && save.error instanceof TripMateError && save.error.status===409;
  const current=item?.allocation;
  const refund=review && review.kind!=='purchase' && remaining.data && review.expected===remaining.data.version && total<=remaining.data.amount
    ? refundAllocation(remaining.data,total) : null;
  const name=(id:string)=>names.get(id)??t('Thành viên cũ');
  function preview(f:FormData){
    if(!writable)return;
    const note=String(f.get('note')??'').trim();
    if(!note || !total || currency!==code)return setInvalid(t('Kiểm tra tên khoản, mã tiền và số tiền.'));
    if(!item && paid.some(row=>!row.minorAmount))return setInvalid(t('Kiểm tra tiền ứng từng người. Để trống nếu không ứng.'));
    if(!item && paidAmount!==total)return setInvalid(t(paidAmount<total?'Tiền ứng còn thiếu':'Tiền ứng vượt tổng')+' '+money(Math.abs(paidAmount-total),currency,true));
    if(!item && !selected.length)return setInvalid(t('Chọn ít nhất một người chịu khoản chi.'));
    if(!item && split.some(row=>!row.minorAmount))return setInvalid(t('Nhập phần lớn hơn 0 hoặc bỏ chọn người không tham gia.'));
    if(!item && shareSummary && assigned!==target)return setInvalid(shareSummary);
    if(!item && (!lines || paid.some(person=>!names.has(person.uid))))return setInvalid(t('Tổng tiền ứng và phần chia phải khớp. Kiểm tra từng người.'));
    if(item && (!remaining.data || total>remaining.data.amount))return setInvalid(held?t('Vượt số cọc còn lại.'):t('Số hoàn vượt phần còn lại.'));
    const draft=item?{kind:applying?'apply-deposit':'refund',sourceId:item.id,minorAmount:total,expected:remaining.data?.version,note}
      :{kind:'purchase',...(deposit&&{deposit:true}),originalAmount:total/10**digits,allocation:allocation.data,currency,category:f.get('category'),note,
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
    {notice && <div className="tm-stack">
      <p role="alert">{notice}</p>
      <button type="button" className="tm-text-button" disabled={save.pending} onClick={close}>{t('Quay lại')}</button>
    </div>}
    {writable && review && <div className="tm-stack">
      <h3>{review.note} · {money(total,currency,true)}</h3>
      {(deposit || held) && <strong>{held?(applying?t('Chi từ cọc'):t('Nhận lại cọc')):t('Đặt cọc')}</strong>}
      {item?.funded && <strong>{t('Hoàn vào quỹ chung')}</strong>}
      {review.kind==='purchase'?<Lines pending={deposit} allocation={review.allocation} total={total} names={names} currency={currency}/>:
        refund && <Lines allocation={{method:'exact',weights:refund.shares,paid:refund.paid}} pending={held&&!applying} refund={!applying} total={total} names={names} currency={currency}/>}
      {held && refund && <strong>{t('Cọc còn sau bước này')} · {money(refund.next.amount,currency,true)}</strong>}
      <small>{deposit?t('Tiền cọc chờ xử lý. Chỉ khi chuyển thành chi phí mới tính vào tổng chi và cân đối nhóm.'):
        held?(applying?t('Chỉ phần này được tính vào chi phí. Nếu còn phải trả thêm, ghi riêng phần trả thêm.'):
          t('Khoản nhận lại giảm số cọc đang giữ. Tổng chi và cân đối nhóm giữ nguyên.')):review.kind==='refund'?t('Hoàn theo tỷ lệ còn lại của người ứng và người chịu. Khoản gốc vẫn ở trong sổ.'):
        t('Cả nhóm thấy khoản này. Khi cần sửa, hãy ghi khoản hoàn và tạo lại.')}</small>
      {similar?<p role="alert">{t('Sổ chung có khoản cùng số tiền và loại tiền. Kiểm tra khoản gắn với hoạt động trước khi ghi thêm.')}</p>:stale?<p role="alert">{t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p>:<Message error={save.error}/>}
      {!stale && <button type="button" className="tm-button tm-primary" disabled={save.pending} onClick={()=>void save.run(similar && review.kind==='purchase'?{...review,distinctActivity:true}:review)}>
        {similar?t('Đây là khoản khác, tôi muốn ghi thêm.'):deposit?t('Ghi khoản cọc'):held?(applying?t('Xác nhận chi từ cọc'):t('Xác nhận đã nhận lại cọc')):
          review.kind==='purchase'?t('Ghi vào sổ chung'):t('Xác nhận ghi hoàn')}</button>}
      <button type="button" className="tm-text-button" disabled={save.pending} onClick={()=>{setReview(undefined);if(stale)remaining.refresh();}}>{t('Quay lại')}</button>
    </div>}
    <div hidden={writable && !!review}>
      {item && current && <div className="tm-stack">
        <strong>{item.deposit && (held?t('Đặt cọc'):item.deposit==='returned'?t('Nhận lại cọc'):t('Chi từ cọc'))+' · '}{item.funded && t('Quỹ chung')+' · '}{item.refundOf?t('Khoản hoàn'):methods[current.method]} · {money(item.originalAmount,currency)}</strong>
        {activity && <span>{activity.title}</span>}
        <small>{item.refundOf||item.depositId?t('Tham chiếu khoản gốc'):t('Mã khoản chi')} · {(item.refundOf??item.depositId??item.id).slice(0,8)}</small>
        <Lines pending={held||item.deposit==='returned'} refund={!!item.refundOf} allocation={current} total={Math.round(item.originalAmount*10**digits)} names={names} currency={currency}/>
        <Message loading={remaining.loading} error={remaining.error} retry={remaining.refresh}/>
        {held && <p>{t('Chỉ phần cọc chuyển thành chi phí mới tính vào tổng chi và cân đối nhóm.')}</p>}
        {remaining.data && <strong>{held?t('Cọc chờ xử lý'):t('Có thể hoàn')} · {money(remaining.data.amount,currency,true)}</strong>}
      </div>}
      {writable && (!item || (remaining.data && remaining.data.amount>0)) && <form className="tm-form" onChange={()=>setInvalid('')} onSubmit={event=>{
        event.preventDefault();preview(new FormData(event.currentTarget));
      }}>
        {held && <label>{t('Xử lý cọc')}<select name="disposition" value={applying?'apply':'release'} onChange={e=>setApplying(e.target.value==='apply')}>
          <option value="release">{t('Nhận lại cọc')}</option><option value="apply">{t('Chi từ cọc')}</option>
        </select></label>}
        <label>{held?t('Nội dung'):item?t('Lý do hoàn'):t('Tên khoản chi')}<input name="note" maxLength={200} required/></label>
        <div className="tm-round-pair">
          <label>{item&&!held?t('Số hoàn'):t('Số tiền')}<input name="total" inputMode="decimal" value={raw} onChange={event=>setRaw(event.target.value)} required/></label>
          {!item && <label>{t('Loại tiền')}<input name="currency" value={code} maxLength={3} onChange={event=>{
            const next=event.target.value.toUpperCase();
            if(next===code)return;
            if(raw || Object.values(payments).some(Boolean) || (method==='exact' && Object.values(weights).some(Boolean)))markUnitChange(true);
            setCode(next);
            setRaw('');
            setPayments({});
            if(method==='exact')setWeights({});
          }}/></label>}
        </div>
        {raw && !total && <small role="alert">{t('Số tiền không hợp lệ.')}</small>}
        {code!==currency && <small role="alert">{t('Kiểm tra mã tiền tệ, ví dụ VND hoặc USD.')}</small>}
        {unitChanged && !raw && code===currency && <small role="status">{t('Đã đổi loại tiền. Nhập lại số tiền theo')} <bdi>{currency}</bdi>.</small>}
        {!item && <>
          <label className="tm-check-row"><input name="deposit" type="checkbox" checked={deposit} onChange={e=>setDeposit(e.target.checked)}/>
            {t('Đặt cọc')}</label>
          {deposit && <small>{t('Tiền cọc chờ xử lý. Chỉ khi chuyển thành chi phí mới tính vào tổng chi và cân đối nhóm.')}</small>}
          <label>{t('Danh mục chi phí')}<select name="category">{expenseCategories.map(cat=><option value={cat} key={cat}>{t(cat)}</option>)}</select></label>
          <label>{t('Gắn với hoạt động')}<select name="activity">
            <option value="">{t('Không gắn')}</option>
            {trip.activities.map(stop=><option key={stop.id} value={stop.id}>{[stop.title,stop.date,stop.time].filter(Boolean).join(' · ')}</option>)}
          </select></label>
          <strong>{t('Đã ứng')} · {money(paidAmount,currency,true)}</strong>
          <small>{t('Để trống người không ứng tiền.')}</small>
          {overview.members.map(person=><label className="tm-share-entry" key={person.uid}>
            <bdi>{person.name}</bdi><input name={'pay-'+person.uid} inputMode="decimal" value={payments[person.uid]??''}
              aria-invalid={payments[person.uid] && !noAdvance(payments[person.uid]) && !parseMinor(payments[person.uid],digits,lang)?true:undefined}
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
          {shareSummary && !invalid && <small role="status" className="tm-share-total">{shareSummary}</small>}
          <small>{t('Phần lẻ ưu tiên số dư lớn nhất. Nếu bằng nhau, chia theo thứ tự mã tài khoản.')}</small>
        </>}
        {invalid && <small role="alert">{invalid}</small>}
        <button className="tm-button tm-primary">{held?t('Xem trước xử lý cọc'):item?t('Xem trước khoản hoàn'):t('Xem trước phần chia')}</button>
      </form>}
    </div>
  </Modal>;
}
