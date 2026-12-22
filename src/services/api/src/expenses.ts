import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, operationId, operationReceipt, pageQuery } from '@tripmate/api-contract';
import { equalExpenseShares, budget, currencyDigits, fitsCurrency, expense, expenseInput, expensesOverview, settlement, tripParams } from '@tripmate/api-contract/journey';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blockRefs, resolveTripAccess, tripPermissions, grantSnapshot } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';
import { prepareRevision } from './trip-write.ts';

import { adjust, canManageFinance, financeOverview, registerFinance, suggestTransfers, twoParty } from './finance.ts';
type Expense = z.infer<typeof expense>;
type Balances = Record<string, Record<string, number>>;

export function currencyFactor(currency: string) {
  return 10 ** currencyDigits(currency);
}

function minor(amount: number, currency: string) {
  const exact = amount * currencyFactor(currency);
  const rounded = Math.round(exact);
  if (Math.abs(exact - rounded) > 0.0001 || !Number.isSafeInteger(rounded)) throw new ApiError(422, 'invalid-currency-amount');
  return rounded;
}

export { suggestTransfers } from './finance.ts';

function applyExpense(balances: Balances, total: Record<string, number>, value: Expense, direction: 1 | -1) {
  const amount = minor(value.originalAmount, value.currency);
  adjust(total, value.currency, amount * direction);
  if (value.visibility === 'private') return;
  const table = balances[value.currency] ??= {};
  adjust(table, value.payerUid!, amount * direction);
  for (const share of equalExpenseShares(amount, value.splitWith)) {
    adjust(table, share.uid, -share.minorAmount * direction);
  }
}

export async function participants(store: Firestore, tx: Transaction, tripId: string, ownerUid: string, versions?: Map<string,string>) {
  // Revoked grants are retained indefinitely. Never truncate the active roster by history.
  const grants = await tx.get(store.collection(`beta2Trips/${tripId}/grants`).where('state', '==', 'ACTIVE'));
  const now = Date.now();
  const candidates = grants.docs.filter(item => {
    const grant = item.data();
    return item.id !== ownerUid && (grant.role === 'EDITOR' || grant.role === 'COMPANION') &&
      (grant.expiresAt == null || (typeof grant.expiresAt.toMillis === 'function' && grant.expiresAt.toMillis() > now));
  });
  if (candidates.length > 19) throw new ApiError(409, 'trip-member-limit');
  if (!candidates.length) return [ownerUid];
  const pairs = candidates.map(item => blockRefs(store, ownerUid, item.id));
  const blocks = await tx.getAll(...pairs.flat());
  const blocked = new Set(blocks.filter(doc => doc.exists).map(doc => doc.ref.path));
  const active = candidates.filter((_, index) => !pairs[index].some(ref => blocked.has(ref.path)));
  for (const item of active) versions?.set(item.id,grantSnapshot(item.updateTime)!);
  return [ownerUid, ...active.map(item => item.id)];
}

function expenseCollection(store: Firestore, tripId: string, uid: string, privateEntry: boolean) {
  return store.collection(privateEntry ? `beta2Trips/${tripId}/expensePrivate/${uid}/items` : `beta2Trips/${tripId}/expenses`);
}

function selfManaged(row:FirebaseFirestore.DocumentData, uid:string) {
  return row.ownerUid === uid && (!twoParty() || !row.payerUid || row.payerUid === uid);
}

const actualTotals = z.record(z.string(), z.number().int()).catch(() => ({}));
const expenseReceipt = z.object({ id: entityId, operationId });

export function registerExpenses(scope: ApiScope) {
  const {app, db, member} = scope;
  registerFinance(scope);
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/expenses/overview', middleware: [member] as const, security: bearer,
    request: { params: tripParams },
    responses: responses(expensesOverview, 'Planned budget, actual totals and group transfers'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
      const versions = new Map<string,string>();
      const team = await participants(store, tx, tripId, access.ownerUid,versions);
      const [ledger, own, ...profiles] = await tx.getAll(
        store.doc(`beta2Trips/${tripId}/financial/current`),
        store.doc(`beta2Trips/${tripId}/expensePrivate/${uid}`),
        ...team.map(memberUid => store.doc(`beta2Accounts/${memberUid}`)),
      );
      const row = ledger.data();
      const actual = actualTotals.parse(row?.actual);
      for (const [currency, value] of Object.entries(actualTotals.parse(own.data()?.actual))) adjust(actual, currency, value);
      // Historical balances outlive grants. Never add former debtors to new splits
      // or look up their current profiles. Only parties and managers see those rows.
      const active = new Set(team);
      const canManage = await canManageFinance(store,tx,tripId,uid,access);
      const split = suggestTransfers(row?.balances ?? {}).filter(({ from, to }) =>
        (active.has(from) && active.has(to)) || canManage || uid === from || uid === to);
      const finance = twoParty() ? await financeOverview(store,tx,tripId,uid,access,versions,split) : undefined;
      const former = [...new Set([...split,...(finance?.pending ?? [])].flatMap(item => [item.from, item.to]))]
        .filter(id => !active.has(id)).map(id => ({ uid: id, code: writeKey(tripId, id).slice(0, 6) }));
      return {
        budget: row?.budget ?? null,
        actual, sharedActual: actualTotals.parse(row?.actual), privateActual: actualTotals.parse(own.data()?.actual),
        split, ...(former.length && { former }),
        members: team.map((memberUid, index) => ({ uid: memberUid, name: profiles[index].data()?.displayName ?? 'Thành viên' })),
        canManage, finance,
      };
    }, { readOnly: true });
    return c.json(expensesOverview.parse(result), 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/expenses', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery.extend({ visibility: z.enum(['shared', 'private']).optional() }) },
    responses: responses(pageOf(expense), 'Common ledger or personal expenses'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const { cursor, visibility } = c.req.valid('query');
    const store = db();
    const access = await store.runTransaction(tx => resolveTripAccess(store, tx, uid, tripId), { readOnly: true });
    if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
    const page = await readPage(expenseCollection(store, tripId, uid, visibility === 'private'), cursor);
    return c.json({ items: page.rows.map(row => expense.parse({ ...row.data(), id: row.id })), nextCursor: page.nextCursor }, 200);
  });
  // Read the edit target and trip revision from the same authorization snapshot.
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/expenses/{expenseId}', middleware: [member] as const, security: bearer,
    request: { params: tripParams.extend({expenseId:entityId}), query:z.object({visibility:z.enum(['shared','private'])}) },
    responses: responses(z.object({revision:z.number().int().positive(),expense}), 'Latest editable expense and trip revision'),
  }), async c => {
    const uid = c.get('actor').uid;
    const {tripId,expenseId} = c.req.valid('param');
    const {visibility} = c.req.valid('query');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role) || access.trip.state === 'CLOSED') throw new ApiError(404,'unavailable');
      const ref = expenseCollection(store,tripId,uid,visibility === 'private').doc(expenseId);
      const row = (await tx.get(ref)).data();
      if (!row || row.visibility !== visibility || (!selfManaged(row,uid) &&
          (visibility === 'private' || !await canManageFinance(store,tx,tripId,uid,access)))) throw new ApiError(404,'unavailable');
      return { revision:access.trip.revision, expense:expense.parse({...row,id:expenseId}) };
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/expenses', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(expenseInput) },
    responses: responses(expenseReceipt, 'Confirmed expense, preserving amount and currency'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const id = input.expenseId ?? writeKey(uid, input.operationId);
    const fingerprint = { type: 'expense', tripId, ...input };
    await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || access.role === 'VIEWER') throw new ApiError(403, 'role-denied');
      const receipt = receiptRef(store, uid, input.operationId);
      if (checkReceipt((await tx.get(receipt)).data(), fingerprint)) return;
      if (access.trip.state === 'CLOSED') throw new ApiError(403, 'trip-closed');
      // Keep existing receipts replayable and legacy ledger rows reversible.
      if (!fitsCurrency(input.originalAmount,input.currency)) throw new ApiError(422,'invalid-currency-amount');
      const isPrivate = input.visibility === 'private';
      const ref = expenseCollection(store, tripId, uid, isPrivate).doc(id);
      const totalRef = store.doc(isPrivate ? `beta2Trips/${tripId}/expensePrivate/${uid}` : `beta2Trips/${tripId}/financial/current`);
      const [expenseDoc, accounting] = await tx.getAll(ref, totalRef);
      const previous = expenseDoc.data();
      if (input.expenseId && (!previous || (!selfManaged(previous,uid) && !await canManageFinance(store,tx,tripId,uid,access)))) {
        throw new ApiError(404, 'unavailable');
      }
      if (previous && (input.expectedVersion ?? 1) !== (previous.version ?? 1)) {
        throw new ApiError(409,'conflict',{currentRevision:access.trip.revision});
      }
      const team = isPrivate ? [uid] : await participants(store, tx, tripId, access.ownerUid);
      const payer = isPrivate ? uid : input.payerUid ?? previous?.payerUid ?? uid;
      const people = isPrivate ? [uid] : input.splitWith.length ? input.splitWith : team;
      if ((payer !== uid && !await canManageFinance(store,tx,tripId,uid,access)) ||
        ![payer, ...people].every(memberUid => team.includes(memberUid))) throw new ApiError(422, 'invalid-expense-members');
      const next = expense.parse({ ...input, id, version:(previous?.version ?? (previous ? 1 : 0)) + 1, ownerUid: previous?.ownerUid ?? uid,
        payerUid: payer, splitWith: people, createdAt: previous?.createdAt ?? Date.now() });
      // A private row and its per-user total have no itinerary dependency.
      // Keep legacy clients on the old receipt and revision contract.
      const independent = input.independentPrivate && process.env.TRIPMATE_PRIVATE_ENTRY_VERSION !== 'off';
      const advance = independent ? undefined : await prepareRevision(store, tx, tripId, access.trip, input.baseRevision);
      const totals = actualTotals.parse(accounting.data()?.actual);
      const balances: Balances = accounting.data()?.balances ?? {};
      if (previous) applyExpense(balances, totals, expense.parse({ ...previous, id }), -1);
      applyExpense(balances, totals, next, 1);
      if (twoParty() && previous && !isPrivate) {
        tx.create(ref.collection('adjustments').doc(writeKey(uid,input.operationId)),{
          before:expense.parse({...previous,id}),after:next,actor:uid,createdAt:Date.now(),
        });
      }
      tx.set(ref, next);
      tx.set(exportEntry(store, next.ownerUid, 'expenses', ref), { kind: 'expenses', path: ref.path });
      advance?.();
      if (twoParty() && input.visibility === 'shared') tx.update(store.doc('beta2Trips/'+tripId),{financeVersion:writeKey(uid,input.operationId)});
      tx.set(totalRef, { actual: totals, ...(isPrivate ? {} : { balances }) }, { mergeFields: isPrivate ? ['actual'] : ['actual', 'balances'] });
      tx.create(receipt, { id, operationId: input.operationId, tripId, status: 'confirmed', digest: digest(fingerprint) });
    });
    return c.json({ id, operationId: input.operationId }, 200);
  });
  app.openapi(createRoute({
    method: 'delete', path: '/v1/trips/{tripId}/expenses/{expenseId}', middleware: [member] as const, security: bearer,
    request: { params: tripParams.extend({ expenseId: entityId }), body: jsonBody(z.object({
      operationId, baseRevision: z.number().int().positive(), visibility: z.enum(['shared', 'private']),
      expectedVersion: z.number().int().positive().optional(), independentPrivate:z.literal(true).optional(),
    }).strict().refine(row=>!row.independentPrivate || (row.visibility==='private' && !!row.expectedVersion))) },
    responses: responses(operationReceipt, 'Removed an expense and reconciled the ledger'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId, expenseId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(403, 'role-denied');
      const receipt = receiptRef(store, uid, input.operationId);
      const key = { type: 'delete-expense', tripId, expenseId, ...input };
      const before = checkReceipt((await tx.get(receipt)).data(), key);
      if (before) return operationReceipt.parse(before);
      if (access.trip.state === 'CLOSED') throw new ApiError(403, 'trip-closed');
      const privateEntry = input.visibility === 'private';
      const ref = expenseCollection(store, tripId, uid, privateEntry).doc(expenseId);
      const totalRef = store.doc(privateEntry ? `beta2Trips/${tripId}/expensePrivate/${uid}` : `beta2Trips/${tripId}/financial/current`);
      const [existing, ledger] = await tx.getAll(ref, totalRef);
      const row = existing.data();
      if (!row || (!selfManaged(row,uid) && !await canManageFinance(store,tx,tripId,uid,access))) throw new ApiError(404, 'unavailable');
      // A restored tab can have a current trip revision and an older confirmation.
      if ((input.expectedVersion ?? 1) !== (row.version ?? 1)) {
        throw new ApiError(409,'conflict',{currentRevision:access.trip.revision});
      }
      // A private row and its per-user total have no itinerary dependency.
      // Keep legacy clients on the old receipt and revision contract.
      const independent = input.independentPrivate && process.env.TRIPMATE_PRIVATE_ENTRY_VERSION !== 'off';
      const advance = independent ? undefined : await prepareRevision(store, tx, tripId, access.trip, input.baseRevision);
      const totals = actualTotals.parse(ledger.data()?.actual);
      const balances: Balances = ledger.data()?.balances ?? {};
      applyExpense(balances, totals, expense.parse({ ...row, id: expenseId }), -1);
      if (twoParty() && !privateEntry) {
        tx.create(ref.collection('adjustments').doc(writeKey(uid,input.operationId)),{
          before:expense.parse({...row,id:expenseId}),after:null,actor:uid,createdAt:Date.now(),
        });
      }
      tx.delete(ref);
      tx.delete(exportEntry(store, row.ownerUid, 'expenses', ref));
      tx.update(totalRef, { actual: totals, ...(privateEntry ? {} : { balances }) });
      advance?.();
      if (twoParty() && input.visibility === 'shared') tx.update(store.doc('beta2Trips/'+tripId),{financeVersion:writeKey(uid,input.operationId)});
      const result = operationReceipt.parse({ operationId: input.operationId, status: 'confirmed', revision: independent ? access.trip.revision : input.baseRevision + 1 });
      tx.create(receipt, { ...result, tripId, digest: digest(key) });
      return result;
    });
    return c.json(result, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/trips/{tripId}/budget', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(budget.extend({ baseRevision: z.number().int().positive(), operationId })) },
    responses: responses(acknowledgement, 'Saved planned budget'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !await canManageFinance(store,tx,tripId,uid,access)) throw new ApiError(403, 'role-denied');
      const receipt = receiptRef(store, uid, input.operationId);
      const key = { type: 'budget', tripId, ...input };
      if (checkReceipt((await tx.get(receipt)).data(), key)) return;
      if (access.trip.state === 'CLOSED') throw new ApiError(403, 'trip-closed');
      const value = budget.parse({ amount: input.amount, currency: input.currency });
      if (!fitsCurrency(value.amount,value.currency)) throw new ApiError(422,'invalid-currency-amount');
      const advance = await prepareRevision(store, tx, tripId, access.trip, input.baseRevision);
      advance();
      if (twoParty()) tx.update(store.doc('beta2Trips/'+tripId),{financeVersion:writeKey(uid,input.operationId)});
      tx.set(store.doc(`beta2Trips/${tripId}/financial/current`), { budget: value }, { merge: true });
      tx.create(receipt, { operationId: input.operationId, tripId, status: 'confirmed', digest: digest(key) });
    });
    return c.json({ ok: true as const }, 200);
  });
  app.openapi(createRoute({
    method: 'post', path: '/v1/trips/{tripId}/settlements', middleware: [member] as const, security: bearer,
    request: { params: tripParams, body: jsonBody(settlement.extend({ operationId }).strict()) },
    responses: responses(operationReceipt, 'Settlement recorded in the ledger'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const input = c.req.valid('json');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role) ||
        (access.role === 'COMPANION' && uid !== input.from && uid !== input.to)) throw new ApiError(403, 'role-denied');
      const receipt = receiptRef(store, uid, input.operationId);
      const key = { type: 'settlement', tripId, ...input };
      const previous = checkReceipt((await tx.get(receipt)).data(), key);
      if (previous) return operationReceipt.parse(previous);
      if (twoParty()) throw new ApiError(409, 'confirmation-required');
      const ledger = store.doc(`beta2Trips/${tripId}/financial/current`);
      const data = (await tx.get(ledger)).data();
      const balances: Balances = data?.balances ?? {};
      if (!suggestTransfers(balances).some(value => value.from === input.from && value.to === input.to &&
        value.currency === input.currency && value.minorAmount === input.minorAmount)) throw new ApiError(409, 'balance-changed');
      const table = balances[input.currency];
      adjust(table, input.from, input.minorAmount);
      adjust(table, input.to, -input.minorAmount);
      tx.update(ledger, { balances });
      tx.create(store.doc(`beta2Trips/${tripId}/settlements/${writeKey(uid, input.operationId)}`), { ...input, uid, createdAt: Date.now() });
      const confirmed = operationReceipt.parse({ operationId: input.operationId, status: 'confirmed' });
      tx.create(receipt, { ...confirmed, tripId, digest: digest(key) });
      return confirmed;
    });
    return c.json(result, 200);
  });
}
