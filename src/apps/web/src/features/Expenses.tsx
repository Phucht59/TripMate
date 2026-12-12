import { createPortal } from 'react-dom';
import { useId, useLayoutEffect, useRef, useState, type ReactNode, type ChangeEvent } from 'react';
import { BedDouble, Bus, Coffee, Ellipsis, Plus, ShoppingBag, Ticket } from 'lucide-react';
import type { z } from 'zod';
import { expenseCategories, type expense, type expensesOverview } from '@tripmate/api-contract/journey';
import { More, ConfirmRemoval, Empty, Message, Modal } from '@/components/tripmate/Controls';
import { ActionMenu } from '@/components/tripmate/ActionMenu';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { TripResult } from './journey';
import { useDesktop } from '@/lib/useDesktop';
import { useTrip } from './Trips';

type Overview = z.infer<typeof expensesOverview>;
type Expense = z.infer<typeof expense>;

export function money(amount: number, currency: string, fromMinor = false) {
  const format = new Intl.NumberFormat('vi', { style: 'currency', currency });
  const factor = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2);
  return format.format(fromMinor ? amount / factor : amount);
}
const categoryIcons = [Bus, BedDouble, Coffee, Ticket, ShoppingBag, Ellipsis];
const vndDigits = new Intl.NumberFormat('vi-VN');

function ExpenseAmount({ amount, currency, onChange }: { amount: string; currency: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const vnd = currency === 'VND';
  useLayoutEffect(() => {
    const field = input.current;
    if (!vnd || !field || caret.current === null) return;
    let remaining = caret.current;
    let position = 0;
    while (position < field.value.length && remaining > 0) {
      if (field.value[position] !== '.') remaining--;
      position++;
    }
    field.setSelectionRange(position, position);
    caret.current = null;
  });
  function edit(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    if (!vnd) { onChange(field.value); return; }
    // A decimal comma must not silently turn 12,5 into 125 đồng.
    caret.current = field.value.slice(0, field.selectionStart ?? field.value.length).replace(/\D/g, '').length;
    const cleaned = field.value.replace(/[.\s]/g, '');
    const inputEvent = event.nativeEvent as InputEvent;
    const pasted = inputEvent.inputType === 'insertFromPaste' || /[.\s]/.test(inputEvent.data ?? '');
    const malformed = /[^0-9]/.test(cleaned) || (pasted && !/^(?:\d+|\d{1,3}(?:[.\s]\d{3})+)$/.test(field.value));
    onChange(malformed ? field.value : cleaned.replace(/^0+(?=\d)/, ''));
  }
  const validVnd = /^\d+$/.test(amount) && Number(amount) >= 1 && Number(amount) <= 1_000_000_000;
  const displayed = vnd && /^\d+$/.test(amount) && Number(amount) <= 1_000_000_000 ? vndDigits.format(Number(amount)) : amount;
  return <label className="tm-expense-amount-field">Số tiền
    <span className="tm-expense-amount-entry">
      {vnd ? <input ref={input} name="vnd-display" type="text" aria-label="Số tiền" inputMode="numeric" value={displayed}
        onChange={edit} pattern={validVnd ? '[0-9.]+' : '(?!)'} title="Nhập số nguyên từ 1 đến 1.000.000.000 đồng"
        aria-invalid={amount.length > 0 && !validVnd || undefined} data-initial-focus required /> :
        <input name="amount" type="number" aria-label="Số tiền" inputMode="decimal" min="0.01" max={1000000000}
          step="any" value={amount} onChange={edit} data-initial-focus required />}
      <span aria-hidden="true" className="tm-expense-currency">{vnd ? '₫' : currency}</span>
      {vnd && <input type="hidden" name="amount" value={validVnd ? amount : ''} />}
    </span>
  </label>;
}

function ExpenseSheet({ data, close, afterSave, existing, overview }: {
  data: TripResult; close: () => void; afterSave: (kind: Expense['visibility']) => void; existing?: Expense; overview?: Overview;
}) {
  const [category, setCategory] = useState<Expense['category']>(existing?.category ?? 'Ăn uống');
  const [visibility, setVisibility] = useState<Expense['visibility']>(existing?.visibility ?? 'shared');
  const [operationId, setOperationId] = useState(operationKey);
  const [revision, setRevision] = useState(data.trip.revision);
  const [splitWith, setSplitWith] = useState(existing?.splitWith ?? []);
  const [payer, setPayer] = useState(existing?.payerUid ?? '');
  const [currency, setCurrency] = useState(existing?.currency ?? 'VND');
  const [amount, setAmount] = useState(String(existing?.originalAmount ?? ''));
  const formId = useId();
  // Opening the amount field needs only the group label. Resolve the latest
  // payer/split choices on first expansion, and retain edits across toggles.
  const [optionsMounted, setOptionsMounted] = useState(Boolean(existing));
  const summary = useResource<Overview>(optionsMounted ? `/v1/trips/${data.trip.id}/expenses/overview` : null);
  const group = ((summary.data ?? overview)?.members.length ?? 0) > 1;
  const action = useMutation(async (form: FormData) => api(`/v1/trips/${data.trip.id}/expenses`, {
    method: 'POST', body: {
      operationId, baseRevision: revision, expenseId: existing?.id, visibility, category,
      originalAmount: Number(form.get('amount')), currency: form.get('currency') ?? 'VND', note: form.get('note') ?? '',
      payerUid: form.get('payer') || undefined, splitWith: visibility === 'shared' ? splitWith : [],
    },
  }));
  const payerName = summary.data?.canManage && payer ? summary.data.members.find(member => member.uid === payer)?.name ?? 'Thành viên' : 'Tôi';
  return <Modal title={existing ? 'Sửa khoản chi' : 'Ghi nhanh chi phí'} sheet className="tm-dialog-expense" close={() => { if (!action.pending) close(); }}
    footer={<button form={formId} className="tm-button tm-primary" disabled={action.pending}>
      {action.error instanceof TripMateError && action.error.status === 503 ? 'Kiểm tra & thử lại' : 'Lưu khoản chi'}
    </button>}>
    <form id={formId} className="tm-form tm-expense-sheet" onSubmit={async event => {
      event.preventDefault();
      const result = await action.run(new FormData(event.currentTarget));
      if (result) { afterSave(visibility); close(); }
    }}>
      <ExpenseAmount amount={amount} currency={currency} onChange={setAmount} />
      <fieldset><legend className="sr-only">Hạng mục</legend><div className="tm-expense-categories">
        {expenseCategories.map((item, index) => {
          const Icon = categoryIcons[index];
          return <button type="button" className="tm-chip" aria-pressed={category === item}
            onClick={() => setCategory(item)} key={item}><Icon size={18} />{item}</button>;
        })}
      </div></fieldset>
      <details onToggle={event => { if (event.currentTarget.open) setOptionsMounted(true); }}>
        <summary>Tùy chọn khoản chi <small className="tm-muted">{visibility === 'private' ? 'Chỉ mình tôi' :
          `${payerName} trả · ${group ? splitWith.length ? `Chia ${splitWith.length} người` : 'Cả nhóm' : 'Chi phí chung'}`}</small></summary>
        {optionsMounted && <div className="tm-form">
          <label>Tiền tệ gốc<input name="currency" value={currency} onChange={event => setCurrency(event.target.value)} minLength={3} maxLength={3}
            pattern="[A-Z]{3}" autoCapitalize="characters" required /></label>
          <label>Ghi chú<input name="note" maxLength={200} defaultValue={existing?.note ?? ''} /></label>
          {group && visibility === 'shared' && <>
            {summary.data?.canManage && <label>Người trả<select name="payer" value={payer} onChange={event => setPayer(event.target.value)}>
              <option value="">Tôi</option>{summary.data.members.map(member => <option value={member.uid} key={member.uid}>{member.name}</option>)}
            </select></label>}
            <fieldset><legend>Chia cho (mặc định cả nhóm)</legend>
              {summary.data?.members.map(member => <label className="tm-check" key={member.uid}>
                <input type="checkbox" checked={splitWith.includes(member.uid)} onChange={event =>
                  setSplitWith(event.target.checked ? [...splitWith, member.uid] : splitWith.filter(uid => uid !== member.uid))} />
                {member.name}
              </label>)}
            </fieldset>
          </>}
        </div>}
      </details>
      <label className="tm-check tm-expense-private"><input type="checkbox" checked={visibility === 'private'} disabled={Boolean(existing)}
            onChange={event => setVisibility(event.target.checked ? 'private' : 'shared')} /> Chỉ mình tôi</label>
      <Message error={action.error} />
      {action.error instanceof TripMateError && action.error.status === 409 && action.error.currentRevision && (
        <button type="button" className="tm-button" onClick={() => {
          if (action.error instanceof TripMateError && action.error.currentRevision) {
            setRevision(action.error.currentRevision); setOperationId(operationKey());
          }
        }}>Dùng phiên bản mới</button>
      )}
    </form>
  </Modal>;
}

// Opening a quick entry should not rebuild the ledger or the Today timeline.
// Keep the form outside the photo surface and the toolbar's layout context.
export function QuickExpense({ data, afterSave, children, className, overview }: {
  data: TripResult; afterSave: (kind: Expense['visibility']) => void; children: ReactNode; className: string; overview?: Overview;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button className={className} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{children}</button>
    {open && createPortal(<ExpenseSheet overview={overview} data={data} close={() => setOpen(false)} afterSave={afterSave} />, document.body)}
  </>;
}

export function ExpensesPage() {
  const desktop = useDesktop();
  const [expanded, setExpanded] = useState(false);
  const breakdownId = useId();
  const { data, refresh, expenseTools } = useTrip();
  const overview = useResource<Overview>(data.role === 'VIEWER' ? null : `/v1/trips/${data.trip.id}/expenses/overview`);
  const [visibility, setVisibility] = useState('shared');
  const [expenseKind, setExpenseKind] = useState<Expense['category'] | ''>('');
  const [sheet, setSheet] = useState<Expense | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [remove, setRemove] = useState<Expense | null>(null);
  const [operationId, setOperationId] = useState(operationKey);
  const uid = useSession(state => state.user?.uid);
  const entries = usePaged<Expense>(data.role === 'VIEWER' ? null : endpoint(`/v1/trips/${data.trip.id}/expenses`, { visibility }));
  const settle = useMutation(async (transfer: Overview['split'][number]) => api(`/v1/trips/${data.trip.id}/settlements`, {
    method: 'POST', body: { ...transfer, operationId },
  }));
  const plan = useMutation(async (form: FormData) => api(`/v1/trips/${data.trip.id}/budget`, { method: 'PUT', body: {
    operationId, baseRevision: data.trip.revision, amount: Number(form.get('amount')), currency: form.get('currency'),
  } }));
  const deleteExpense = useMutation(async (item: Expense) => api(`/v1/trips/${data.trip.id}/expenses/${item.id}`, {
    method: 'DELETE', body: { operationId, baseRevision: data.trip.revision, visibility: item.visibility },
  }));
  if (data.role === 'VIEWER') return <Empty>Chi phí không khả dụng trong chế độ Chỉ xem.</Empty>;
  const memberNames = new Map(overview.data?.members.map(member => [member.uid, member.name]));
  const group = (overview.data?.members.length ?? 0) > 1;
  const open = data.trip.state === 'OPEN';
  const budget = overview.data?.budget;
  const format = budget && new Intl.NumberFormat('vi', { style: 'currency', currency: budget.currency });
  const totals = overview.data?.sharedActual ?? overview.data?.actual ?? {};
  const own = Object.entries(overview.data?.privateActual ?? {});
  const spent = budget && format ? (totals[budget.currency] ?? 0) / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2) : 0;
  const percentage = budget?.amount ? Math.round(spent / budget.amount * 100) : 0;
  const reload = () => { refresh(); entries.refresh(); overview.refresh(); };
  const add = <QuickExpense className="tm-button tm-primary" data={data} overview={overview.data} afterSave={kind => { setVisibility(kind); setExpenseKind(''); reload(); }}>
    <Plus size={17} /><span>Ghi nhanh chi phí</span>
  </QuickExpense>;
  return <div className="tm-stack">
    <h2 className="sr-only">Chi phí</h2>
    {open && (expenseTools ? createPortal(add, expenseTools) : add)}
    <Message error={overview.error ?? entries.error ?? settle.error} loading={overview.loading} retry={reload} />
    {!desktop && budget && <button type="button" className="tm-budget-summary" aria-expanded={expanded}
      aria-controls={breakdownId} onClick={() => setExpanded(value => !value)}>
      <span>Dự kiến <strong>{money(budget.amount, budget.currency)}</strong></span>
      <span>Chi chung <strong>{money(spent, budget.currency)}</strong></span>
      {Object.entries(totals).filter(([code]) => code !== budget.currency).map(([code, value]) =>
        <span key={code}>Chi chung <strong>{money(value, code, true)}</strong></span>)}
      <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      {budget.amount > 0 && <progress value={Math.min(percentage, 100)} max={100} aria-label="Tỷ lệ đã chi" />}
    </button>}
    <div id={breakdownId} className="tm-expense-metrics" hidden={!desktop && Boolean(budget) && !expanded}>
      <section className="tm-card tm-stack">
        <h3>Ngân sách dự kiến</h3>
        <strong className="tm-amount">{overview.data?.budget ? money(overview.data.budget.amount, overview.data.budget.currency) : 'Chưa đặt ngân sách'}</strong>
        {open && overview.data?.canManage && <button className="tm-button" type="button" onClick={() => setBudgetOpen(true)}>Đặt ngân sách</button>}
      </section>
      <section className="tm-card tm-stack">
        <h3>Chi chung</h3>
        {Object.entries(totals).map(([currency, amount]) => <strong className="tm-amount" key={currency}>{money(amount, currency, true)}</strong>)}
        {overview.data && !Object.keys(totals).length && <p className="tm-muted">Chưa có khoản chi.</p>}
        {budget && budget.amount > 0 && <div className="tm-expense-progress">
          <progress aria-label="Tỷ lệ đã chi" value={Math.min(percentage, 100)} max={100} /><span>{percentage}%</span>
        </div>}
      </section>
      <section className="tm-card tm-stack"><h3>Còn lại</h3>
        <strong className="tm-amount">{budget ? money(budget.amount - spent, budget.currency) : '—'}</strong>
        {budget && <p className="tm-muted">{spent > budget.amount ? 'Vượt ngân sách' : 'Trong ngân sách dự kiến'}</p>}
      </section>
    </div>
    {own.length > 0 && <p className="tm-muted">Chi riêng · {own.map(([code, amount]) => money(amount, code, true)).join(' · ')} · Không tính vào ngân sách chung</p>}
    <div className="tm-expense-layout">
      <section className="tm-card tm-stack">
        <h3>Danh sách chi tiêu</h3>
        <div className="tm-actions tm-expense-filters" role="group" aria-label="Loại khoản chi">
          <button type="button" className="tm-chip" aria-pressed={visibility === 'shared' && !expenseKind}
            onClick={() => { setVisibility('shared'); setExpenseKind(''); }}>Chi phí chung</button>
          {expenseCategories.slice(0, 4).map(kind => <button type="button" className="tm-chip" key={kind}
            aria-pressed={visibility === 'shared' && expenseKind === kind}
            onClick={() => { setVisibility('shared'); setExpenseKind(kind); }}>{kind}</button>)}
          <button type="button" className="tm-chip" aria-pressed={visibility === 'private'}
            onClick={() => { setVisibility('private'); setExpenseKind(''); }}>Chỉ mình tôi</button>
        </div>
        {entries.items.filter(item => !expenseKind || item.category === expenseKind).map(item => {
          const Icon = categoryIcons[expenseCategories.indexOf(item.category)] ?? Ellipsis;
          return <div className="tm-activity tm-expense-row" key={item.id}>
          <div className="tm-expense-entry"><span className="tm-notice-icon"><Icon size={18} /></span>
            <div><strong>{item.note || item.category}</strong><p className="tm-muted">
              {item.category}{item.payerUid && ' · ' + (memberNames.get(item.payerUid) ?? 'Thành viên')}
              {item.splitWith.length > 1 && ' · Chia ' + item.splitWith.length + ' người'}</p></div>
          </div>
          <strong className="tm-amount">{money(item.originalAmount, item.currency)}</strong>
          {open && (item.ownerUid === uid || overview.data?.canManage) && <ActionMenu className="tm-expense-row-menu"
            label={`Thao tác khoản chi ${item.note || item.category}`} trigger={<Ellipsis size={18} />}>
            <button type="button" onClick={() => setSheet(item)}>Sửa</button>
            <button type="button" className="tm-danger-action" onClick={() => setRemove(item)}>Xóa</button>
          </ActionMenu>}
        </div>; })}
        {!entries.loading && entries.data && !entries.items.some(item => !expenseKind || item.category === expenseKind) &&
          <Empty>Chưa có khoản chi trong mục này.</Empty>}
        <More cursor={entries.cursor} pending={entries.more.pending} onMore={() => void entries.more.run(undefined)} />
      </section>
      {group && <section className="tm-card tm-stack">
        <h3>Cân đối nhóm</h3>
        {overview.data?.split.map(transfer => <div key={`${transfer.currency}:${transfer.from}:${transfer.to}`} className="tm-stack tm-balance">
          <p>{memberNames.get(transfer.from) ?? 'Thành viên'} → {memberNames.get(transfer.to) ?? 'Thành viên'}</p>
          <strong className="tm-amount">{money(transfer.minorAmount, transfer.currency, true)}</strong>
          {(data.role !== 'COMPANION' || transfer.from === uid || transfer.to === uid) && (
            <button className="tm-button" type="button" disabled={settle.pending} onClick={async () => {
              if (await settle.run(transfer)) { setOperationId(operationKey()); overview.refresh(); }
            }}>Đánh dấu đã tất toán</button>
          )}
        </div>)}
        {!overview.data?.split.length && <p className="tm-muted">Không còn khoản cần chuyển.</p>}
        <p className="tm-muted tm-settlement-privacy">Số dư nhóm và các khoản chuyển không xuất hiện trong Living Guide.</p>
      </section>}
    </div>
    {sheet && <ExpenseSheet data={data} close={() => setSheet(null)} afterSave={reload} existing={sheet} />}
    {remove && <ConfirmRemoval title="Xóa khoản chi" pending={deleteExpense.pending} error={deleteExpense.error}
      label="Xác nhận xóa khoản chi" keep="Hủy" progress="Đang xử lý…" cancel={() => setRemove(null)} confirm={async () => {
        if (await deleteExpense.run(remove)) { setRemove(null); setOperationId(operationKey()); reload(); }
      }}>Xóa khoản {remove.category} · {money(remove.originalAmount, remove.currency)}?</ConfirmRemoval>}
    {budgetOpen && <Modal title="Ngân sách dự kiến" close={() => setBudgetOpen(false)}>
      <form className="tm-form" onSubmit={async event => {
        event.preventDefault();
        if (await plan.run(new FormData(event.currentTarget))) { setBudgetOpen(false); setOperationId(operationKey()); reload(); }
      }}>
        <label>Dự kiến<input type="number" min={0} max={1000000000} step="any" name="amount" defaultValue={overview.data?.budget?.amount} required /></label>
        <label>Tiền tệ<input name="currency" defaultValue={overview.data?.budget?.currency ?? 'VND'} pattern="[A-Z]{3}" required /></label>
        <Message error={plan.error} />
        <button className="tm-button tm-primary" disabled={plan.pending}>Lưu ngân sách</button>
      </form>
    </Modal>}
  </div>;
}
