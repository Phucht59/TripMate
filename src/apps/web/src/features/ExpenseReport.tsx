import {useEffect,useEffectEvent,useLayoutEffect,useRef,useState} from 'react';
import {ChartNoAxesColumn} from 'lucide-react';
import type {z} from 'zod';
import {type expense,type CategoryPlan} from '@tripmate/api-contract/journey';
import {TripMateError,useMutation} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {Modal,Message} from '@/components/tripmate/Controls';
import {breakdown,decimalAmount,type Mode} from './costBreakdown';
import {money} from './expenseMoney';

type Scope='private'|'shared';
type Props={category:z.infer<typeof expense>['category']|'';rows:z.infer<typeof expense>[];uid:string;zone:string;scope:Scope;names:Map<string,string>;
  tripId:string;plan:CategoryPlan;partial:boolean;busy:boolean;loadFailed:boolean;load:()=>void;refresh:()=>void;verify:(signal?:AbortSignal)=>Promise<CategoryPlan>};
const labels={date:'Ngày ghi sổ',payer:'Người ứng',category:'Hạng mục',mine:'Phần của tôi'};
function ordered(plan:CategoryPlan){
  return plan.totals?.slice().sort((a,b)=>a.category.localeCompare(b.category)||a.currency.localeCompare(b.currency));
}
export function ExpenseReport({category,rows,uid,zone,scope,names,plan,partial,busy,loadFailed,load,refresh,verify}:Props){
  const t=useTranslate();
  const [show,open]=useState(false);
  const [mode,choose]=useState<Mode>('category');
  const [preview,check]=useState<CategoryPlan>();
  const [confirmed,confirm]=useState<CategoryPlan>();
  const [failed,fail]=useState(false);
  const content=useRef<HTMLDivElement>(null);
  const liveRead=useEffectEvent(verify);
  // Confirm a fresh version before each screen. Aborting ends this visit,
  // so a late response cannot re-open a report or replace a newer draft.
  useEffect(()=>{
    if(!show)return;
    const controller=new AbortController();
    void liveRead(controller.signal).then(fresh=>{
      if(!controller.signal.aborted)confirm(fresh);
    },()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[show,preview]);
  useLayoutEffect(()=>{
    if(show)content.current?.closest('.tm-dialog')?.querySelector<HTMLElement>('.tm-dialog-header h2')?.focus({preventScroll:true});
  },[show,preview]);
  const close=()=>{open(false);check(undefined);confirm(undefined);fail(false)};
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[]);
  const shared=scope==='shared';
  const scopeLabel=t(shared?'Chi phí chung':'Chi phí riêng');
  const snapshot=preview??plan;
  const allTotals=ordered(snapshot);
  const totals=category ? allTotals?.filter(row=>row.category===category) : allTotals;
  const differs=(other:CategoryPlan)=>other.version!==snapshot.version || JSON.stringify(ordered(other))!==JSON.stringify(allTotals);
  const changed=(preview && differs(plan)) || (confirmed && differs(confirmed));
  const exportReport=useMutation(async()=>{
    const live=await verify();
    if(!mounted.current || document.hidden || !confirmed || !totals || differs(live))
      throw new TripMateError(409,'conflict');
    // Exports contain fixed labels, currency codes and numeric values only.
    const csv=[[t('Phạm vi'),t('Hạng mục'),t('Loại tiền'),t('Thực chi')],...totals.map(row=>
      [scopeLabel,t(row.category),row.currency,decimalAmount(row.amount,row.currency)])]
      .map(line=>line.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n');
    const href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=href;link.download=shared?'TripMate-chi-chung.csv':'TripMate-chi-rieng.csv';
    link.click();window.setTimeout(()=>URL.revokeObjectURL(href),30000);
    return true;
  },snapshot);
  const denied=exportReport.error instanceof TripMateError && [401,403,404,409].includes(exportReport.error.status);
  const full=mode==='category' && !!totals;
  const groups=!show?[]:full?totals!.map(({category,currency,amount})=>({key:category,currency,amount})):
    breakdown(rows,scope,mode,uid,zone);
  const label=(key:string)=>mode==='date'?key.split('-').reverse().join('/'):mode==='payer'?names.get(key)??t('Thành viên cũ'):t(key);
  return <>
    <button type="button" className="tm-text-button tm-report-open" onClick={()=>open(true)} aria-label={t('Xem báo cáo chi phí')}>
      <ChartNoAxesColumn size={18} aria-hidden="true"/><span>{t('Báo cáo chi phí')}</span>
    </button>
    {show && <Modal title={preview?t('Xem trước tệp CSV'):t('Báo cáo chi phí')} close={close} busy={exportReport.pending}>
      <div className="tm-stack tm-cost-report" ref={content}>
        <strong>{scopeLabel} · {t(category || 'Tất cả danh mục')}</strong>
        {failed || loadFailed || changed || denied?<div role="alert">
          <p>{failed || loadFailed?(document.documentElement.lang==='en'?'Could not verify the ledger. Try again.':'Chưa đối chiếu được sổ. Hãy thử lại.'):t('Dữ liệu hoặc quyền đã thay đổi. Xem lại báo cáo trước khi lưu.')}</p>
          <button type="button" className="tm-button" onClick={()=>{close();refresh()}}>{t('Tải lại')}</button>
        </div>:!confirmed?<p role="status">{t('Đang kiểm tra…')}</p>:<>
          {!preview && <div className="tm-actions" role="group" aria-label={t('Xem theo')}>
            {(Object.keys(labels) as Mode[]).filter(key=>shared || key==='date' || key==='category').map(key=>
              <button key={key} className="tm-chip" type="button" aria-pressed={key===mode} onClick={()=>choose(key)}>{t(labels[key])}</button>)}
          </div>}
          {preview?<p>{t('Tệp gồm phạm vi, hạng mục, loại tiền và thực chi. Không kèm tên người, ghi chú hoặc mã đặt chỗ.')}</p>:
            <small>{mode==='date'?t('Theo ngày ghi vào sổ, kể cả khoản hoàn.')+' · '+zone:
              mode==='mine'?t('Phần bạn chịu sau hoàn tiền, trước đối soát.'):
              mode==='payer'?t('Số ứng ròng, gồm phần quỹ đã dùng theo từng người góp.'):
              t('Đã trừ khoản hoàn. Cọc đang giữ và tiền góp quỹ chưa tính vào thực chi.')}</small>}
          {partial && !full && <div>
            <small>{t('Tạm tính trên các khoản đã tải. Còn khoản khác trong sổ.')}</small>
            <button type="button" className="tm-text-button" disabled={busy} onClick={load}>{t('Tải thêm khoản chi')}</button>
          </div>}
          <dl>{groups.map(({key,currency,amount})=><div key={JSON.stringify([key,currency])}>
            <dt>{label(key)} · {currency}</dt><dd>{money(amount,currency,true)}</dd>
          </div>)}</dl>
          {!groups.length && <small>{t('Chưa có khoản phù hợp.')}</small>}
          {full && !!groups.length && (preview?<>
            <Message error={exportReport.error}/>
            <button type="button" className="tm-button tm-primary" disabled={busy || exportReport.pending}
              onClick={async()=>{if(await exportReport.run(undefined))close()}}>{t('Tải bản tóm tắt CSV')}</button>
            <button type="button" className="tm-text-button" disabled={exportReport.pending} onClick={()=>{confirm(undefined);check(undefined)}}>{t('Quay lại')}</button>
          </>:<button type="button" className="tm-button" disabled={busy} onClick={()=>{confirm(undefined);check(plan)}}>{t('Xem trước tệp CSV')}</button>)}
        </>}
      </div>
    </Modal>}
  </>;
}
