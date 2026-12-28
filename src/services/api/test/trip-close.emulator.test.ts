import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createAuthority } from '../index.ts';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../lib/firebase-admin.mjs';

const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
const apps: FirebaseApp[] = [];

async function traveler() {
  const { db, auth, projectId } = getFirebaseAdmin();
  const name = 'ledger' + key(), email = name + '@example.test', password = 'local-test-journey';
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  await db.doc('members/' + uid).create({ enabled: true, status: 'active' });
  const app = initializeApp({ projectId, apiKey: 'emulator-only' }, name);
  apps.push(app);
  const service = getAuth(app);
  connectAuthEmulator(service, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const { user } = await signInWithEmailAndPassword(service, email, password);
  return { uid, token: await user.getIdToken() };
}

describe.skipIf(!usesFirebaseEmulators())('Trip deletion and route history with shared finances', () => {
  const app = createAuthority();
  let owner: Awaited<ReturnType<typeof traveler>>, companion: typeof owner;
  beforeAll(async () => {
    vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE', 'on');
    vi.stubEnv('TRIPMATE_ORDER_UNDO', 'on');
    vi.stubEnv('TRIPMATE_DAY_TOOLS', 'on');
    [owner, companion] = await Promise.all([traveler(), traveler()]);
  }, 30_000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    await Promise.all(apps.map(client => deleteApp(client)));
  });

  async function call(path: string, body?: object, method = body ? 'POST' : 'GET', status = 200, actor = owner) {
    const response = await app.request('/v1/trips' + path, {
      method, headers: { authorization: 'Bearer ' + actor.token, 'content-type': 'application/json' },
      body: body && JSON.stringify({ operationId: key(), ...body }),
    });
    expect(response.status, await response.clone().text()).toBe(status);
    return response.json();
  }
  async function newTrip() {
    const { id } = await call('', {
      title: 'Đà Nẵng', destination: 'Đà Nẵng', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [],
    });
    const root = getFirebaseAdmin().db.doc('beta2Trips/' + id);
    await root.collection('grants').doc(companion.uid).create({ state: 'ACTIVE', role: 'COMPANION' });
    return { root, path: '/' + id };
  }

  it('checks the whole ledger before deletion, redacts transfers and permits replay only after resolution', async () => {
    const { root, path } = await newTrip();
    const ledger = root.collection('financial').doc('current');
    const pending = root.collection('pendingTransfers').doc(key());
    const removal = { baseRevision: 1, operationId: key() };
    const blocked = async () => {
      const result = await call(path, removal, 'DELETE', 409);
      expect(result.code).toBe('trip-finance-open');
      expect(JSON.stringify(result)).not.toContain(companion.uid);
    };
    await ledger.set({ balances: { VND: {}, USD: { [owner.uid]: -7, [companion.uid]: 7 } } });
    await blocked();
    await call(path, removal, 'DELETE', 404, companion);
    await ledger.set({ deposits: { JPY: 1 } });
    await blocked();
    const contribution = { uid: companion.uid, incoming: 5000, returned: 0, spent: 4999 };
    await ledger.set({ fund: { target: 10000, accounts: [contribution] } });
    await blocked();
    await ledger.set({ balances: { VND: {} }, deposits: {}, actual: { VND: 4999 },
      fund: { target: 10000, accounts: [{ ...contribution, returned: 1 }] } });
    await pending.create({ status: 'pending', parties: [owner.uid, companion.uid] });
    await blocked();
    await root.update({ state: 'CLOSED' });
    await pending.update({ status: 'disputed', personal: true });
    await blocked();
    expect((await root.collection('plans').doc('current').get()).exists).toBe(true);
    expect((await root.collection('projections').doc('current').get()).exists).toBe(true);
    expect((await getFirebaseAdmin().db.doc('beta2Accounts/' + owner.uid + '/operations/' + removal.operationId).get()).exists).toBe(false);
    await pending.delete();
    const accepted = await call(path, removal, 'DELETE');
    expect(await call(path, removal, 'DELETE')).toEqual(accepted);
    expect((await root.get()).get('state')).toBe('DELETED');
  }, 30_000);

  it('preserves route undo across another member’s expense and budget changes without exposing notes', async () => {
    const { root, path } = await newTrip();
    const apply = (baseRevision: number, action: object) => call(path + '/apply', { baseRevision, ...action });
    const save = (stopId: string, time: string) => ({ action: 'save-stop', stopId, privateNote: 'personal',
      fields: { title: stopId, time, date: null, dayIndex: 1, placeId: null, sharedNote: 'group only' } });
    await apply(1, save('market', '08:00'));
    await apply(2, save('bridge', '09:00'));
    await apply(3, { action: 'arrange-day', stopIds: ['bridge', 'market'] });
    const shared = { currency: 'VND', originalAmount: 70000, category: 'Ăn uống', visibility: 'shared',
      note: 'Cơm', splitWith: [owner.uid, companion.uid] };
    const expense = await call(path + '/expenses', { ...shared, baseRevision: 4 }, 'POST', 200, companion);
    expect((await call(path)).undoOrderFrom).toBe('bridge');
    expect((await call(path, undefined, 'GET', 200, companion)).undoOrderFrom).toBeUndefined();
    await call(path + '/budget', { baseRevision: 5, amount: 500000, currency: 'VND' }, 'PUT');
    await call(path + '/expenses/' + expense.id, { baseRevision: 6, visibility: 'shared' }, 'DELETE', 200, companion);
    expect((await call(path)).undoOrderFrom).toBe('bridge');
    const viewer = (await root.collection('projections').doc('current').get()).data();
    expect(viewer).toMatchObject({ revision: 7, trip: { revision: 7 } });
    expect(JSON.stringify(viewer)).not.toMatch(/personal|priorOrder|group only/);
    await apply(7, { action: 'undo-order' });
    expect((await call(path)).activities).toMatchObject([{ id: 'market', time: '08:00' }, { id: 'bridge', time: '09:00' }]);
    expect((await root.collection('financial').doc('current').get()).get('budget.amount')).toBe(500000);
  }, 30_000);

  it('locks the fund unit at setup and accounts for fractional purchases in minor units', async () => {
    const { root, path } = await newTrip();
    const overview = () => call(path + '/expenses/overview');
    const finance = async () => (await overview()).finance;
    const fund = path + '/finance/fund', reconcile = path + '/finance/reconcile';
    const target = { action: 'target', amount: 1234, currency: 'USD', version: (await finance()).version };
    expect((await finance()).fund).toMatchObject({currency:'VND',currencyLocked:false});
    await call(fund, target, 'POST', 403, companion);
    await call(fund, target);
    const version = (await finance()).version;
    await call(fund, {...target,version,currency:'VND'},'POST',409);
    await call(fund, {action:'target',version,amount:100},'POST',409);
    const proposal = {action:'propose',fund:'contribute',from:companion.uid,to:owner.uid,minorAmount:2000,version};
    await call(reconcile, {...proposal,currency:'VND'},'POST',422,companion);
    await call(reconcile, {...proposal,currency:'USD'},'POST',200,companion);
    const [pending] = (await finance()).pending;
    expect(pending.confirmable).toBe(true);
    await call(reconcile, {action:'confirm',id:pending.id,version:pending.version});
    const spend = {action:'spend',version:(await finance()).version,category:'Ăn uống',note:'Coffee',amount:1250,
      splitWith:[owner.uid,companion.uid],paid:[{uid:companion.uid,minorAmount:1250}]};
    await call(fund, spend, 'POST',409);
    const request = {...spend,currency:'USD',operationId:key()};
    await call(fund, request);
    await call(fund, request);
    const totals = await overview();
    expect(totals.sharedActual).toEqual({USD:1250});
    expect(totals.finance.fund).toMatchObject({currency:'USD',currencyLocked:true,target:1234,incoming:2000,spent:1250,left:750});
    const expenses = await root.collection('expenses').get();
    expect(expenses.size).toBe(1);
    expect(expenses.docs[0].data()).toMatchObject({originalAmount:12.5,currency:'USD'});
  },30_000);

  it('does not change units under a pending legacy contribution', async () => {
    const {path} = await newTrip();
    const state = async () => (await call(path+'/expenses/overview')).finance;
    await call(path+'/finance/reconcile', {action:'propose',fund:'contribute',from:companion.uid,to:owner.uid,
      currency:'VND',minorAmount:50000,version:(await state()).version}, 'POST',200,companion);
    const ledger = await state();
    expect(ledger.fund.currencyLocked).toBe(true);
    await call(path+'/finance/fund',{action:'target',amount:100,currency:'JPY',version:ledger.version},'POST',409);
    expect((await state()).pending[0].currency).toBe('VND');
  });
});
