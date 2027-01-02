import {companionEnabled} from '@/lib/companion';
import './tripOperations.css';
import {ChevronDown,ListFilter,Split} from 'lucide-react';
import {intentCounter,useIntent} from './assistant/intentCounter';
import {LedgerHelpTarget,rememberExpense} from './assistant/ledgerHelp';
import {BudgetSuggestion} from './assistant/BudgetSuggestion';
import {dropPrivateDraft,readPrivateDraft,rememberPrivateDraft,type ExpenseInputSource} from '@/state/personalDrafts';
import {expensePreview} from './assistant/companionInput';
import {DataSuggestions} from './DataSuggestions';
import {ExpenseReport} from './ExpenseReport';
import type {LedgerSnapshot} from '@tripmate/api-contract/journey';
import type {Page} from '@/lib/api';
import {PersonalBalance} from './PersonalBalance';
import { useFinanceSignal } from '@/lib/chatSignal';
import { isTripDenial, useTripDenial } from './useTripDenial';
import { useLanguage, useTranslate } from '@/lib/language';
import { useLocation } from 'react-router-dom';
import { usePageVisibility } from '@/lib/pageVisibility';
import { createPortal } from 'react-dom';
import { useEffectEvent, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowUpRight, ArrowRight, CheckCircle2, Wallet, LockKeyhole, Users, BedDouble, Bus, Clock3, Coffee, Ellipsis, ShoppingBag, Ticket } from 'lucide-react';
import type { z } from 'zod';
import {CategoryLimits} from './CategoryLimits';
import {SplitExpense} from './SplitExpense';
import { fundLines, fundTotals, debitFund, allocateExpense, equalExpenseShares, currencyCode, currencyDigits, fitsCurrency, expenseCategories, type expense, type expensesOverview, type reconciliationEvent } from '@tripmate/api-contract/journey';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import { expenseKey } from '@/state/expenseRecovery';
import { useWorkspace } from '@/state/workspace';
import type { Receipt } from './journey';
import { useSession } from '@/lib/session';
import type { TripResult } from './journey';

import { useTrip } from './Trips';

type Overview = z.infer<typeof expensesOverview>;
type Expense = z.infer<typeof expense>;

import {money} from './expenseMoney';
export {money} from './expenseMoney';
const categoryIcons = [Bus, BedDouble, Coffee, Ticket, ShoppingBag, Ellipsis];
import {MoneyInput} from './MoneyInput';

function amountProblem(t: ReturnType<typeof useTranslate>, amount: number, currency: string, budget = false) {
  if (!currencyCode.safeParse(currency).success) return t("Kiểm tra mã tiền tệ, ví dụ VND hoặc USD.");
  if (!budget && amount <= 0) return t("Số tiền phải lớn hơn 0.");
  if (fitsCurrency(amount,currency)) return '';
  const digits = currencyDigits(currency);
  return currency + ' · ' + (digits
    ? t("Nhập tối đa {n} chữ số sau dấu thập phân.").replace('{n}',String(digits))
    : t("Nhập số nguyên."));
}

function exactAmount(raw:string,currency:string,budget=false){
  if(!currencyCode.safeParse(currency).success || !/^\d+(?:\.\d+)?$/.test(raw))return false;
  if(currency==='VND' && !/^\d+$/.test(raw))return false;
  const number=Number(raw);
  return number>=(budget?0:currency==='VND'?1:0) && (budget||number>0) && number<=1_000_000_000 && fitsCurrency(number,currency);
}

function ExpenseAmount({ amount, currency, locked, onChange, budget = false }: { budget?: boolean; locked: boolean; amount: string; currency: string; onChange: (value: string) => void }) {
  const t = useTranslate();
  const vnd=currency==='VND';
  const validVnd = vnd && exactAmount(amount,currency,budget);
  const errorId = useId();
  const [attempted,setAttempted] = useState(false);
  const help = t(budget ? "Nhập số nguyên từ 0 đến 1.000.000.000 đồng" : "Nhập số nguyên từ 1 đến 1.000.000.000 đồng");
  const invalid = vnd && !validVnd && (attempted || !!amount);
  return <label className="tm-expense-amount-field">{t("Số tiền")}
    <span className="tm-expense-amount-entry">
      <MoneyInput amount={amount} currency={currency} onChange={onChange}
        allowUnits nativeDecimal
        disabled={locked} name={vnd?'vnd-display':'amount'} aria-label={t("Số tiền")}
        onInvalid={()=>setAttempted(true)} title={vnd?help:undefined} error={vnd&&!validVnd?help:''}
        aria-invalid={invalid || undefined} aria-describedby={invalid?errorId:undefined} data-initial-focus required />
      <span aria-hidden="true" className="tm-expense-currency">{vnd ? '₫' : currency}</span>
      {vnd && <input type="hidden" name="amount" value={validVnd ? amount : ''} />}
    </span>
    {invalid && <small role="alert" id={errorId}>{help}</small>}
  </label>;
}

function BudgetFields({initial, pending}: { initial: Overview['budget']; pending: boolean }) {
  const t = useTranslate();
  const [currency, setCurrency] = useState(initial?.currency ?? 'VND');
  const [amount, setAmount] = useState(initial?.amount.toString() ?? '');
  const currencies = Intl.supportedValuesOf('currency');
  return <>
    {companionEnabled && currency==='VND' && <BudgetSuggestion pending={pending} applyBudget={setAmount}/>}
    <ExpenseAmount budget locked={pending} amount={amount} currency={currency} onChange={setAmount}/>
    <label>{t("Tiền tệ")}
      <select disabled={pending} name="currency" value={currency} onChange={event => {
        // An amount in the old currency is not an exchange rate.
        setCurrency(event.target.value);
        setAmount('');
      }}>
        {currencies.map(code => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>
    <small className="tm-muted">{t("Chỉ tính chi phí chung bằng {currency}. Không tự quy đổi.").replace('{currency}', currency)}</small>
  </>;
}

type ExpenseDefaults = { visibility: Expense['visibility']; category: Expense['category'] | '' };

const editGroups = ['amount','people','category','note'] as const;
type EditGroup = typeof editGroups[number];

function fieldValue(item: Expense, field: EditGroup) {
  if (field === 'amount') return JSON.stringify([item.originalAmount,item.currency]);
  if (field === 'people') return JSON.stringify([item.payerUid,[...item.splitWith].sort()]);
  return item[field];
}

function ExpenseConflict({tripId,base,draft,members,apply,uncertain,recheck}:{
  recheck: () => void;
  tripId:string; base:Expense; draft:Expense; uncertain:boolean; members?:Overview['members'];
  apply:(latest:Expense,merged:Expense,revision:number)=>void;
}) {
  const t = useTranslate();
  const latest = useResource<{expense:Expense;revision:number}>(
    endpoint('/v1/trips/'+tripId+'/expenses/'+base.id,{visibility:base.visibility}));
  useTripDenial(recheck, latest.error, latest.loading);
  const [choices,setChoices] = useState<Partial<Record<EditGroup,'draft'|'latest'>>>({});
  const status = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(()=>{ if(latest.data) status.current?.focus(); },[latest.data]);
  if (!latest.data) return <Message loading={latest.loading} error={latest.error} retry={latest.refresh}/>;
  const {expense:row,revision} = latest.data;
  const name = (id?:string) => members?.find(m=>m.uid===id)?.name ?? t('Thành viên');
  const labels = {amount:t('Số tiền'),people:t('Người trả và phần chia'),category:t('Hạng mục'),note:t('Ghi chú')};
  const describe = (item:Expense,field:EditGroup) => {
    if (field==='amount') return money(item.originalAmount,item.currency);
    if (field==='people') return name(item.payerUid)+' '+t('trả')+' · '+(item.splitWith.map(name).join(', ')||t('Cả nhóm'));
    return field==='note' ? item.note || '—' : t(item.category);
  };
  const changed = editGroups.filter(field=>fieldValue(draft,field)!==fieldValue(row,field));
  const disputed = (field:EditGroup) => uncertain ||
    (fieldValue(base,field)!==fieldValue(row,field) && fieldValue(base,field)!==fieldValue(draft,field));
  function pick(field:EditGroup) {
    if (disputed(field)) return choices[field]==='draft'?draft:row;
    return fieldValue(base,field)===fieldValue(draft,field)?row:draft;
  }
  return <section className="tm-expense-conflict tm-stack">
    <p role="status" tabIndex={-1} ref={status}>
      {changed.length ? t("Khoản chi đã thay đổi. Kiểm tra bản nháp trước khi lưu.") : t("Khoản chi đã khớp với bản vừa lưu.")}
    </p>
    {changed.map(field=><div key={field}>
      <strong>{labels[field]}</strong>
      {disputed(field)?<div role="group" aria-label={labels[field]}>
        {(['latest','draft'] as const).map(choice=><button key={choice} type="button"
          aria-pressed={choices[field]===choice} onClick={()=>setChoices({...choices,[field]:choice})}>
          <small>{choice==='latest'?t('Bản vừa lưu'):t('Bản của bạn')}</small>
          {describe(choice==='latest'?row:draft,field)}
        </button>)}
      </div>:<p><small>{pick(field)===row?t('Bản vừa lưu'):t('Bản của bạn')}</small> {describe(pick(field),field)}</p>}
    </div>)}
    <button type="button" className="tm-button tm-primary" disabled={changed.some(field=>disputed(field)&&!choices[field])}
      onClick={()=>apply(row,{...row,originalAmount:pick('amount').originalAmount,currency:pick('amount').currency,
        category:pick('category').category,note:pick('note').note,payerUid:pick('people').payerUid,splitWith:pick('people').splitWith},revision)}>
      {t("Cập nhật bản nháp")}
    </button>
  </section>;
}

// Created for a single Today sheet. Only user input survives a temporary
// unmount. The trip and its roster must be read again before resuming.
export function createExpenseDraft() {
  type Fields = {
    note:string; category:Expense['category']; visibility:Expense['visibility']; splitWith:string[]; customSplit:boolean;
    payerUid:string; currency:string; originalAmount:string; operationId:string; entry:ExpenseInputSource;
  };
  let value: Fields | undefined;
  return { read: () => value, save: (fields: Fields) => { value = fields; } };
}
type QuickDraft = ReturnType<typeof createExpenseDraft>;

// Only a live request in this session can be joined. A restored command
// has a new object identity and always requires manual reconciliation.
const savingExpenses = new WeakMap<object, Promise<boolean>>();

function ExpenseSheet({ data, close, afterSave, existing, overview, defaults, showTrip, draft, recheck, onConflict, recovery }: {
  recovery?: string;
  onConflict?: () => void;
  recheck: () => void;
  draft?: QuickDraft;
  showTrip?: boolean;
  defaults?: ExpenseDefaults;
  data: TripResult; close: () => void; afterSave: (kind: Expense['visibility']) => void; existing?: Expense; overview?: Overview;
}) {
  const t = useTranslate();
  const generation = useSession(state => state.generation);
  const uid = useSession(state => state.user?.uid ?? '');
  const pending=useWorkspace(state=>state.pendingExpenses);
  const [restored] = useState(() => draft?.read());
  const [operationId, setOperationId] = useState(() => recovery ?? restored?.operationId ?? operationKey());
  const key = expenseKey(uid, data.trip.id, existing?.id,operationId);
  const retry = pending[key]?.body;
  const qa=useIntent('expense',retry??draft);
  const keepIntent=qa.keep;
  const initial = retry ?? existing ?? restored;
  const [base,setBase] = useState(existing);
  // A restored command can predate the ledger loaded after a reload. Its
  // original field values are unknown, so require a choice for every difference.
  const [uncertain,setUncertain] = useState(!!retry && retry.expectedVersion !== (existing?.version ?? 1));
  const [typedNote,setNote] = useState(initial?.note ?? '');
  const [resolved,setResolved] = useState<Error>();
  const [typedCategory, setCategory] = useState<Expense['category']>(initial?.category ?? (defaults?.category || 'Ăn uống'));
  const [visibility, setVisibility] = useState<Expense['visibility']>(initial?.visibility ?? defaults?.visibility ?? 'shared');
  const [revision, setRevision] = useState(retry?.baseRevision ?? data.trip.revision);
  const [splitWith, setSplitWith] = useState(initial?.splitWith ?? []);
  const [customSplit,setCustomSplit]=useState(restored?.customSplit ?? !!initial?.splitWith.length);
  const [payer, setPayer] = useState(initial?.payerUid ?? '');
  const [currency, setCurrency] = useState(initial?.currency ?? 'VND');
  const [typedAmount, setAmount] = useState(String(initial?.originalAmount ?? ''));
  const [unitChanged,markUnitChange]=useState(false);
  const [problem,setProblem] = useState('');
  const [entry,setEntry]=useState<ExpenseInputSource>(()=>restored?.entry??{
    phrase:'',manualCategory:!!initial,manualAmount:false,
  });
  const {phrase,quantity}=entry;
  const settled=useRef(false);
  const tripId=data.trip.id;
  const canKeep=companionEnabled && !existing && !draft && !retry;
  const [offer,setOffer]=useState(()=>canKeep && !!readPrivateDraft(tripId,generation));
  function resumeDraft(keep:boolean){
    const prior=readPrivateDraft(tripId,generation);
    if(keep && prior){
      qa.restore(prior);
      setVisibility('private');
      setAmount(prior.amount);
      setNote(prior.note);
      setCategory(prior.category);
      setCurrency(prior.currency);
      setEntry(prior.entry??{phrase:'',manualCategory:true,manualAmount:false});
      setOptionsMounted(true);
    }else{
      intentCounter.lookup(prior)?.cancel();
      dropPrivateDraft(tripId);
    }
    setOffer(false);
  }
  const quick=companionEnabled && !existing && !retry && currency==='VND';
  const hasPhrase=quick && !!phrase.trim();
  // Suggestions are derived, never copied over a hand-entered value. An invalid
  // or erased phrase therefore cannot provide an amount to FormData or a draft.
  const preview=hasPhrase?expensePreview(phrase,visibility==='private'):undefined;
  const unclear=hasPhrase && !preview;
  const needsUnit=preview && preview.count>1 && !quantity;
  const unitTotal=preview?preview.count*preview.amount:0;
  const proposed=preview && !needsUnit?String(quantity==='unit'?unitTotal:preview.amount):'';
  const conflictAmount=!!proposed && !!typedAmount && !entry.manualAmount && typedAmount!==proposed;
  const amount=entry.manualAmount || !proposed || conflictAmount ? typedAmount : proposed;
  const category=entry.manualCategory || !preview ? typedCategory : preview.category;
  const note=typedNote || preview?.note || '';
  const phraseHelp=useId();
  function interpret(raw:string){
    setEntry({phrase:raw,manualCategory:entry.manualCategory,manualAmount:false});
    if(visibility==='shared' && expensePreview(raw,false))setVisibility('private');
  }
  function detachPhrase(){
    setEntry({phrase:'',manualCategory:entry.manualCategory,manualAmount:false});
  }
  const formId = useId();
  // A shared quick entry must identify the recipients even with options collapsed.
  useLayoutEffect(() => {
    if (!retry && !settled.current) draft?.save({note:typedNote,category:typedCategory,visibility,splitWith,customSplit,payerUid:payer,currency,originalAmount:typedAmount,entry,operationId});
    if(draft)keepIntent(draft);
  }, [draft,retry,typedNote,typedCategory,visibility,splitWith,customSplit,payer,currency,typedAmount,entry,operationId,keepIntent]);
  const [optionsMounted, setOptionsMounted] = useState(Boolean(initial));
  const checkPeople = !retry && visibility === 'shared';
  const summary = useResource<Overview>(optionsMounted || (checkPeople && !overview) ? `/v1/trips/${data.trip.id}/expenses/overview` : null);
  usePageVisibility(hidden => { if (hidden) summary.discard(); });
  const [rejectedRoster, setRejectedRoster] = useState(false);
  // Once the server rejects a payer or split, the ledger's earlier roster
  // cannot validate this draft, including while retrying a failed refresh.
  const roster = summary.data ?? (summary.error || rejectedRoster ? undefined : overview);
  const group = (roster?.members.length ?? 0) > 1;
  // Only simplify a verified, single-person ledger. Never obscure a restored
  // split, a missing payer or a draft that still needs a roster check.
  const solo = roster?.members.length === 1 && roster.members[0].uid === uid &&
    (!payer || payer === uid) && (!customSplit || (splitWith.length === 1 && splitWith[0] === uid));
  const splitCount = customSplit ? splitWith.length : roster?.members.length;
  const emptySelection=checkPeople && customSplit && splitWith.length===0;
  const selected = (id: string) => roster?.members.find(member => member.uid === id);
  const remainingMembers = splitWith.filter(id => selected(id));
  const noneRemain = splitWith.length > 0 && !remainingMembers.length;
  const missingPayer = !!payer && !!roster && !selected(payer);
  const missingShare = remainingMembers.length !== splitWith.length;
  const missingMember = checkPeople && !!roster && (missingPayer || missingShare);
  const unavailable = !retry && summary.error instanceof TripMateError && [401, 403, 404].includes(summary.error.status);
  useLayoutEffect(()=>{
    if(!canKeep || settled.current)return;
    if(unavailable){dropPrivateDraft(tripId);return}
    if(offer)return;
    if(visibility!=='private')dropPrivateDraft(tripId);
    else{
      const unsent={amount:typedAmount,note:typedNote,category:typedCategory,currency,entry};
      rememberPrivateDraft(tripId,generation,unsent);
      keepIntent(unsent);
    }
  },[canKeep,unavailable,offer,tripId,generation,visibility,typedAmount,typedNote,typedCategory,currency,entry,keepIntent]);
  const restrictedPayer = checkPeople && roster?.canManage === false && !!payer && payer !== uid;
  // Restored selections can outlive membership. Keep receipt retries intact.
  const waitingForRoster = checkPeople && !roster?.members.length;
  const blocked=!retry && !existing && Object.values(pending).some(row=>row.tripId===tripId &&
    !row.body.expenseId && row.body.visibility===visibility);
  const cannotSave = blocked || !retry && (unclear || !!needsUnit || conflictAmount || !exactAmount(amount,currency) || (hasPhrase && visibility!=='private')) || emptySelection || missingMember || restrictedPayer || waitingForRoster || unavailable;
  const repairLabel = missingPayer
    ? noneRemain ? t("Tôi trả và chịu toàn bộ khoản chi")
      : missingShare ? t("Tôi trả, chỉ chia cho người còn lại") : t("Đổi người trả thành tôi")
    : t(noneRemain ? "Chuyển phần chia về tôi" : "Bỏ người đã rời khỏi khoản chi");
  const [checking, setChecking] = useState(false);
  const [joining] = useState(() => retry && savingExpenses.get(retry));
  const submit = (form: FormData) => {
    const command = retry ?? {
      operationId, baseRevision: revision, expenseId: existing?.id, expectedVersion:base ? base.version ?? 1 : undefined, visibility, category,
      ...(visibility==='private' && import.meta.env.VITE_TRIPMATE_PRIVATE_ENTRY_VERSION!=='off' && {independentPrivate:true as const}),
      originalAmount: Number(form.get('amount')), currency, note,
      payerUid: visibility === 'shared' ? payer || undefined : undefined,
      // The old empty array expands to whoever is active at commit time.
      // Bind the default to the people displayed when the user pressed Save.
      splitWith: visibility === 'private' ? [] : customSplit ? splitWith : roster!.members.map(member => member.uid),
    };
    const body=form.has('separatePayment')?{...command,separatePayment:true as const}:
      form.has('distinctActivity')?{...command,distinctActivity:true as const}:command;
    const attempt=qa.begin()?.attempt();
    qa.keep(body);
    const clear = () => {
      const state = useWorkspace.getState();
      if (state.pendingExpenses[key]?.body.operationId !== body.operationId) return;
      const pending = { ...state.pendingExpenses };
      delete pending[key];
      state.update('pendingExpenses', pending);
    };
    const confirmed=async()=>{
      const receipt=await api<Receipt>('/v1/operations/'+body.operationId,{generation});
      if(receipt.operationId!==body.operationId || receipt.status!=='confirmed'){
        throw new TripMateError(503,'authority-unavailable');
      }
      settled.current=true;
      attempt?.confirmed();
      if (companionEnabled) rememberExpense({uid,generation,tripId,operationId:body.operationId,visibility:body.visibility},receipt);
      clear();
      return true;
    };
    async function send() {
      if (retry) {
        try {
          return await confirmed();
        } catch (error) {
          if (!(error instanceof TripMateError && error.status === 404)){
            attempt?.waiting();
            throw error;
          }
        }
      } else {
        const state = useWorkspace.getState();
        if(canKeep)dropPrivateDraft(tripId);
        state.update('pendingExpenses', { ...state.pendingExpenses, [key]: { body, tripId: data.trip.id, createdAt: Date.now() } });
      }
      try {
        const result = await api<{id:string;operationId:string}>('/v1/trips/' + data.trip.id + '/expenses', { method: 'POST', body, generation });
        if(!result?.id || result.operationId!==body.operationId)throw new TripMateError(503,'authority-unavailable');
        settled.current=true;
        attempt?.confirmed();
        if (companionEnabled && result) rememberExpense({uid,generation,tripId,operationId:body.operationId,visibility:body.visibility},result);
        clear();
        return true;
      } catch (error) {
        // An interrupted response may hide a committed write.
        if (error instanceof TripMateError && error.status >= 400 && error.status < 500 && error.status !== 408){
          attempt?.failed();
          clear();
          // A definitive rejection retires this key on all open tabs.
          // A corrected entry must get its own key, unlike an uncertain retry.
          setOperationId(operationKey());
        }else{
          attempt?.waiting();
          // Read the server receipt once. Never replay a financial write in the background.
          if(navigator.onLine)try{return await confirmed()}catch{/* keep the operation for an explicit retry */}
        }
        throw error;
      }
    }
    const request = send().finally(() => savingExpenses.delete(body));
    savingExpenses.set(body, request);
    return request;
  };
  const action = useMutation(async (input: FormData | Promise<boolean>) => {
    setChecking(Boolean(retry) && input !== joining);
    try {
      return await (input instanceof FormData ? submit(input) : input);
    } catch (error) {
      if (error instanceof TripMateError && error.status === 422 && error.code === 'invalid-expense-members') {
        setRejectedRoster(true);
        setOptionsMounted(true);
        if (optionsMounted) summary.refresh();
        setResolved(error);
      }
      throw error;
    }
  });
  const mounted = useRef(false);
  const finish = useEffectEvent(() => { afterSave(visibility); close(); });
  const observe = useEffectEvent(async (request: Promise<boolean>) => {
    if (await action.run(request) && mounted.current) finish();
  });
  useLayoutEffect(() => {
    mounted.current = true;
    if (joining) void observe(joining);
    return () => { mounted.current = false; };
  }, [joining]);
  useTripDenial(recheck, action.error);
  useTripDenial(recheck, summary.error, summary.loading);
  const conflict = action.error instanceof TripMateError && action.error.status===409 &&
    action.error.currentRevision && action.error!==resolved && base;
  // Reconcile the parent even if the user closes the comparison without
  // applying a draft. The editor owns its copy until an explicit choice.
  const reconcile=useEffectEvent(()=>onConflict?.());
  useLayoutEffect(()=>{if(conflict)reconcile();},[conflict]);
  const activityWarning=action.error instanceof TripMateError && action.error.code==='possible-activity-payment' && visibility==='shared';
  const duplicate=action.error!==resolved && (activityWarning ||
    action.error instanceof TripMateError && action.error.code==='possible-booking-payment' && visibility==='private');
  const warning=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(duplicate && warning.current){
      warning.current.focus({preventScroll:true});
      warning.current.scrollIntoView({block:'center',behavior:'instant'});
    }
  },[duplicate,action.error]);
  const locked = !!retry || action.pending;
  const resolvedElsewhere=useEffectEvent((trip:string)=>{
    if(trip===tripId && retry && !useWorkspace.getState().pendingExpenses[key])close();
  });
  useLayoutEffect(()=>{
    const resolve=(e:Event)=>resolvedElsewhere((e as CustomEvent<string>).detail);
    window.addEventListener('tripmate-expense-resolved',resolve);
    return ()=>window.removeEventListener('tripmate-expense-resolved',resolve);
  },[]);
  const scope=t(visibility==='private'?'Riêng':'Chung');
  const payerName = payer && payer !== uid ? selected(payer)?.name ?? t('Thành viên') : null;
  if(offer && canKeep && !unavailable)return <Modal title={t('Khoản chi chưa gửi')} sheet className="tm-dialog-expense" close={close}>
    <p>{t('Bạn đang ghi chi riêng cho chuyến')} <strong>{data.trip.title}</strong>.</p>
    <div className="tm-actions">
      <button type="button" className="tm-button tm-primary" onClick={()=>resumeDraft(true)}>{t('Tiếp tục nhập')}</button>
      <button type="button" className="tm-button" onClick={()=>resumeDraft(false)}>{t('Bỏ nháp')}</button>
    </div>
  </Modal>;
  return <Modal title={existing ? t("Sửa khoản chi") : t("Ghi nhanh chi phí")} busy={action.pending} sheet className="tm-dialog-expense" close={() => {
    if(action.pending)return;
    if(canKeep)dropPrivateDraft(tripId);
    close();
  }}
    footer={!conflict && <button form={formId} className="tm-button tm-primary" disabled={action.pending || cannotSave}>
      {emptySelection ? t("Chọn người để chia") : action.pending ? t(checking ? "Đang kiểm tra…" : "Đang lưu…") : retry ? t("Kiểm tra & thử lại") :
        <span>{t("Lưu khoản chi")}{exactAmount(amount,currency)?' '+money(Number(amount),currency):''} · {scope}</span>}
      {!solo && !emptySelection && checkPeople && !action.pending && !cannotSave && !!splitCount && (group || customSplit) && <span className="tm-save-count"> · {t('Chia {n} người',splitCount).replace('{n}',String(splitCount))}</span>}
    </button>}>
    {conflict ? <ExpenseConflict recheck={recheck} tripId={data.trip.id} base={conflict} uncertain={uncertain} members={roster?.members}
      draft={{...conflict,category,originalAmount:Number(amount),currency,note,payerUid:payer||uid,splitWith}}
      apply={(latest,merged,nextRevision)=>{
        setBase(latest); setUncertain(false); setNote(merged.note); setAmount(String(merged.originalAmount)); setCurrency(merged.currency);
        setPayer(merged.payerUid ?? ''); setSplitWith(merged.splitWith); setCustomSplit(!!merged.splitWith.length); setCategory(merged.category);
        setRevision(nextRevision); setOperationId(operationKey()); setResolved(action.error); summary.refresh();
      }}/> : <form id={formId} className="tm-form tm-expense-sheet" onBlurCapture={qa.blur} onChange={event=>{
        qa.change(event);
        setProblem('');
        if(duplicate && !['separatePayment','distinctActivity'].includes(event.target.getAttribute('name')??''))setResolved(action.error);
      }} onSubmit={async event => {
      event.preventDefault();
      if (cannotSave || action.pending || settled.current) return;
      const fields=new FormData(event.currentTarget);
      if(!retry && (Number(fields.get('amount'))!==Number(amount) || !exactAmount(amount,currency)))return;
      if (!retry) {
        const message = amountProblem(t,Number(amount),currency);
        if (message) {
          setProblem(message);
          const field = event.currentTarget.querySelector<HTMLInputElement>(
            currencyCode.safeParse(currency).success ? '[name=amount]:not([type=hidden])' : '[name=currency]');
          const details = field?.closest('details');
          if (details) details.open = true;
          field?.focus();
          return;
        }
      }
      const result = await action.run(fields);
      if (result && mounted.current) { afterSave(visibility); close(); }
    }}>
      {showTrip && <small className="tm-muted">{data.trip.title}</small>}
      {blocked && <p className="tm-money-alert" role="status">{t('Sổ này có khoản chờ. Kiểm tra khoản đó hoặc đổi sổ.')}</p>}
      {retry && (!action.pending || checking) && <div className="tm-money-alert" role="status">
        <strong>{t('Chờ xác nhận')} · {t(retry.category)} · {scope}</strong>
        <span>{t('Kiểm tra biên nhận trước. Chỉ gửi lại nếu chưa ghi, dùng cùng mã.')}</span>
      </div>}
      {quick && <div className="tm-quick-private">
        <input aria-label={t('Ghi nhanh chi riêng')} placeholder={t(visibility==='private'?'55k cà phê':'55k cà phê riêng mình')}
          aria-invalid={unclear||undefined} aria-describedby={hasPhrase?phraseHelp:undefined}
          value={phrase} maxLength={240} disabled={locked} autoComplete="off" onChange={e=>interpret(e.target.value)}/>
        {hasPhrase && <small id={phraseHelp} role="status">{unclear
          ? t(visibility==='private'?'Thử “55k cà phê” hoặc xóa câu để nhập tay.':'Thêm số tiền, nội dung và “riêng mình” hoặc xóa câu này để nhập tay.')
          : <>{t('Chỉ mình tôi')} · {note}{entry.manualAmount && <> · {t('Dùng số nhập tay')}</>}</>}</small>}
        {preview && preview.count>1 && <div className="tm-price-choice" role="group" aria-label={t('Cách tính số tiền')}>
          <button type="button" aria-pressed={quantity==='total'} onClick={()=>setEntry({...entry,quantity:'total'})}>
            {t('Tổng cộng')} · {money(preview.amount,'VND')}
          </button>
          <button type="button" aria-pressed={quantity==='unit'} disabled={unitTotal>1_000_000_000}
            onClick={()=>setEntry({...entry,quantity:'unit'})}>
            {preview.count} × {money(preview.amount,'VND')} · {unitTotal>1_000_000_000?t('Vượt giới hạn'):money(unitTotal,'VND')}
          </button>
        </div>}
        {conflictAmount && <div className="tm-price-choice" role="group" aria-label={t('Chọn số tiền sẽ lưu')}>
          <button type="button" onClick={()=>setEntry({...entry,manualAmount:true})}>{t('Dùng số nhập tay')}</button>
          <button type="button" onClick={()=>setAmount('')}>{t('Dùng số trong câu')} · {money(Number(proposed),'VND')}</button>
        </div>}
      </div>}
      <ExpenseAmount locked={locked} amount={amount} currency={currency} onChange={value=>{
        if(unclear)detachPhrase();
        else if(hasPhrase)setEntry({...entry,manualAmount:true});
        setAmount(value);
      }} />
      {emptySelection && <small role="alert">{t('Chọn ít nhất một người hoặc chuyển về Cả nhóm.')}</small>}
      {group && checkPeople && !emptySelection && !missingMember && !restrictedPayer && roster && <small className="tm-muted">
        {t('Người trả')} · {selected(payer || uid)?.name ?? t('Tôi')} · {currency}<br/>
        {t('Chia cho')} · {roster.members.filter(member=>!splitWith.length || splitWith.includes(member.uid)).map(member=>member.name).join(', ')}
      </small>}
      {checkPeople && group && <small className="tm-muted">{t('Người chỉ xem lịch trình không tham gia chia chi phí.')}</small>}
      {checkPeople && rejectedRoster && !waitingForRoster && !missingMember && !restrictedPayer &&
        <small role="alert">{t('Nhóm đã thay đổi. Kiểm tra lại phần chia trước khi lưu.')}</small>}
      {problem && <small role="alert">{problem}</small>}
      <fieldset disabled={locked}><legend>{t("Hạng mục")}</legend><div className="tm-expense-categories">
        {expenseCategories.map((item, index) => {
          const Icon = categoryIcons[index];
          return <button type="button" className="tm-chip" aria-pressed={category === item}
            onClick={() => {if(duplicate && category!==item)setResolved(action.error);setCategory(item);setEntry({...entry,manualCategory:true})}} key={item}><Icon size={18} />{t(item)}</button>;
        })}
      </div></fieldset>
      <details onToggle={event => { if (event.currentTarget.open) setOptionsMounted(true); }}>
        <summary>{t("Tùy chọn khoản chi")} <small className="tm-muted">{visibility === 'private' ? currency :
          emptySelection ? t('Chưa chọn ai') : waitingForRoster || missingMember || restrictedPayer ? t("Kiểm tra người trả và phần chia") :
          solo ? t('Tôi trả') + ' · ' + currency :
          `${payerName ? payerName + ' ' + t('trả') : t('Tôi trả')} · ${splitCount ? t('Chia {n} người', splitCount).replace('{n}',String(splitCount)) : t('Đang kiểm tra…')}`}</small></summary>
        {optionsMounted && <div className="tm-form">
          <label>{t("Tiền tệ gốc")}<input disabled={locked} name="currency" value={currency} onChange={event => {
            const next=event.target.value.toUpperCase();
            if(next===currency)return;
            if(amount)markUnitChange(true);
            if(preview){setCategory(category);setNote(note);}
            detachPhrase();
            setAmount('');
            setCurrency(next);
          }} minLength={3} maxLength={3}
            pattern="[A-Z]{3}" autoCapitalize="characters" required /></label>
          {unitChanged && !amount && currencyCode.safeParse(currency).success &&
            <small role="status">{t('Đã đổi loại tiền. Nhập lại số tiền theo')} <bdi>{currency}</bdi>.</small>}
          <label>{t("Ghi chú")}<input disabled={locked} name="note" maxLength={200} value={note} onChange={event=>{setNote(event.target.value)}} /></label>
          {!solo && (group || customSplit) && roster && visibility === 'shared' && <>
            {roster?.canManage && <label>{t("Người trả")}<select disabled={locked} name="payer" value={payer || uid} onChange={event => setPayer(event.target.value)}>
              <option value={uid}>{t("Tôi")}</option>
              {payer && !selected(payer) && <option disabled value={payer}>{t("Thành viên")}</option>}
              {roster.members.filter(member => member.uid !== uid).map(member => <option value={member.uid} key={member.uid}>{member.name}</option>)}
            </select></label>}
            <fieldset disabled={locked} className="tm-split-options"><legend>{t('Chia cho')}</legend>
              <div className="tm-split-switch">
                <button type="button" aria-pressed={!customSplit} onClick={()=>{setCustomSplit(false);setSplitWith([])}}>{t('Cả nhóm')}</button>
                <button type="button" aria-pressed={customSplit} onClick={()=>setCustomSplit(true)}>{t('Chọn người')}</button>
              </div>
              {customSplit && roster.members.map(member => <label className="tm-check" key={member.uid}>
                <input type="checkbox" checked={splitWith.includes(member.uid)} onChange={event =>
                  setSplitWith(event.target.checked ? [...splitWith, member.uid] : splitWith.filter(uid => uid !== member.uid))} />
                {member.name}
              </label>)}
            </fieldset>
          </>}
        </div>}
      </details>
      <label className="tm-check tm-expense-private"><input type="checkbox" checked={visibility === 'private'} disabled={locked || Boolean(existing) || (!!preview && visibility==='private')}
            onChange={event => {detachPhrase();setVisibility(event.target.checked ? 'private' : 'shared')}} /> {t("Chỉ mình tôi")}</label>
      {waitingForRoster && summary.loading && <small role="status">{t("Đang tải…")}</small>}
      {restrictedPayer && !missingMember && <div role="alert">
        <p>{t("Bạn chỉ có thể ghi khoản chi do mình trả.")}</p>
        <button type="button" className="tm-inline-action" onClick={() => setPayer(uid)}>{t("Đổi người trả thành tôi")}</button>
      </div>}
      {missingMember && <div role="alert">
        <p>{t("Có người đã rời nhóm. Hãy kiểm tra lại người trả và phần chia.")}</p>
        <button type="button" className="tm-inline-action" onClick={() => {
          if (missingPayer) setPayer(uid);
          setCustomSplit(true);setSplitWith(noneRemain ? [uid] : remainingMembers);
        }}>{repairLabel}</button>
      </div>}
      <Message error={summary.error} retry={summary.refresh} />
      {duplicate && <div role="alert" className="tm-payment-review" ref={warning} tabIndex={-1}>
        <p>{activityWarning?t('Sổ chung có khoản cùng số tiền và loại tiền. Kiểm tra khoản gắn với hoạt động trước khi ghi thêm.'):t('Bạn đã ghi một đặt chỗ cùng số tiền và loại tiền. Kiểm tra sổ riêng trước khi ghi thêm.')}</p>
        <label className="tm-check"><input name={activityWarning?'distinctActivity':'separatePayment'} type="checkbox" required disabled={action.pending}/>
          {t('Đây là khoản khác, tôi muốn ghi thêm.')}</label>
      </div>}
      {!duplicate && action.error!==resolved && (!retry || checking || !(action.error instanceof TripMateError) || action.error.status !== 503) && <Message error={action.error} />}
      {action.error!==resolved && action.error instanceof TripMateError && action.error.status === 409 && action.error.currentRevision && (
        <button type="button" className="tm-button" onClick={() => {
          if (action.error instanceof TripMateError && action.error.currentRevision) {
            setRevision(action.error.currentRevision); setOperationId(operationKey()); setResolved(action.error);
          }
        }}>{t("Dùng phiên bản mới")}</button>
      )}
    </form>}
  </Modal>;
}

// Opening a quick entry should not rebuild the ledger or the Today timeline.
// Keep the form outside the photo surface and the toolbar's layout context.
export function QuickExpense({ data, afterSave, children, className, overview, defaults, onOpenChange, draft, triggerTarget, recheck }: {
  recheck: () => void;
  triggerTarget?: HTMLElement | null;
  draft?: QuickDraft;
  onOpenChange?: (open:boolean)=>void;
  defaults?: ExpenseDefaults;
  data: TripResult; afterSave: (kind: Expense['visibility']) => void; children: ReactNode; className: string; overview?: Overview;
}) {
  const generation = useSession(state => state.generation);
  const t = useTranslate();
  const expenses = useWorkspace(state=>state.pendingExpenses);
  const pending = Object.values(expenses).filter(row=>row.tripId===data.trip.id && !row.body.expenseId);
  const occupied=(scope:Expense['visibility'])=>pending.some(row=>row.body.visibility===scope);
  const scope=defaults?.visibility??'shared';
  const alternate=scope==='shared'?'private':'shared';
  const [recovery,setRecovery]=useState<string>();
  const [target,setTarget]=useState<Expense['visibility']>();
  const [open, setOpen] = useState(false);
  function show(scope:Expense['visibility'],op?:string){
    setTarget(scope);setRecovery(op);setOpen(true);onOpenChange?.(true);
  }
  // Keep the form mounted while Activity reconnects the toolbar ref.
  const trigger = occupied(scope) && occupied(alternate)?null:<button className={className} type="button" aria-haspopup="dialog" onClick={()=>show(occupied(scope)?alternate:scope)}>
      {occupied(scope)?<><Wallet size={18} aria-hidden/><span>{t(alternate==='private'?'Ghi chi riêng':'Ghi chi chung')}</span></>:children}
    </button>;
  return <>
    {pending.map(({body})=><div className="tm-unconfirmed" key={body.operationId}>
      <Clock3 size={18} aria-hidden/>
      <div role="status"><strong>{t('Chờ xác nhận')} · {money(body.originalAmount,body.currency)}</strong>
        <span>{t(body.category)} · {t(body.visibility==='shared'?'Chung':'Riêng')}</span>
      </div>
      <button type="button" className="tm-inline-action" data-expense-check aria-haspopup="dialog"
        aria-label={t('Kiểm tra khoản chi')} onClick={()=>show(body.visibility,body.operationId)}>
        {t('Kiểm tra')}<ArrowRight size={16} aria-hidden/></button>
    </div>)}
    {triggerTarget ? createPortal(trigger, triggerTarget) : trigger}
    {(open || draft) && createPortal(<ExpenseSheet recheck={recheck} draft={draft} recovery={recovery}
      key={generation + ':' + data.trip.id} defaults={{visibility:target??scope,category:defaults?.category??''}}
      overview={overview} data={data} showTrip={!!onOpenChange} close={() => { setOpen(false); onOpenChange?.(false); }} afterSave={afterSave} />, document.body)}
  </>;
}

function RemoveExpense({data,item,payer,close,refresh}:{
  data:TripResult; item:Expense; payer?:string; close:()=>void; refresh:()=>void;
}) {
  const t = useTranslate();
  // Freeze what was shown. A background trip refresh must not promote a
  // stale confirmation or change the receipt payload after a lost reply.
  const [command] = useState(()=>({
    operationId:operationKey(),baseRevision:data.trip.revision,
    visibility:item.visibility,expectedVersion:item.version ?? 1,
    ...(item.visibility==='private' && import.meta.env.VITE_TRIPMATE_PRIVATE_ENTRY_VERSION!=='off' && {independentPrivate:true as const}),
  }));
  const remove = useMutation(async ()=> api('/v1/trips/'+data.trip.id+'/expenses/'+item.id,{
    method:'DELETE',body:command,
  }));
  const { recheck } = useTrip();
  useTripDenial(recheck, remove.error);
  function review(){close();refresh();}
  const stale = !command.independentPrivate && !remove.error && !remove.pending && data.trip.revision !== command.baseRevision;
  if (stale || (remove.error instanceof TripMateError && [403,404,409].includes(remove.error.status))) {
    const changed = stale || (remove.error instanceof TripMateError && remove.error.status===409);
    return <Modal title={changed?t("Chuyến đi vừa được cập nhật"):t("Khoản chi không còn khả dụng")}
      alert close={review} className="tm-confirm-removal"
      footer={<button type="button" data-cancel className="tm-button tm-primary" onClick={review}>
        {changed?t("Xem lại khoản chi"):t("Quay lại danh sách")}
      </button>}>
      <p role="alert">{changed?t("Chưa xóa. Hãy kiểm tra số tiền và người trả trước khi xác nhận lại."):
        t("Không thể xác nhận thao tác xóa. Hãy kiểm tra lại danh sách.")}</p>
    </Modal>;
  }
  // Losing the response does not mean the deletion was rolled back. Closing
  // must re-read both the visible rows and balances without another DELETE.
  const uncertain = !!remove.error && (!(remove.error instanceof TripMateError) || remove.error.status >= 500);
  return <ConfirmRemoval title={uncertain ? t("Chưa xác nhận xóa") : t("Xóa khoản chi")} pending={remove.pending}
    error={uncertain ? undefined : remove.error} label={uncertain ? "Thử xóa lại" : "Xóa"}
    keep={uncertain ? "Kiểm tra lại" : "Hủy"} progress="Đang xử lý…" cancel={uncertain ? review : close}
    confirm={async()=>{if(await remove.run(undefined)) review();}}>
    <span style={{overflowWrap:'anywhere'}}>{!uncertain && t("Xóa khoản") + ' '}{item.note || t(item.category)} · <strong>{money(item.originalAmount,item.currency)}</strong>{!uncertain && '?'}</span>
    <br/><small>{item.visibility==='private'?t('Chỉ mình tôi'):t("Chi phí chung")}{payer && ' · '+payer+' '+t('trả')}</small>
    {uncertain && <span role="alert" style={{display:'block',marginTop:'.85rem'}}>{t("Chưa rõ khoản chi đã bị xóa chưa. Kiểm tra lại danh sách và tổng tiền mà không gửi lại lệnh xóa.")}</span>}
  </ConfirmRemoval>;
}

// The route key distinguishes Back from a fresh visit. Keep only filters,
// row identifiers and geometry, never amounts, notes, grants or cursors.
type LedgerPosition = ExpenseDefaults & { depth:number; id:string; nextId?:string; offset:number; atEnd:boolean };
const ledgerPositions = new Map<string, LedgerPosition>();
useSession.subscribe((next, prior) => {
  if (next.generation !== prior.generation) ledgerPositions.clear();
});

export function ExpensesPage() {
  const { data } = useTrip();
  const generation = useSession(state => state.generation);
  const location = useLocation();
  const visit = JSON.stringify([generation, data.trip.id, data.role, location.key]);
  return <Ledger key={visit} visit={visit} />;
}

function TransferCard({ transfer, names, uid, children, target }: {
  target?:string;
  transfer: Overview['split'][number]; names: Map<string, string>; uid?: string; children?: ReactNode;
}) {
  const t = useTranslate();
  const from = names.get(transfer.from) ?? t("Thành viên");
  const to = names.get(transfer.to) ?? t("Thành viên");
  const receiving = uid === transfer.to;
  const sending = uid === transfer.from;
  const Icon = receiving ? ArrowDownLeft : sending ? ArrowUpRight : ArrowRight;
  return <div className="tm-balance" id={target} tabIndex={target?-1:undefined} data-flow={receiving ? 'in' : sending ? 'out' : 'group'}>
    <div className="tm-transfer-total">
      <span className="tm-transfer-icon" aria-hidden="true"><Icon size={22}/></span>
      <div>
        <small>{receiving ? t("Bạn sẽ nhận") : sending ? t("Bạn cần chuyển") : t("Khoản chuyển trong nhóm")}</small>
        <strong className="tm-amount">{money(transfer.minorAmount, transfer.currency, true)}</strong>
      </div>
    </div>
    <p className="tm-transfer-route"><bdi>{from}</bdi> → <bdi>{to}</bdi></p>
    {children}
  </div>;
}

function revealExpenseCategory(strip: HTMLElement, item: HTMLElement) {
  const bounds = strip.getBoundingClientRect();
  const chip = item.getBoundingClientRect();
  if (chip.left < bounds.left) strip.scrollLeft += chip.left - bounds.left;
  else if (chip.right > bounds.right) strip.scrollLeft += chip.right - bounds.right;
}

type BookPage=Page<Expense> & {ledger?:LedgerSnapshot;unchanged?:true};
function sameBook(first:BookPage,next:BookPage){
  return first.ledger?.visibility===next.ledger?.visibility && first.ledger?.plan.version===next.ledger?.plan.version;
}

function Ledger({visit}: {visit:string}) {
  const t = useTranslate();
  const { data, refresh, expenseTools, recheck } = useTrip();
  const overview = useResource<Overview>(data.role === 'VIEWER' ? null : `/v1/trips/${data.trip.id}/expenses/overview`, undefined, true);
  const finance = overview.data?.finance;
  const [position, setPosition] = useState(() => ledgerPositions.get(visit));
  const [visibility, setVisibility] = useState<Expense['visibility']>(position?.visibility ?? 'shared');
  const [onlyMine, setOnlyMine] = useState(false);
  const [expenseKind, setExpenseKind] = useState<Expense['category'] | ''>(position?.category ?? '');
  const filters = useRef<HTMLDivElement>(null);
  const language = useLanguage(state => state.language);
  useLayoutEffect(() => {
    const strip = filters.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!strip || !selected) return;
    // The empty-state action and quick entry can change the selection
    // outside this strip. Reveal it without scrolling the ledger vertically.
    // Tab navigation can be on a different category from the applied one.
    const reveal = () => revealExpenseCategory(strip, strip.querySelector<HTMLElement>('button:focus-visible') ?? selected);
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    observer.observe(selected);
    return () => observer.disconnect();
  }, [expenseKind, language]);
  const [allocation,setAllocation]=useState<Expense|'new'>();
  const [sheet, setSheet] = useState<Expense | null>(null);
  const [firstTools, setFirstTools] = useState<HTMLDivElement | null>(null);
  const budgetPanel = useRef<HTMLElement>(null);
  const balancePanel = useRef<HTMLElement>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetProblem,setBudgetProblem] = useState('');
  const [remove, setRemove] = useState<Expense | null>(null);
  const [transferToConfirm, setTransferToConfirm] = useState<Overview['split'][number] | null>(null);
  const pendingKeys = useRef(new Map<string, string>());
  const uid = useSession(state => state.user?.uid);
  const bookPath=endpoint(`/v1/trips/${data.trip.id}/expenses`, {visibility,snapshot:'1'});
  const entries = usePaged<Expense>(data.role === 'VIEWER' ? null : bookPath,
    false, position?.depth, undefined, position,undefined,undefined,sameBook);
  const book=(entries.data as BookPage|undefined)?.ledger;
  const refreshLedger=()=>{
    entries.refresh();
    if(visibility==='shared' || !book)overview.refresh();
  };
  async function verifyLedger(signal?:AbortSignal){
    try {
      return await readLedger(signal);
    } catch (error) {
      // A report check can be the first request to learn of a revoked
      // grant. Hide the underlying amounts as well as denying export.
      if(isTripDenial(error) && !signal?.aborted && generation===useSession.getState().generation){
        entries.discard();
        overview.discard();
        recheck();
      }
      throw error;
    }
  }
  async function readLedger(signal?:AbortSignal){
    if(!book){
      // Support a rolling upgrade against an older API.
      const result=await api<Overview>(`/v1/trips/${data.trip.id}/expenses/overview`,{generation,signal});
      const plan=result.finance?.categories?.[visibility];
      if(!plan)throw new TripMateError(409,'conflict');
      return plan;
    }
    const live=await api<BookPage>(bookPath+'&known='+encodeURIComponent(book.plan.version),{generation,signal});
    if(!live.ledger || live.ledger.visibility!==visibility || document.hidden || signal?.aborted)
      throw new TripMateError(409,'conflict');
    if(!live.unchanged){
      entries.adopt(live);
      if(visibility==='shared')overview.refresh();
    }
    return live.ledger.plan;
  }
  useFinanceSignal(finance ? data.trip.id : undefined, finance?.version, ()=>{
    overview.refresh();
    if (visibility==='shared') entries.refresh();
  });
  useTripDenial(recheck, overview.error, overview.loading);
  useTripDenial(recheck, entries.error ?? entries.more.error, entries.loading);
  const list = useRef<HTMLElement>(null);
  const restored = useRef<LedgerPosition | undefined>(undefined);
  const generation = useSession(state => state.generation);
  function capture() {
    if (!list.current || !entries.data || generation !== useSession.getState().generation) return;
    const rows = Array.from(list.current.querySelectorAll<HTMLElement>('[data-expense-id]'));
    const index = window.scrollY <= 0 ? -1 : rows.findIndex(row => row.getBoundingClientRect().bottom > 56);
    const row = index >= 0 ? rows[index] : undefined;
    const bookmark = {visibility,category:expenseKind,depth:entries.depth,atEnd:!entries.cursor,
      id:row?.dataset.expenseId ?? '',nextId:row && rows[index+1]?.dataset.expenseId,offset:row?.getBoundingClientRect().top ?? 0};
    ledgerPositions.delete(visit);
    ledgerPositions.set(visit,bookmark);
    if (ledgerPositions.size > 16) ledgerPositions.delete(ledgerPositions.keys().next().value!);
    return bookmark;
  }
  const rememberOnLeave = useEffectEvent(capture);
  useLayoutEffect(() => () => { rememberOnLeave(); }, []);
  usePageVisibility(hidden => {
    if (!hidden) return;
    const bookmark = capture();
    if (bookmark) setPosition(bookmark);
    // Activity can reconnect the same role after a fresh trip read. A
    // successful trip check does not confirm the old balance or rows.
    setTransferToConfirm(null);
    setAllocation(undefined);
    overview.discard();
    entries.discard();
  });
  useLayoutEffect(() => {
    if (!entries.data || !list.current) return;
    if (position && position !== restored.current) {
      const rows = Array.from(list.current.querySelectorAll<HTMLElement>('[data-expense-id]'));
      const row = rows.find(node => node.dataset.expenseId === position.id)
        ?? rows.find(node => node.dataset.expenseId === position.nextId);
      if (row) window.scrollBy({top:row.getBoundingClientRect().top-position.offset,behavior:'instant'});
      restored.current = position;
    }
  }, [entries.data, position]);
  const reload = () => { refresh(); entries.refresh(); overview.refresh(); };
  const syncLedger=useEffectEvent((id:string)=>{
    if(id===data.trip.id && !document.hidden)reload();
  });
  useLayoutEffect(()=>{
    const sync=(e:Event)=>syncLedger((e as CustomEvent<string>).detail);
    window.addEventListener('tripmate-expense-resolved',sync);
    return ()=>window.removeEventListener('tripmate-expense-resolved',sync);
  },[]);
  function reviewRemoval() {
    setPosition(capture());
    reload();
  }
  // Receipts are scoped to a user and operation ID. A lost response must
  // preserve that ID for the exact retry, including across other actions.
  async function record(action: 'finance/limits' | 'finance/fund' | 'settlements' | 'budget' | 'finance/permissions' | 'finance/reconcile', input: object) {
    const path = `/v1/trips/${data.trip.id}/${action}`;
    const key = JSON.stringify([generation, path, input]);
    const keys = pendingKeys.current;
    const operationId = keys.get(key) ?? operationKey();
    keys.set(key, operationId);
    try {
      const result = await api(path, {
        method: action === 'finance/limits' || action === 'budget' || action === 'finance/permissions' ? 'PUT' : 'POST', body: { ...input, operationId }, generation,
      });
      keys.delete(key);
      return result;
    } catch (error) {
      // HTTP denial can arrive before the grant listener connects.
      if (error instanceof TripMateError && [401, 403, 404].includes(error.status)
        && generation === useSession.getState().generation) {
        setTransferToConfirm(null);
        setBudgetOpen(false);
        reload();
      }
      throw error;
    }
  }
  const settle = useMutation((transfer: Overview['split'][number]) =>
    record('settlements', transfer), transferToConfirm ?? undefined);
  const plan = useMutation((form: FormData) => record('budget', {
    baseRevision: data.trip.revision, amount: Number(form.get('amount')), currency: form.get('currency'),
  }));
  if (data.role === 'VIEWER') return <Empty>{t("Chi phí không khả dụng trong chế độ Chỉ xem.")}</Empty>;
  const memberNames = new Map(overview.data?.members.map(member => [member.uid, member.name]));
  const former = overview.data?.former ?? [];
  for (const person of former) memberNames.set(person.uid, t(person.viewer?'Chỉ xem':'Không tham gia chia chi phí') + ' · ' + person.code);
  const group = (overview.data?.members.length ?? 0) > 1 || former.length > 0 || !!finance?.pending.length || !!finance?.hasHistory || !!finance?.fund?.incoming;
  const open = data.trip.state === 'OPEN';
  const budget = overview.data?.budget;
  const transfers = overview.data?.split ?? [];
  const personal = transfers.filter(row => uid === row.from || uid === row.to);
  const net=new Map<string,number>();
  for(const row of personal)net.set(row.currency,(net.get(row.currency)??0)+(row.to===uid?1:-1)*row.minorAmount);
  const canFilter = transfers.length > 1 && personal.length < transfers.length;
  const shownTransfers = canFilter && onlyMine ? personal : transfers;
  const shared = visibility === 'shared';
  // The legacy actual field combines personal and shared money. Never display it as group spending.
  const totals = (shared && book ? book.actual : overview.data?.sharedActual);
  const visible = entries.items.filter(item => item.visibility === visibility &&
    (shared || item.ownerUid === uid) && (!expenseKind || item.category === expenseKind));
  const subtotal = new Map<string, number>();
  for (const item of visible) {
    if(item.deposit==='held' || item.deposit==='returned')continue;
    const factor = 10 ** (new Intl.NumberFormat('vi', { style: 'currency', currency: item.currency }).resolvedOptions().maximumFractionDigits ?? 2);
    subtotal.set(item.currency, (subtotal.get(item.currency) ?? 0) + (item.refundOf?-1:1)*Math.round(item.originalAmount * factor));
  }
  // The summary never combines the two scopes. Category filters only have
  // the loaded rows, as do older responses missing the per-scope totals.
  const categoryPlan=book?.plan??finance?.categories?.[visibility];
  const selectedTotals = expenseKind
    ? categoryPlan?.totals && Object.fromEntries(categoryPlan.totals.filter(row=>row.category===expenseKind).map(row=>[row.currency,row.amount]))
    : shared ? totals : book?.actual??overview.data?.privateActual;
  const fullTotal = selectedTotals &&
    Array.from(subtotal.keys()).every(code => selectedTotals[code] !== undefined) && selectedTotals;
  const amounts = fullTotal ? Object.entries(fullTotal) : Array.from(subtotal);
  const emptyLedger = !!entries.data && !entries.items.length && !entries.cursor && !entries.error && !expenseKind;
  const single = personal.length === 1 && !finance?.pending.length ? personal[0] : undefined;
  const spent = budget ? totals?.[budget.currency] ?? 0 : 0;
  const limit = budget ? Math.round(budget.amount * 10 ** currencyDigits(budget.currency)) : 0;
  const percent = limit > 0 ? spent / limit * 100 : null;
  const usage = percent === null ? t("Ngân sách bằng 0")
    : percent > 100 && percent < 101 ? '>100%' : percent > 99 && percent < 100 ? '<100%'
    : percent > 0 && percent < 1 ? '<1%' : Math.round(percent) + '%';
  const remaining = budget && (spent > limit ? t("Vượt") : t("Còn")) + ' ' + money(Math.abs(limit-spent), budget.currency, true);
  const multiCurrency = budget && totals && Object.keys(totals).some(code => code !== budget.currency && totals[code]);
  const staleTransfer = settle.error instanceof TripMateError && settle.error.code === 'balance-changed';
  function closeTransfer() {
    setTransferToConfirm(null);
    if (staleTransfer) reload();
  }
  const add = <QuickExpense recheck={recheck} triggerTarget={firstTools ?? expenseTools} className="tm-button tm-primary" data={data} defaults={{ visibility, category: expenseKind }} overview={overview.data} afterSave={kind => { setPosition(undefined); setVisibility(kind); setExpenseKind(''); reload(); }}>
    <Wallet size={18} aria-hidden="true"/><span>{t("Ghi nhanh chi phí")}</span>
  </QuickExpense>;
  return <div className="tm-stack">
    <h2 className="sr-only">{t("Chi phí")}</h2>
    {companionEnabled && uid && <LedgerHelpTarget scope={{uid,generation,tripId:data.trip.id}}
      visibility={visibility} list={list} loaded={!!entries.data} failed={!!entries.error || !!overview.error}
      select={next => { setPosition(undefined); setExpenseKind(''); setVisibility(next); }}/>}
    {open && add}
    <Message error={overview.error ?? entries.error} retry={reload} />
    <div className="tm-ledger-scope tm-segments" role="group" aria-label={t("Phạm vi chi phí")}>
      <button type="button" aria-pressed={shared} onClick={() => { if (!shared) { setPosition(undefined); setVisibility('shared'); } }}>{t("Chi phí chung")}</button>
      <button type="button" aria-pressed={!shared} onClick={() => { if (shared) { setPosition(undefined); setVisibility('private'); } }}>{t("Chỉ mình tôi")}</button>
    </div>
    <div className="tm-expense-layout">
      <section ref={list} className="tm-stack tm-expense-list">
        <div className="tm-category-bar">
        <div ref={filters} className="tm-expense-filters" role="group" aria-label={t("Danh mục chi phí")}
          onFocus={event => {
            if (event.target.matches('button:focus-visible')) revealExpenseCategory(event.currentTarget, event.target);
          }}>
          <button type="button" className="tm-chip" aria-pressed={!expenseKind} onClick={() => setExpenseKind('')}>{t("Tất cả")}</button>
          {expenseCategories.map(kind => <button type="button" className="tm-chip" key={kind}
            aria-pressed={expenseKind === kind} onClick={() => setExpenseKind(kind)}>{t(kind)}</button>)}
        </div>
        <label className="tm-category-chooser">
          <ListFilter size={19} aria-hidden/>
          <span>{t('Danh mục chi phí')}</span>
          <strong>{t(expenseKind||'Tất cả')}</strong>
          <ChevronDown size={16} aria-hidden/>
          <select aria-label={t('Danh mục chi phí')} value={expenseKind}
            onChange={e=>setExpenseKind(expenseCategories.find(kind=>kind===e.target.value)??'')}>
            <option value="">{t('Tất cả')}</option>
            {expenseCategories.map(kind=><option key={kind} value={kind}>{t(kind)}</option>)}
          </select>
        </label>
        </div>
        <Message error={entries.more.error} loading={entries.loading} retry={refreshLedger}/>
        {entries.data && <section className="tm-ledger tm-spend-card" data-receipt={companionEnabled||undefined} data-shared={shared} data-empty={emptyLedger} aria-live="polite">
          <h3>{shared ? <Users size={18}/> : <LockKeyhole size={18}/>}{shared ? t("Đã chi chung") : t("Đã chi riêng")}{expenseKind && ' · ' + t(expenseKind)}</h3>
          <strong>{amounts.map(([code, amount]) => money(amount, code, true)).join(' · ') || (!entries.items.length && !entries.cursor && !entries.error?t('Chưa có khoản chi'):'—')}</strong>
          {entries.cursor && <small className="tm-muted"><span>{t("Đã tải một phần")}</span> · {t(fullTotal ? "Tổng gồm cả các khoản chưa tải" : "Tạm tính các khoản đã tải")}</small>}
          {shared && budget && totals && !expenseKind && <button type="button" className="tm-budget-link" aria-controls="trip-budget" onClick={() => {
            budgetPanel.current?.focus({ preventScroll: true });
            budgetPanel.current?.scrollIntoView({ block: 'center' });
          }}>
            {!multiCurrency && fullTotal && !emptyLedger && <span className="tm-budget-shortcut">
              {t("Ngân sách chuyến đi")}<ArrowRight size={16} aria-hidden="true"/>
            </span>}
            {percent!==null && <span className="tm-spend-gauge" aria-hidden="true"><i style={{width:Math.min(100, percent)+'%'}}/></span>}
            <span>{remaining}</span>
            <span>{usage}{limit > 0 && ' '+t("ngân sách")}{multiCurrency && ' · '+budget.currency}</span>
          </button>}
          {!shared && <small className="tm-muted">{t("Không tính vào ngân sách và cân đối nhóm.")}</small>}
          {emptyLedger && open && shared && <div className="tm-first-expense" ref={setFirstTools}>
            <p>{group ? t("Ghi số tiền, chọn người trả và những ai cùng chia.") : t("Ghi lại chi phí để theo dõi ngân sách chuyến đi.")}</p>
          </div>}
        </section>}
        {shared && uid && finance && !!finance.pending.length &&
          <details className="tm-pending-notices">
            <summary aria-live="polite">{t('Đối soát cần theo dõi')} · {finance.pending.length}</summary>
            {finance.pending.map((row,index)=>{
              const target='pending-transfer-'+index;
              const label=row.status==='disputed'?'Đang tranh chấp':!row.confirmable?'Cần kiểm tra lại':
                row.to===uid?'Chờ bạn xác nhận':'Đang chờ người nhận';
              return <button key={row.version} type="button" aria-controls={target} onClick={()=>{
                const node=balancePanel.current?.querySelector<HTMLElement>('#'+target);
                node?.focus({preventScroll:true});node?.scrollIntoView({block:'center'});
              }}>
                <span>{t(label)} · <bdi>{memberNames.get(row.from===uid?row.to:row.from)??t('Thành viên cũ')}</bdi>
                  {row.fund && ' · '+t(row.fund==='contribute'?'Đóng quỹ':'Trả tiền dư')}</span>
                <strong>{money(row.minorAmount,row.currency,true)}</strong>
              </button>;
            })}
          </details>}
        {shared && categoryPlan && (budget || entries.items.some(item=>item.visibility==='shared') || entries.cursor) && <DataSuggestions tripId={data.trip.id} query="Vì sao vượt ngân sách, có thể tiết kiệm ở đâu?"/>}
        {shared && finance?.deposits && Object.keys(finance.deposits).length>0 &&
          <div className="tm-deposits"><strong>{t('Cọc chờ xử lý')} · {Object.entries(finance.deposits).map(([code,n])=>money(n,code,true)).join(' · ')}</strong>
            <small>{t('Mở khoản đặt cọc để ghi nhận phần được trả lại hoặc chuyển thành chi phí.')}</small></div>}
        {(categoryPlan || (shared && open && finance && overview.data?.canManage)) && <div className="tm-ledger-tools" role="group" aria-label={t('Công cụ chi phí')}>
        {shared && open && finance && overview.data?.canManage && <button className="tm-text-button tm-split-link" type="button" onClick={()=>setAllocation('new')}
          aria-label={t(overview.data.members.length > 1 ? 'Chia nâng cao hoặc nhiều người trả' : 'Đặt cọc và tùy chọn nâng cao')}
          title={t(overview.data.members.length > 1 ? 'Chia nâng cao hoặc nhiều người trả' : 'Đặt cọc và tùy chọn nâng cao')}>
          <Split size={17} aria-hidden="true"/><span>{overview.data.members.length > 1 ? language==='en'?'Custom split':'Chia nâng cao' : t('Đặt cọc')}</span>
        </button>}
        {categoryPlan && uid && entries.data && !entries.error && !!entries.items.length && <ExpenseReport
          key={data.trip.id+':'+visibility+':'+uid+':'+expenseKind} category={expenseKind} tripId={data.trip.id} zone={data.trip.timezone} names={memberNames} uid={uid}
          scope={visibility} rows={visible} partial={!!entries.cursor} plan={categoryPlan} verify={verifyLedger}
          busy={overview.refreshing || entries.more.pending || entries.refreshing} loadFailed={!!entries.more.error} load={()=>void entries.more.run(undefined)} refresh={reload}/>}
        {categoryPlan && <CategoryLimits key={visibility} plan={categoryPlan} visibility={visibility} canEdit={open && (!shared || !!overview.data?.canManage)}
          record={record} refresh={refreshLedger} syncing={overview.refreshing || entries.loading}/>}
        </div>}
        {shared && group && overview.data && <button className="tm-balance-jump" data-single={!!single} type="button" aria-controls="trip-transfers"
          onClick={()=>{
            balancePanel.current?.focus({preventScroll:true});
            balancePanel.current?.scrollIntoView({block:'center'});
          }}>
          <span aria-hidden="true">{single ? single.to===uid ? <ArrowDownLeft/> : <ArrowUpRight/> : <Users/>}</span>
          <span><strong>{single ? t(single.to===uid ? 'Bạn sẽ nhận' : 'Bạn cần chuyển') : t('Cân đối nhóm')}</strong>
            {!single && [...net].map(([currency,value])=><span key={currency} className="tm-net-line" data-positive={value>0}>
              {t(value>0?'Bạn sẽ nhận':'Bạn cần chuyển')} <b>{money(Math.abs(value),currency,true)}</b>
            </span>)}
            <small>{finance?.pending.length ? t('Đang đối soát')+' · '+finance.pending.length : single ? t('Cân đối nhóm') : transfers.length ? t('Khoản liên quan đến tôi')+' · '+personal.length : t("Không còn khoản cần chuyển.")}</small></span>
          {single && <b>{money(single.minorAmount,single.currency,true)}</b>}
          <ArrowRight aria-hidden="true" size={18}/>
        </button>}
        {visible.map(item => {
          const Icon = categoryIcons[expenseCategories.indexOf(item.category)] ?? Ellipsis;
          const amount=Math.round(item.originalAmount*10**currencyDigits(item.currency));
          const portions=item.allocation ? allocateExpense(amount,item.allocation)?.shares : equalExpenseShares(amount,item.splitWith);
          const extras=shared && !item.allocation && item.splitWith.length>1 && amount%item.splitWith.length
            ? portions?.filter(row=>row.minorAmount>Math.floor(amount/item.splitWith.length)) : undefined;
          const portion=item.deposit!=='held' && item.deposit!=='returned' && shared && uid && (item.allocation || item.splitWith.length>1) ? portions?.find(share=>share.uid===uid):undefined;
          return <div className="tm-activity tm-expense-row" data-expense-id={item.id} key={item.id}>
          <div className="tm-expense-entry"><span className="tm-notice-icon"><Icon size={18} /></span>
            <div><strong>{item.allocation?<button type="button" className="tm-text-button tm-allocation-detail" onClick={()=>setAllocation(item)}>
              {item.deposit ? (item.deposit==='held'?t('Đặt cọc'):item.deposit==='returned'?t('Nhận lại cọc'):t('Chi từ cọc'))+' · ':
                item.refundOf && t('Khoản hoàn')+' · '}{item.note} ›</button>:item.note || t(item.category)}</strong><p className="tm-muted">
              {t(item.category)}{item.payerUid && ' · ' + (memberNames.get(item.payerUid) ?? t('Thành viên'))}
              {(item.deposit==='held'||item.deposit==='returned') && ' · '+t('Không tính vào tổng chi')}
              {item.funded && ' · '+t('Quỹ chung')}{item.allocation && ' · '+item.allocation.paid.length+' '+t('người ứng')}
              {item.splitWith.length > 1 && ' · ' + t('Chia {n} người').replace('{n}',String(item.splitWith.length))}</p>
              {!!extras?.length && <details className="tm-rounding"><summary>{t('Phần lẻ')} · {money(extras.length,item.currency,true)}</summary>
                {extras.map(row=>memberNames.get(row.uid)??t('Thành viên')).join(', ')} · {t('Mỗi người thêm')} {money(1,item.currency,true)}
              </details>}
              {portion && <small className="tm-expense-share">{t('Phần của bạn')} · {money((item.refundOf?-1:1)*portion.minorAmount,item.currency,true)}</small>}
            </div>
          </div>
          <strong className="tm-amount">{money((item.refundOf?-1:1)*item.originalAmount, item.currency)}</strong>
          {open && !item.allocation && ((item.ownerUid === uid && (!finance || !item.payerUid || item.payerUid === uid)) || overview.data?.canManage) && <ActionMenu className="tm-expense-row-menu"
            label={`${t('Thao tác khoản chi')} ${item.note || t(item.category)}`} trigger={<Ellipsis size={18} />}>
            <button type="button" onClick={() => setSheet(item)}>{t("Sửa")}</button>
            <button type="button" className="tm-danger-action" onClick={() => setRemove(item)}>{t("Xóa")}</button>
          </ActionMenu>}
        </div>; })}
        {entries.data && !visible.length && (expenseKind || entries.cursor) &&
          <div className="tm-stack">
            <p className="tm-muted">{entries.cursor ? t("Chưa thấy khoản phù hợp trong phần đã tải.") : t("Chưa có khoản chi trong mục này.")}</p>
            {expenseKind && <button type="button" className="tm-text-button" onClick={() => setExpenseKind('')}>{t("Xem mọi danh mục")}</button>}
          </div>}
        <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
      </section>
      {shared && !entries.loading && <Message loading={overview.loading} />}
      {shared && overview.data && (budget || group || (open && overview.data.canManage)) && <aside className="tm-stack tm-expense-summary">
        {(budget || (open && overview.data.canManage)) && <section className="tm-ledger" data-over={spent > limit} tabIndex={-1} id="trip-budget" ref={budgetPanel} aria-label={t("Ngân sách chuyến đi")}>
          <div className="tm-section-line"><h3><Wallet size={18} aria-hidden="true"/>{t("Ngân sách chuyến đi")}</h3>
            {open && overview.data.canManage && <button type="button" className="tm-text-button" onClick={() => setBudgetOpen(true)}>{budget ? t("Sửa ngân sách") : t("Đặt ngân sách")}</button>}
          </div>
          {budget && totals && <>
            <p className="tm-budget-state"><strong>{remaining}</strong><span>{usage}</span></p>
            <small className="tm-muted">{t("Đã chi")} {money(spent, budget.currency, true)} / {money(limit, budget.currency, true)} {t("· Mọi danh mục")}</small>
            {multiCurrency && <small className="tm-muted">{t("Chỉ tính các khoản bằng")} {budget.currency}.</small>}
          </>}
          {budget && !totals && <p>{t("Chưa có tổng chi chung để đối chiếu.")}</p>}
        </section>}
        {group && finance?.fund && uid && <FundPanel finance={finance} uid={uid} members={overview.data.members} open={open}
          record={record} refresh={()=>{overview.refresh();entries.refresh();}} syncing={overview.refreshing}/>}
        {group && <section ref={balancePanel} id="trip-transfers" tabIndex={-1} aria-label={t("Cân đối nhóm")} className="tm-stack tm-group-balance">
          <div className="tm-section-line">
            <h3>{t("Cân đối nhóm")}</h3>
            {canFilter && <button type="button" className="tm-text-button" aria-pressed={onlyMine}
              onClick={() => setOnlyMine(!onlyMine)}>{t("Liên quan đến tôi")} · {personal.length}</button>}
          </div>
          {former.length > 0 && <p className="tm-muted">{t('Số dư cũ được giữ khi đổi quyền hoặc rời chuyến. Mã đối chiếu chỉ dùng trong chuyến này.')}</p>}
          {finance && uid ? <FinancePanel finance={finance} transfers={shownTransfers} uid={uid} names={memberNames}
            tripId={data.trip.id} open={open} record={record} refresh={overview.refresh} syncing={overview.refreshing}/> :
          shownTransfers.map(transfer => <TransferCard transfer={transfer} uid={uid} names={memberNames}
            key={JSON.stringify([transfer.currency,transfer.from,transfer.to])}>
            {import.meta.env.MODE==='device-review' && (data.role !== 'COMPANION' || transfer.from === uid || transfer.to === uid) &&
              <button className="tm-button" type="button" disabled={settle.pending || overview.loading}
                onClick={() => setTransferToConfirm({ ...transfer })}>
                <CheckCircle2 size={17} aria-hidden="true"/>{t("Đánh dấu đã tất toán")}
              </button>}
          </TransferCard>)}
          {!shownTransfers.length && !finance?.pending.length && <p className="tm-balance-empty">
            <CheckCircle2 size={18}/>{transfers.length ? t("Bạn không có khoản cần chuyển hoặc nhận.") : t("Không còn khoản cần chuyển.")}
          </p>}
          <details className="tm-balance-help">
            <summary>{t('Cách tính số dư')}</summary>
            {finance && <p>{t('Khoản chia nâng cao dùng phần đã xác nhận khi ghi. Khoản hoàn trừ vào số đã ứng và phần phải chịu.')}</p>}
            <p>{finance?t('Khoản ghi nhanh chia đều. Nếu còn dư, mỗi người theo thứ tự mã tài khoản chịu thêm một đơn vị nhỏ nhất đến khi hết dư.'):t('TripMate chia đều từng khoản cho những người được chọn khi ghi chi phí. Nếu có phần dư, mỗi người theo thứ tự mã tài khoản nhận thêm một đơn vị tiền nhỏ nhất vào phần phải chịu cho đến khi hết dư.')}</p>
            <p>{t('Với từng loại tiền, lấy số đã ứng trừ phần phải chịu, cộng số đã chuyển và trừ số đã nhận ghi trong sổ. Khoản riêng không tham gia phép tính.')}</p>
            <p>{t('TripMate ghép các số dư cần trả và cần nhận từ lớn đến nhỏ. Cách này có thể chưa cho ít lượt chuyển nhất.')}</p>
          </details>
          <p className="tm-muted tm-settlement-privacy"><LockKeyhole size={15}/>{t("Số dư nhóm và các khoản chuyển không xuất hiện trong cẩm nang.")}</p>
        </section>}
      </aside>}
    </div>
    {shared && allocation && overview.data && <SplitExpense trip={data} overview={overview.data} item={allocation==='new'?undefined:allocation}
      close={()=>setAllocation(undefined)} saved={()=>{setAllocation(undefined);entries.refresh();overview.refresh();}}/>}
    {sheet && <ExpenseSheet recheck={recheck} overview={overview.data} data={data} close={() => setSheet(null)} afterSave={reload} onConflict={refreshLedger} existing={sheet} />}
    {remove && <RemoveExpense data={data} item={remove} payer={remove.payerUid && memberNames.get(remove.payerUid)} close={()=>setRemove(null)} refresh={reviewRemoval}/>}
    {import.meta.env.MODE==='device-review' && shared && transferToConfirm && overview.data && !finance && <Modal title={t("Xác nhận tất toán")} className="tm-confirm-balance" busy={settle.pending}
      close={closeTransfer}>
      <div className="tm-stack">
        {staleTransfer ? <>
          <p role="alert">{t("Số dư nhóm đã thay đổi. Khoản này chưa được ghi thêm.")}</p>
          <button className="tm-button tm-primary" type="button" onClick={closeTransfer}>{t("Cập nhật số dư")}</button>
        </> : <>
          <TransferCard transfer={transferToConfirm} uid={uid} names={memberNames}/>
          <p className="tm-muted">{t("Chỉ xác nhận khi đã chuyển tiền. TripMate chỉ ghi nhận vào sổ nhóm.")}</p>
          <Message error={settle.error} retry={() => { setTransferToConfirm(null); overview.refresh(); }} />
          <button className="tm-button tm-primary" type="button" disabled={settle.pending} onClick={async () => {
            if (await settle.run(transferToConfirm)) { setTransferToConfirm(null); overview.refresh(); }
          }}>{t("Xác nhận đã chuyển")}</button>
          <button className="tm-button" type="button" disabled={settle.pending} onClick={closeTransfer}>{t("Hủy")}</button>
        </>}
      </div>
    </Modal>}
    {budgetOpen && overview.data?.canManage && <Modal className="tm-budget-editor" busy={plan.pending} title={t("Ngân sách dự kiến")} close={() => { setBudgetOpen(false); setBudgetProblem(''); }}>
      <form className="tm-form" onChange={()=>setBudgetProblem('')} onSubmit={async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const problem = amountProblem(t,Number(form.get('amount')),String(form.get('currency')),true);
        setBudgetProblem(problem);
        if (problem) return;
        if (await plan.run(form)) { setBudgetOpen(false); reload(); }
      }}>
        <BudgetFields initial={budget ?? null} pending={plan.pending}/>
        {budgetProblem && <small role="alert">{budgetProblem}</small>}
        <Message error={plan.error} />
        <button className="tm-button tm-primary" disabled={plan.pending}>{t("Lưu ngân sách")}</button>
      </form>
    </Modal>}
  </div>;
}

type Finance = NonNullable<Overview['finance']>;
type MoneyAction = {
  action: 'grant' | 'revoke'; person: NonNullable<Finance['permissions']>[number];
} | {
  action: 'propose' | 'confirm' | 'dispute' | 'cancel'; transfer: Overview['split'][number] & {fund?:string}; version: string; id?: string;
};

function FinancePanel({finance,transfers,uid,names,tripId,open,record,refresh,syncing}:{
  finance:Finance; transfers:Overview['split']; uid:string; names:Map<string,string>; tripId:string; open:boolean;
  record:(action:'finance/permissions'|'finance/reconcile',input:object)=>Promise<unknown>; refresh:()=>void; syncing:boolean;
}) {
  const t=useTranslate();
  const [intent,setIntent]=useState<MoneyAction>();
  const [showHistory,setShowHistory]=useState(false);
  const history=usePaged<z.infer<typeof reconciliationEvent>>(showHistory ? '/v1/trips/'+tripId+'/finance/history' : null);
  const language=useLanguage(state=>state.language);
  const act=useMutation((item:MoneyAction)=>{
    if('person' in item) return record('finance/permissions',{...item.person,manage:item.action==='grant'});
    const {action,id,version,transfer}=item;
    const {from,to,currency,minorAmount}=transfer;
    return record('finance/reconcile',action==='propose'
      ? {action,from,to,currency,minorAmount,version} : {action,id,version});
  },intent);
  const label={
    grant:t('Cấp quyền quản lý quỹ'), revoke:t('Thu hồi quyền quản lý quỹ'), propose:t('Đề nghị xác nhận'),
    confirm:t('Xác nhận đã nhận tiền'), dispute:t('Báo tranh chấp'), cancel:t('Hủy đề nghị'),
  };
  const hint={
    grant:t('Người này có thể đổi ngân sách, ghi thay người trả và sửa hoặc xóa khoản chung. Quyền sửa lịch giữ nguyên.'),
    revoke:t('Người này vẫn có thể ghi và quản lý khoản của mình. Quyền sửa lịch giữ nguyên.'),
    propose:t('Chỉ gửi khi bạn đã chuyển tiền. Số dư sẽ đổi khi người nhận xác nhận.'),
    confirm:t('Chỉ xác nhận khi bạn đã nhận đủ. Thao tác này cập nhật số dư của cả hai.'),
    dispute:t('Số dư giữ nguyên. Hãy trao đổi với người trả để họ hủy và gửi lại khi đã thống nhất.'),
    cancel:t('Số dư giữ nguyên. Bạn có thể gửi đề nghị mới sau khi kiểm tra lại.'),
  };
  const purpose=(kind?:string)=>kind?(kind==='contribute'?t('Đóng quỹ'):t('Trả tiền dư'))+' · ':'';
  const eventLabel={propose:t('Đã gửi đề nghị'),cancel:t('Đã hủy đề nghị'),confirm:t('Đã nhận tiền'),dispute:t('Đã báo tranh chấp')};
  const name=(id:string)=>names.get(id) ?? t('Thành viên cũ');
  const conflict=act.error instanceof TripMateError && act.error.status===409;
  const full=conflict && act.error instanceof TripMateError && act.error.code==='pending-limit';
  const close=()=>{setIntent(undefined);if(conflict)refresh();};
  return <>
    <PersonalBalance tripId={tripId} changed={refresh}/>
    {finance.pending.map((row,index)=>{
      const disputed=row.status==='disputed';
      const choose=(action:'confirm'|'cancel'|'dispute')=>setIntent({action,transfer:row,id:row.id,version:row.version});
      return <TransferCard target={'pending-transfer-'+index} key={row.id} transfer={row} uid={uid} names={names}>
        <div className="tm-money-state" role="status">
          <strong>{purpose(row.fund)}{disputed ? t('Đang tranh chấp') : !row.confirmable ? t('Cần kiểm tra lại') :
            row.to===uid ? t('Bạn đã nhận đủ chưa?') : t('Đang chờ người nhận')}</strong>
          <span>{!disputed && !row.confirmable ? t('Số dư hoặc thành viên đã đổi. Người trả cần hủy đề nghị này.') : t('Số dư chưa thay đổi.')}</span>
          <div>
            {row.from===uid ? <button type="button" className="tm-text-button" onClick={()=>choose('cancel')}>{label.cancel}</button>
              : !disputed && row.canDispute && <>
                {row.confirmable && <button type="button" className="tm-button tm-primary" onClick={()=>choose('confirm')}>{label.confirm}</button>}
                <button type="button" className="tm-text-button" onClick={()=>choose('dispute')}>{label.dispute}</button>
              </>}
          </div>
        </div>
      </TransferCard>;
    })}
    {transfers.filter(item=>!finance.pending.some(row=>!row.fund && row.from===item.from && row.to===item.to &&
      row.currency===item.currency && row.minorAmount===item.minorAmount)).map(item=>{
      const waiting=finance.pending.some(row=>!row.fund && row.from===item.from && row.to===item.to && row.currency===item.currency);
      return <TransferCard transfer={item} uid={uid} names={names} key={[item.from,item.to,item.currency].join(':')}>
        {item.proposalVersion && !waiting &&
          <button type="button" className="tm-button" onClick={()=>setIntent({action:'propose',version:item.proposalVersion!,transfer:item})}>
            {label.propose}
          </button>}
      </TransferCard>;
    })}
    {!!finance.permissions?.length && open && <details className="tm-finance-details">
      <summary>{t('Quyền quản lý quỹ')}</summary>
      <p>{t('Chỉ chủ chuyến được cấp hoặc thu hồi quyền này.')}</p>
      {finance.permissions.map(person=><div className="tm-money-person" key={person.uid}>
        <bdi>{name(person.uid)}</bdi>
        <button type="button" className="tm-text-button" onClick={()=>setIntent({person,action:person.manage?'revoke':'grant'})}>
          {person.manage ? t('Thu hồi quyền') : t('Cấp quyền')}
        </button>
      </div>)}
    </details>}
    <button type="button" className="tm-text-button tm-money-history" onClick={()=>setShowHistory(true)}>{t('Lịch sử đối soát của tôi')}</button>
    {showHistory && <Modal title={t('Lịch sử đối soát của tôi')} close={()=>setShowHistory(false)}>
      <Message error={history.error ?? history.more.error} loading={history.loading} retry={history.refresh}/>
      {!history.loading && !history.error && !history.items.length && <p>{t('Chưa có đề nghị nào.')}</p>}
      {history.items.map(row=><div className="tm-money-event" key={row.id}>
        <strong>{purpose(row.fund)}{eventLabel[row.action]} · {money(row.minorAmount,row.currency,true)}</strong>
        <span><bdi>{name(row.from)}</bdi> → <bdi>{name(row.to)}</bdi></span>
        <small>{name(row.actor)} · {new Date(row.createdAt).toLocaleString(language)}</small>
      </div>)}
      <More cursor={history.cursor} pending={history.more.pending} onMore={()=>void history.more.run(undefined)}/>
      <button className="tm-text-button" type="button" onClick={history.refresh}>{t('Làm mới')}</button>
    </Modal>}
    {intent && <Modal title={label[intent.action]} busy={act.pending} close={close}>
      <div className="tm-stack">
        {'person' in intent ? <strong>{name(intent.person.uid)}</strong> : <TransferCard transfer={intent.transfer} names={names} uid={uid}/>}
        <p>{'transfer' in intent && purpose(intent.transfer.fund)}
          {'transfer' in intent && intent.transfer.fund && intent.action==='confirm'?t('Chỉ xác nhận khi bạn đã nhận đủ. Thao tác này cập nhật quỹ.'):hint[intent.action]}</p>
        <p className="tm-muted">{t('TripMate chỉ ghi sổ, không chuyển tiền.')}</p>
        {conflict ? <p role="alert">{full ? t('Một bên còn 40 đề nghị chưa xử lý.') :
          t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p> : <>
          <Message error={act.error}/>
          <button type="button" className="tm-button tm-primary" disabled={act.pending || syncing} onClick={async()=>{
            if(await act.run(intent)){ setIntent(undefined); refresh(); }
          }}>{label[intent.action]}</button>
        </>}
        <button type="button" className="tm-button" disabled={act.pending} onClick={close}>{conflict ? t('Cập nhật') : t('Quay lại')}</button>
      </div>
    </Modal>}
  </>;
}

type FundAction='target'|'spend'|'contribute'|'return';
function FundPanel({finance,uid,members,open,record,refresh,syncing}:{
  finance:Finance;uid:string;members:Overview['members'];open:boolean;
  record:(action:'finance/fund'|'finance/reconcile',input:object)=>Promise<unknown>;
  refresh:()=>void;syncing:boolean;
}){
  const t=useTranslate();
  const fund=finance.fund!;
  const english=useLanguage(s=>s.language==='en');
  const baseCurrency=fund.currency??'VND';
  const [chosen,choose]=useState(baseCurrency);
  const [draft,setDraft]=useState<{action:FundAction}>();
  const action=draft?.action;
  const [amount,setAmount]=useState('');
  const [selection,setSelection]=useState<string[]>([]);
  const [person,setPerson]=useState('');
  const [version,setVersion]=useState('');
  const [notice,setNotice]=useState('');
  const labels={contribute:t('Đóng quỹ'),return:t('Trả tiền dư'),spend:t('Chi từ quỹ'),target:t('Mức đóng mỗi người')};
  const lines=fundLines(fund);
  const available=fundTotals(fund).left;
  const moneyOf=(n:number)=>money(n,baseCurrency,true);
  const name=(id:string)=>members.find(row=>row.uid===id)?.name??t('Thành viên cũ');
  const managers=fund.managers.filter(id=>id!==uid);
  const eligible=lines.filter(line=>line.left>0 && line.uid!==uid);
  const manager=fund.managers.includes(uid);
  const choices=action==='return'?eligible.map(row=>row.uid):managers;
  const currency=action==='target'?chosen:baseCurrency;
  const scale=10**currencyDigits(currency);
  const num=Math.round(Number(amount)*scale);
  const problem=amount && amountProblem(t,Number(amount),currency,action==='target');
  const invalid=!amount || !!problem || num<0 || num>1_000_000_000 || (currency==='VND' && !/^\d+$/.test(amount));
  const debit=action==='spend' && !invalid?debitFund(fund,num):null;
  const shares=debit?equalExpenseShares(num,selection):[];
  const transfer=action==='contribute'||action==='return';
  const limit=action==='return'?lines.find(row=>row.uid===person)?.left??0:available;
  const excess=(action==='spend'||action==='return') && num>limit;
  const duplicate=finance.pending.some(row=>row.fund===action && row.to===person && row.from===uid);
  const save=useMutation((form:FormData)=>{
    if(transfer)return record('finance/reconcile',{action:'propose',fund:action,from:uid,to:person,minorAmount:num,currency,version});
    return record('finance/fund',{action,version,amount:num,currency,...(action==='spend'&&{
      ...(form.has('distinctActivity') && {distinctActivity:true}),
      splitWith:selection,note:form.get('note'),category:form.get('category'),paid:debit?.paid,
    })});
  },draft);
  const [dismissed,dismiss]=useState<Error>();
  const similar=save.error!==dismissed && save.error instanceof TripMateError && save.error.code==='possible-activity-payment';
  const stale=version!==finance.version || (!similar && save.error!==dismissed && save.error instanceof TripMateError && save.error.status===409);
  const start=(next:FundAction)=>{
    setNotice('');setVersion(finance.version);choose(baseCurrency);
    setAmount(next==='target' && fund.target ? String(fund.target/10**currencyDigits(baseCurrency)):'');
    setPerson(next==='return'?eligible[0]?.uid:managers[0]);
    setSelection(members.map(row=>row.uid));setDraft({action:next});
  };
  const close=()=>{setDraft(undefined);if(stale)refresh();};
  return <details className="tm-finance-details tm-fund">
    <summary>{t('Quỹ chung')} · {available?moneyOf(available):t('Xem chi tiết')}</summary>
    <div className="tm-stack">
      <div className="tm-split-lines">
        <div>{t('Đã đóng')}<b>{moneyOf(fund.incoming)}</b></div>
        <div>{t('Đã chi')}<b>{moneyOf(fund.spent)}</b></div>
        <div>{t('Đã trả lại')}<b>{moneyOf(fund.returned)}</b></div>
        {fund.left>available && <div>{t('Giữ riêng cho thành viên cũ')}<b>{moneyOf(fund.left-available)}</b></div>}
        <div>{t('Có thể chi')}<b>{moneyOf(available)}</b></div>
      </div>
      <p>{t('Chỉ khoản chi từ quỹ mới tính vào tổng chi của nhóm.')}</p>
      {!!fund.target && <strong>{labels.target} · {moneyOf(fund.target)}</strong>}
      {members.map(row=>{
        const line=lines.find(item=>item.uid===row.uid);
        const paid=line?.incoming??0;
        return <div className="tm-fund-member" key={row.uid}>
          <bdi>{row.name}</bdi><b>{moneyOf(paid)}</b>
          <small>{fund.managers.includes(row.uid)&&t('Quản lý quỹ')+' · '}<span>{t('Còn trong quỹ')} {moneyOf(line?.left??0)}</span>
          {paid<fund.target && <> · <span>{t('Cần đóng thêm')} {moneyOf(fund.target-paid)}</span></>}</small>
        </div>;
      })}
      {open && <div className="tm-fund-actions">
        {!!managers.length && <button type="button" className="tm-button" onClick={()=>start('contribute')}>{labels.contribute}</button>}
        {manager && <>
          {!!available && <button type="button" className="tm-button" onClick={()=>start('spend')}>{labels.spend}</button>}
          {!!eligible.length && <button type="button" className="tm-text-button" onClick={()=>start('return')}>{labels.return}</button>}
          <button type="button" className="tm-text-button" onClick={()=>start('target')}>{labels.target}</button>
        </>}
      </div>}
      {open && !managers.length && <p>{t('Để tự đóng quỹ, bạn cần một quản lý quỹ khác xác nhận.')}</p>}
      {notice && <strong role="status">{notice}</strong>}
    </div>
    {action && <Modal title={labels[action]} close={close} busy={save.pending} className="tm-split-dialog tm-fund-dialog">
      <form className="tm-form" onChange={event=>{
        if(similar && event.target.getAttribute('name')!=='distinctActivity')dismiss(save.error);
      }} onSubmit={async event=>{
        event.preventDefault();
        if(invalid || stale || excess || syncing || duplicate || !open || save.pending ||
          (transfer&&!choices.includes(person)) || (action==='spend' && (!debit||!selection.length)))return;
        if(await save.run(new FormData(event.currentTarget))){
          setNotice(transfer?t('Đã gửi. Xem đề nghị ở Cân đối nhóm.'):t('Đã cập nhật quỹ.'));
          setDraft(undefined);refresh();
        }
      }}>
        {action==='target' && fund.currencyLocked===false && <>
          <label>{t('Tiền tệ')}
            <select name="currency" value={currency} disabled={save.pending} onChange={e=>{choose(e.target.value);setAmount('');}}>
              {Intl.supportedValuesOf('currency').map(code=><option key={code} value={code}>{code}</option>)}
            </select>
          </label>
          <small>{english?'Saving locks this currency for the entire fund. No conversion.':
            'Khi lưu, quỹ sẽ cố định loại tiền này. Không tự quy đổi.'}</small>
        </>}
        <ExpenseAmount currency={currency} locked={save.pending} amount={amount} onChange={setAmount} budget={action==='target'}/>
        {currency!=='VND' && problem && <small role="alert">{problem}</small>}
        {currency!=='VND' && num>1_000_000_000 && <small role="alert">{t('Tối đa')} · {money(1_000_000_000,currency,true)}</small>}
        {action==='target' && <small>{t('Đặt 0 để bỏ mức đóng. Mức này chỉ dùng để nhắc nhóm.')}</small>}
        {transfer && <>
          <label>{t('Người nhận')}<select name="to" required value={person} onChange={e=>setPerson(e.target.value)}>
            {choices.map(id=><option key={id} value={id}>{name(id)}</option>)}
          </select></label>
          {duplicate && <p role="alert">{t('Bạn còn một đề nghị cùng loại với người này.')}</p>}
          <p>{t('Chỉ gửi khi bạn đã chuyển tiền. Quỹ thay đổi khi người nhận xác nhận.')}</p>
          <small>{t('TripMate chỉ ghi sổ, không chuyển tiền.')}</small>
        </>}
        {action==='spend' && <>
          <label>{t('Khoản chi')}<input required pattern=".*\S.*" name="note" maxLength={200}/></label>
          <label>{t('Danh mục')}<select name="category">{expenseCategories.map(kind=><option key={kind} value={kind}>{t(kind)}</option>)}</select></label>
          <strong>{t('Chia đều cho')}</strong>
          {members.map(row=><label className="tm-fund-select" key={row.uid}>
            <input type="checkbox" checked={selection.includes(row.uid)} onChange={e=>setSelection(e.target.checked?[...selection,row.uid]:selection.filter(id=>id!==row.uid))}/>
            <bdi>{row.name}</bdi><b>{moneyOf(shares.find(line=>line.uid===row.uid)?.minorAmount??0)}</b>
          </label>)}
          {!selection.length && <p role="alert">{t('Chọn ít nhất một người.')}</p>}
          {debit && <div className="tm-split-lines">
            <strong>{t('Trừ theo tỷ lệ còn trong quỹ')}</strong>
            {debit.paid.map(line=><div key={line.uid}><bdi>{name(line.uid)}</bdi><b>{moneyOf(line.minorAmount)}</b></div>)}
          </div>}
        </>}
        {debit?<strong>{t('Quỹ còn sau khi chi')} · {moneyOf(available-num)}</strong>:(action==='spend'||action==='return') && <strong>{t('Tối đa')} · {moneyOf(limit)}</strong>}
        {excess && <p role="alert">{t('Vượt số tiền còn trong quỹ.')}</p>}
        {stale || !open?<p role="alert">{t('Dữ liệu đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.')}</p>:<>
          {similar?<div role="alert" key={JSON.stringify([amount,selection])}>
            <p>{t('Sổ chung có khoản cùng số tiền và loại tiền. Kiểm tra khoản gắn với hoạt động trước khi ghi thêm.')}</p>
            <label className="tm-check"><input name="distinctActivity" type="checkbox" required disabled={save.pending}/>{t('Đây là khoản khác, tôi muốn ghi thêm.')}</label>
          </div>:save.error!==dismissed && <Message error={save.error}/>}
          <button type="submit" className="tm-button tm-primary" disabled={invalid||syncing||save.pending||duplicate||excess||
            (transfer&&!choices.includes(person))||(action==='spend'&&(!debit||!selection.length))}>
            {transfer?t('Đề nghị xác nhận'):action==='target'?t('Lưu mức đóng'):t('Ghi vào sổ chung')}
          </button>
        </>}
        <button type="button" className="tm-text-button" disabled={save.pending} onClick={close}>{stale?t('Cập nhật'):t('Quay lại')}</button>
      </form>
    </Modal>}
  </details>;
}
