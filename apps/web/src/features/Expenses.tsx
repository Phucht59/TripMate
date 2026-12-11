import { useState } from 'react';
import type { z } from 'zod';
import { expenseCategories, type expense, type expensesOverview } from '@tripmate/api-contract/journey';
import { Empty, Message, Modal } from '@/components/tripmate/Controls';
import { api, endpoint, operationKey, TripMateError, useMutation, usePaged, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { More } from './Community';
import type { TripResult } from './journey';
import { useTrip } from './Trips';

type Overview = z.infer<typeof expensesOverview>;
type Expense = z.infer<typeof expense>;

function money(amount: number, currency: string, fromMinor = false) {
  const format = new Intl.NumberFormat('vi', { style: 'currency', currency });
  const factor = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2);
  return format.format(fromMinor ? amount / factor : amount);
}

export function ExpenseSheet({ data, close, afterSave, existing }: {
  data: TripResult; close: () => void; afterSave: () => void; existing?: Expense;
}) {
  const [category, setCategory] = useState<Expense['category']>(existing?.category ?? 'Ăn uống');
  const [visibility, setVisibility] = useState<Expense['visibility']>(existing?.visibility ?? 'shared');
  const [operationId, setOperationId] = useState(operationKey);
  const [revision, setRevision] = useState(data.trip.revision);
  const [splitWith, setSplitWith] = useState(existing?.splitWith ?? []);
  const summary = useResource<Overview>(`/v1/trips/${data.trip.id}/expenses/overview`);
  const group = (summary.data?.members.length ?? 0) > 1;
  const action = useMutation(async (form: FormData) => api(`/v1/trips/${data.trip.id}/expenses`, {
    method: 'POST', body: {
      operationId, baseRevision: revision, expenseId: existing?.id, visibility, category,
      originalAmount: Number(form.get('amount')), currency: form.get('currency') ?? 'VND', note: form.get('note') ?? '',
      payerUid: form.get('payer') || undefined, splitWith: visibility === 'shared' ? splitWith : [],
    },
  }));
  return <Modal title={existing ? 'Sửa khoản chi' : 'Ghi nhanh chi phí'} sheet close={() => { if (!action.pending) close(); }}>
    <form className="tm-form" onSubmit={async event => {
      event.preventDefault();
      const result = await action.run(new FormData(event.currentTarget));
      if (result) { afterSave(); close(); }
    }}>
      <label>Số tiền<input type="number" name="amount" inputMode="decimal" min="0.01" max={1000000000}
        step="any" autoFocus defaultValue={existing?.originalAmount} required /></label>
      <fieldset><legend>Hạng mục</legend><div className="tm-actions">
        {expenseCategories.map(item => <button type="button" className="tm-chip" aria-pressed={category === item}
          onClick={() => setCategory(item)} key={item}>{item}</button>)}
      </div></fieldset>
      <details>
        <summary>Tùy chọn khoản chi</summary>
        <div className="tm-form">
          <label>Tiền tệ gốc<input name="currency" defaultValue={existing?.currency ?? 'VND'} minLength={3} maxLength={3}
            pattern="[A-Z]{3}" autoCapitalize="characters" required /></label>
          <label>Ghi chú<input name="note" maxLength={200} defaultValue={existing?.note ?? ''} /></label>
          <label className="tm-check"><input type="checkbox" checked={visibility === 'private'} disabled={Boolean(existing)}
            onChange={event => setVisibility(event.target.checked ? 'private' : 'shared')} /> Chỉ mình tôi</label>
          {group && visibility === 'shared' && <>
            {summary.data?.canManage && <label>Người trả<select name="payer" defaultValue={existing?.payerUid ?? ''}>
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
        </div>
      </details>
      <Message error={action.error} />
      {action.error instanceof TripMateError && action.error.status === 409 && action.error.currentRevision && (
        <button type="button" className="tm-button" onClick={() => {
          if (action.error instanceof TripMateError && action.error.currentRevision) {
            setRevision(action.error.currentRevision); setOperationId(operationKey());
          }
        }}>Dùng phiên bản mới</button>
      )}
      <button className="tm-button tm-primary" disabled={action.pending}>
        {action.error instanceof TripMateError && action.error.status === 503 ? 'Kiểm tra & thử lại' : 'Lưu khoản chi'}
      </button>
    </form>
  </Modal>;
}

export function ExpensesPage() {
  const { data, refresh } = useTrip();
  const overview = useResource<Overview>(data.role === 'VIEWER' ? null : `/v1/trips/${data.trip.id}/expenses/overview`);
  const [visibility, setVisibility] = useState('shared');
  const [sheet, setSheet] = useState<Expense | true | null>(null);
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
  const reload = () => { refresh(); entries.refresh(); overview.refresh(); };
  return <div className="tm-stack">
    <div className="tm-actions tm-page-with-actions">
      <h2>Chi phí</h2>
      {open && <button className="tm-button tm-primary" type="button" onClick={() => setSheet(true)}>Ghi nhanh chi phí</button>}
    </div>
    <Message error={overview.error ?? entries.error ?? settle.error} loading={overview.loading} retry={reload} />
    <div className="tm-settings-grid">
      <section className="tm-card tm-stack">
        <h3>Dự kiến</h3>
        <strong className="tm-amount">{overview.data?.budget ? money(overview.data.budget.amount, overview.data.budget.currency) : 'Chưa đặt ngân sách'}</strong>
        {open && overview.data?.canManage && <button className="tm-button" type="button" onClick={() => setBudgetOpen(true)}>Đặt ngân sách</button>}
      </section>
      <section className="tm-card tm-stack">
        <h3>Thực chi</h3>
        {Object.entries(overview.data?.actual ?? {}).map(([currency, amount]) => <strong className="tm-amount" key={currency}>{money(amount, currency, true)}</strong>)}
        {overview.data && !Object.keys(overview.data.actual).length && <p className="tm-muted">Chưa có khoản chi.</p>}
      </section>
    </div>
    <div className="tm-expense-layout">
      <section className="tm-card tm-stack">
        <h3>Sổ chi phí</h3>
        <div className="tm-page-tabs" role="group" aria-label="Loại khoản chi">
          <button type="button" aria-pressed={visibility === 'shared'} onClick={() => setVisibility('shared')}>Chi phí chung</button>
          <button type="button" aria-pressed={visibility === 'private'} onClick={() => setVisibility('private')}>Chỉ mình tôi</button>
        </div>
        {entries.items.map(item => <div className="tm-activity tm-expense-row" key={item.id}>
          <div><strong>{item.category}</strong>{item.note && <p className="tm-muted">{item.note}</p>}</div>
          <strong className="tm-amount">{money(item.originalAmount, item.currency)}</strong>
          {open && (item.ownerUid === uid || overview.data?.canManage) && <div className="tm-actions">
            <button className="tm-button" type="button" onClick={() => setSheet(item)}>Sửa</button>
            <button className="tm-button" type="button" onClick={() => setRemove(item)}>Xóa</button>
          </div>}
        </div>)}
        {!entries.loading && entries.data && !entries.items.length && <Empty>Chưa có khoản chi trong mục này.</Empty>}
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
            }}>Đã tất toán</button>
          )}
        </div>)}
        {!overview.data?.split.length && <p className="tm-muted">Không còn khoản cần chuyển.</p>}
      </section>}
    </div>
    {sheet && <ExpenseSheet data={data} close={() => setSheet(null)} afterSave={reload} existing={sheet === true ? undefined : sheet} />}
    {remove && <Modal title="Xóa khoản chi" close={() => setRemove(null)} sheet>
      <div className="tm-stack"><p>Xóa khoản {remove.category} · {money(remove.originalAmount, remove.currency)}?</p>
        <Message error={deleteExpense.error} />
        <button className="tm-button tm-primary" type="button" disabled={deleteExpense.pending} onClick={async () => {
          if (await deleteExpense.run(remove)) { setRemove(null); setOperationId(operationKey()); reload(); }
        }}>Xác nhận xóa khoản chi</button>
      </div>
    </Modal>}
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
