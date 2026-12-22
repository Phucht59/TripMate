import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, pageQuery } from '@tripmate/api-contract';
import { financePermission, reconciliation, reconciliationEvent, settlement, tripParams } from '@tripmate/api-contract/journey';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { blocked, grantSnapshot, resolveTripAccess, tripPermissions } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';

type Access = NonNullable<Awaited<ReturnType<typeof resolveTripAccess>>>;
type Settlement = z.infer<typeof settlement>;
type Balances = Record<string, Record<string, number>>;

export function suggestTransfers(balances: Balances): Settlement[] {
  return Object.entries(balances).flatMap(([currency, table]) => {
    const debts = Object.entries(table).filter(([, amount]) => amount < 0).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
    const credits = Object.entries(table).filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const result: Settlement[] = [];
    let debtor = 0;
    let creditor = 0;
    while (debtor < debts.length && creditor < credits.length) {
      const amount = Math.min(-debts[debtor][1], credits[creditor][1]);
      result.push({ from: debts[debtor][0], to: credits[creditor][0], currency, minorAmount: amount });
      debts[debtor][1] += amount;
      credits[creditor][1] -= amount;
      if (!debts[debtor][1]) debtor++;
      if (!credits[creditor][1]) creditor++;
    }
    return result;
  });
}

export function adjust(table: Record<string, number>, uid: string, delta: number) {
  const next = (table[uid] ?? 0) + delta;
  if (!Number.isSafeInteger(next)) throw new ApiError(422, 'expense-limit');
  if (next === 0) delete table[uid];
  else table[uid] = next;
}


export function twoParty() {
  return process.env.TRIPMATE_TWO_PARTY_FINANCE === 'on' &&
    process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation' &&
    Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

function membership(access: Access, uid: string, grant?: string) {
  return digest([access.ownerUid, access.trip.ownerEpoch ?? 0, uid, grant]);
}

function permission(access: Access, uid: string, grant: string, snapshot: FirebaseFirestore.DocumentSnapshot) {
  const version = membership(access, uid, grant);
  const row = snapshot.data();
  return { uid, expected: digest([version, grantSnapshot(snapshot.updateTime)]),
    manage: row?.membership === version && row?.manage === true };
}

export async function canManageFinance(store: Firestore, tx: Transaction, tripId: string, uid: string, access: Access) {
  if (!twoParty()) return tripPermissions.editPlan(access.role);
  if (access.role === 'OWNER') return true;
  if (!tripPermissions.contribute(access.role) || !access.grantVersion) return false;
  const snapshot = await tx.get(store.doc('beta2Trips/'+tripId+'/financeGrants/'+uid));
  return permission(access,uid,access.grantVersion,snapshot).manage;
}

function matches(a: Settlement, b: Settlement) {
  return a.from === b.from && a.to === b.to && a.currency === b.currency && a.minorAmount === b.minorAmount;
}

const maxPending = 40;
function activeFor(root: FirebaseFirestore.DocumentReference, uid: string) {
  return root.collection('pendingTransfers').where('parties','array-contains',uid).limit(maxPending);
}

export async function financeOverview(store: Firestore, tx: Transaction, tripId: string, uid: string, access: Access,
  grants: Map<string,string>, split: (Settlement & {proposalVersion?: string})[]) {
  const root = store.doc('beta2Trips/'+tripId);
  const version = access.trip.financeVersion ?? 'initial';
  const people = [...grants.keys()];
  const permissions = access.role === 'OWNER' && people.length
    ? (await tx.getAll(...people.map(id=>root.collection('financeGrants').doc(id))))
      .map(doc=>permission(access,doc.id,grants.get(doc.id)!,doc)) : undefined;
  const key = (id:string) => id === access.ownerUid || grants.has(id) ? membership(access,id,grants.get(id)) : null;
  const pendingRows = await tx.get(activeFor(root,uid));
  const others = new Set([...split.filter(item=>item.from===uid),...pendingRows.docs.map(doc=>settlement.parse(doc.data()))]
    .map(item=>item.from===uid ? item.to : item.from).filter(id=>key(id) && uid!==access.ownerUid && id!==access.ownerUid));
  const unavailable = new Set<string>();
  await Promise.all([...others].map(async id=>{if(await blocked(store,tx,uid,id)) unavailable.add(id);}));
  for (const item of split) {
    if (item.from === uid && key(item.to) && !unavailable.has(item.to)) {
      item.proposalVersion = digest([version,key(uid),key(item.to)]);
    }
  }
  const pending = pendingRows.docs.map(doc=>{
    const row = doc.data();
    const payment = settlement.parse(row);
    const valid = key(payment.from) === row.payer && key(payment.to) === row.recipient &&
      !unavailable.has(payment.from) && !unavailable.has(payment.to);
    return { ...payment, id:doc.id, version:row.version, status:row.status,
      canDispute:valid && row.status==='pending', confirmable:valid && row.status === 'pending' && split.some(item=>matches(payment,item)) };
  });
  const hasHistory = !people.length && !(await tx.get(root.collection('financeHistory').doc(uid).collection('events').limit(1))).empty;
  return { version, permissions, pending, hasHistory };
}

export function registerFinance({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method:'put', path:'/v1/trips/{tripId}/finance/permissions', middleware:[member] as const, security:bearer,
    request:{params:tripParams,body:jsonBody(financePermission)},
    responses:responses(acknowledgement,'Grant or revoke finance management for a current membership'),
  }),async c=>{
    if(!twoParty()) throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    await store.runTransaction(async tx=>{
      const owner=await resolveTripAccess(store,tx,uid,tripId);
      if(owner?.role!=='OWNER') throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'finance-permission',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent)) return;
      if(owner.trip.state!=='OPEN') throw new ApiError(403,'trip-closed');
      const target=await resolveTripAccess(store,tx,input.uid,tripId);
      if(!target?.grantVersion || !tripPermissions.contribute(target.role)) throw new ApiError(404,'unavailable');
      const root=store.doc('beta2Trips/'+tripId);
      const grant=root.collection('financeGrants').doc(input.uid);
      const before=permission(owner,input.uid,target.grantVersion,await tx.get(grant));
      if(before.expected!==input.expected || before.manage===input.manage) throw new ApiError(409,'conflict');
      const version=writeKey(uid,input.operationId);
      const change={actor:uid,manage:input.manage,createdAt:Date.now(),membership:membership(owner,input.uid,target.grantVersion)};
      tx.set(grant,change);
      tx.create(grant.collection('history').doc(version),change);
      tx.update(root,{financeVersion:version});
      tx.create(receipt,{operationId:input.operationId,tripId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
  app.openapi(createRoute({
    method:'get', path:'/v1/trips/{tripId}/finance/history',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery},
    responses:responses(pageOf(reconciliationEvent),'My reconciliation events'),
  }),async c=>{
    if(!twoParty()) throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const {cursor}=c.req.valid('query');
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role)) throw new ApiError(404,'unavailable');
      const page=await readPage(store.collection('beta2Trips/'+tripId+'/financeHistory/'+uid+'/events'),cursor,20,tx);
      return {items:page.rows.map(row=>reconciliationEvent.parse(row.data())),nextCursor:page.nextCursor};
    },{readOnly:true});
    return c.json(result,200);
  });

  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/finance/reconcile',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(reconciliation)},
    responses:responses(acknowledgement,'Propose, cancel, dispute or confirm a transfer'),
  }),async c=>{
    if(!twoParty()) throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    const root=store.doc('beta2Trips/'+tripId);
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role)) throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'reconcile',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent)) return;
      const version=writeKey(uid,input.operationId);
      const createdAt=Date.now();
      const id=input.action==='propose' ? digest([input.from,input.to,input.currency]) : input.id;
      const ref=root.collection('pendingTransfers').doc(id);
      const current=(await tx.get(ref)).data();
      if(input.action==='propose' ? !!current : !current || current.version!==input.version) throw new ApiError(409,'conflict');
      const payment=settlement.parse(input.action==='propose' ? input : current);
      const {from,to,minorAmount,currency}=payment;
      const payerActs=input.action==='propose'||input.action==='cancel';
      if(from===to || uid!==(payerActs ? from : to)) throw new ApiError(403,'role-denied');
      if(current?.status==='disputed' && input.action!=='cancel') throw new ApiError(409,'conflict');
      const parties=[from,to];
      // Cancellation by the original payer never moves money. It must still
      // work after the recipient leaves or the debt is recalculated.
      if(input.action==='cancel') {
        tx.delete(ref);
      } else {
        const otherId=payerActs ? to : from;
        const other=await resolveTripAccess(store,tx,otherId,tripId);
        if(!other || !tripPermissions.contribute(other.role) || await blocked(store,tx,from,to)) throw new ApiError(403,'role-denied');
        const payer=membership(access,from,(payerActs ? access : other).grantVersion);
        const recipient=membership(access,to,(payerActs ? other : access).grantVersion);
        if(current && (current.payer!==payer || current.recipient!==recipient)) throw new ApiError(409,'conflict');
        if(input.action==='dispute') {
          tx.update(ref,{status:'disputed',version});
        } else {
          const ledger=root.collection('financial').doc('current');
          const balances:Balances=(await tx.get(ledger)).data()?.balances ?? {};
          if(!suggestTransfers(balances).some(item=>matches(payment,item))) throw new ApiError(409,'balance-changed');
          if(input.action==='propose'){
            if(input.version!==digest([access.trip.financeVersion ?? 'initial',payer,recipient])) throw new ApiError(409,'balance-changed');
            for(const party of parties){
              if((await tx.get(activeFor(root,party))).size>=maxPending) throw new ApiError(409,'pending-limit');
            }
            tx.create(ref,{...payment,status:'pending',parties,payer,recipient,version,createdAt});
          } else {
            adjust(balances[currency],from,minorAmount);
            adjust(balances[currency],to,-minorAmount);
            tx.update(ledger,{balances});
            tx.create(root.collection('settlements').doc(version),{...payment,operationId:input.operationId,uid,createdAt,proposal:current!.version});
            tx.delete(ref);
          }
        }
      }
      // Two private, append-only indexes. Avoid reading other members'
      // activity to filter a history page, even for the owner.
      const eventId=String(9999999999999-createdAt).padStart(13,'0')+'_'+version;
      for(const party of parties){
        tx.create(root.collection('financeHistory').doc(party).collection('events').doc(eventId),{
          ...payment,id:eventId,actor:uid,action:input.action,createdAt,
        });
      }
      tx.update(root,{financeVersion:version});
      tx.create(receipt,{operationId:input.operationId,tripId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });
}
