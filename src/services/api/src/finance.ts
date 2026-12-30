import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, pageQuery } from '@tripmate/api-contract';
import { transferCase, fundBook, fundLines, fundTotals, type FundBook, financePermission, reconciliation, reconciliationEvent, settlement, tripParams } from '@tripmate/api-contract/journey';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement, digest, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { pageReader, type PageReader } from './page-reader.ts';
import { blocked, grantSnapshot, resolveTripAccess, tripPermissions } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';

type Access = NonNullable<Awaited<ReturnType<typeof resolveTripAccess>>>;
type Settlement = z.infer<typeof settlement>;
type Balances = Record<string, Record<string, number>>;

export function suggestTransfers(balances: Balances): Settlement[] {
  return Object.entries(balances).flatMap(([currency, table]) => {
    const initial=greedyTransfers(currency,table);
    const ids=Object.keys(table).filter(id=>table[id]!==0).sort();
    const count=ids.length;
    // Each balanced component with n people needs at least n−1 transfers.
    // Maximize the number of disjoint zero-sum components for small parties.
    // Keep the previous proposal on ties and bound CPU/memory for large groups.
    if(count<4 || count>14 || initial.length<=Math.ceil(count/2))return initial;
    const amounts=ids.map(id=>table[id]);
    if(!Number.isSafeInteger(amounts.reduce((s,x)=>s+Math.abs(x),0)) ||
       amounts.reduce((s,x)=>s+x,0)!==0)return initial;
    const size=1<<count, sums=new Float64Array(size), groups=new Uint8Array(size), last=new Uint8Array(size);
    for(let mask=1;mask<size;mask++){
      const bit=mask & -mask;
      sums[mask]=sums[mask^bit]+amounts[31-Math.clz32(bit)];
      let best=-1;
      for(let left=mask;left;left&=left-1){
        const child=mask^(left & -left);
        if(groups[child]>best){
          best=groups[child];
          last[mask]=31-Math.clz32(left & -left);
        }
      }
      groups[mask]=best+Number(!sums[mask]);
    }
    if(count-groups[size-1]>=initial.length)return initial;
    const compact:Settlement[]=[];
    let entries:[string,number][]=[];
    for(let mask=size-1;mask;){
      const i=last[mask];
      entries.push([ids[i],amounts[i]]);
      mask^=1<<i;
      if(!sums[mask]){
        compact.push(...greedyTransfers(currency,Object.fromEntries(entries)));
        entries=[];
      }
    }
    return compact;
  });
}

function greedyTransfers(currency:string,table:Record<string,number>):Settlement[]{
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
}

export function adjust(table: Record<string, number>, uid: string, delta: number) {
  const next = (table[uid] ?? 0) + delta;
  if (!Number.isSafeInteger(next)) throw new ApiError(422, 'expense-limit');
  if (next === 0) delete table[uid];
  else table[uid] = next;
}

// Budget targets and past spending can remain after settlement. Check each person
// and currency separately since the group balance normally sums to zero.
const clearAmounts = z.record(z.string(), z.literal(0));
const settledLedger = z.object({
  balances: z.record(z.string(), clearAmounts).optional(),
  deposits: clearAmounts.optional(),
  fund: fundBook.refine(book => fundLines(book).every(line => line.left === 0)).optional(),
});

export async function requireSettledTrip(tx: Transaction, root: FirebaseFirestore.DocumentReference) {
  // Use the deletion transaction on every retry. A pending or disputed transfer
  // can survive a recalculation, even after the ledger itself reaches zero.
  const [ledger, pending] = await Promise.all([
    tx.get(root.collection('financial').doc('current')),
    tx.get(root.collection('pendingTransfers').select().limit(1)),
  ]);
  if (!pending.empty || (ledger.exists && !settledLedger.safeParse(ledger.data()).success)) {
    throw new ApiError(409, 'trip-finance-open');
  }
}

export function twoParty() {
  // The one-sided ledger exists solely for replaying legacy demo fixtures.
  // A missing or stale environment flag must never re-enable it on a server.
  return !financeDemo() || process.env.TRIPMATE_TWO_PARTY_FINANCE === 'on';
}

export function financeDemo() {
  return process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation' &&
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

// Read only grants for the currently visible roster page. A revoked and
// re-invited member must not inherit the old badge.
export async function rosterManagers(reader:PageReader, store:Firestore, tripId:string, access:Access,
  members:{uid:string;grant:string}[]){
  if(!twoParty())return new Set<string>();
  const refs=members.map(row=>store.doc('beta2Trips/'+tripId+'/financeGrants/'+row.uid));
  const checks=reader.checks;
  const docs=checks?await Promise.all(refs.map(ref=>checks.optional(ref))):refs.length?await reader.getAll(...refs):[];
  const active=new Set([access.ownerUid]);
  docs.forEach((doc,i)=>{
    const {uid,grant}=members[i];
    if(doc && permission(access,uid,grant,doc).manage)active.add(uid);
  });
  return active;
}

// Never reuse these snapshots across requests or transaction retries.
export function scopedFinanceReads() {
  return twoParty() && process.env.TRIPMATE_SCOPED_FINANCE_READS !== 'off';
}
export function financeReader(tx: Transaction): PageReader {
  return scopedFinanceReads() ? pageReader(tx) : tx;
}

export async function canManageFinance(store: Firestore, tx: PageReader, tripId: string, uid: string, access: Access) {
  if (!twoParty()) return tripPermissions.editPlan(access.role);
  if (access.role === 'OWNER') return true;
  if (!tripPermissions.contribute(access.role) || !access.grantVersion) return false;
  const snapshot = await tx.get(store.doc('beta2Trips/'+tripId+'/financeGrants/'+uid));
  return permission(access,uid,access.grantVersion,snapshot).manage;
}

function matches(a: Settlement, b: Settlement) {
  return a.from === b.from && a.to === b.to && a.currency === b.currency && a.minorAmount === b.minorAmount;
}

export function fundState(raw:unknown){
  const book=fundBook.parse(raw??{target:0,accounts:[]});
  if(fundLines(book).filter(line=>line.left>0).length>20 || fundLines(book).some(line=>line.left<0) || Object.values(fundTotals(book)).some(n=>!Number.isSafeInteger(n)))
    throw new ApiError(409,'fund-conflict');
  return book;
}

export function changeFund(book:FundBook,person:string,amount:number,direction:'contribute'|'return'){
  if(amount>1_000_000_000) throw new ApiError(422,'expense-limit');
  const previous=book.accounts.find(row=>row.uid===person)??{uid:person,incoming:0,spent:0,returned:0};
  const change=direction==='contribute'?{incoming:previous.incoming+amount}:{returned:previous.returned+amount};
  if(!book.accounts.some(row=>row.uid===person) && book.accounts.length>=100)throw new ApiError(409,'fund-conflict');
  return fundState({...book,accounts:[...book.accounts.filter(row=>row.uid!==person),{...previous,...change}]});
}

export const maxPending = 40;
export function activeFor(root: FirebaseFirestore.DocumentReference, uid: string) {
  return root.collection('pendingTransfers').where('parties','array-contains',uid).limit(maxPending);
}

// Proposals need the count, and for a fund return only the fields
// required to reject a second pending return to the same recipient.
export function capacityFor(root: FirebaseFirestore.DocumentReference, uid: string, checkReturn: boolean) {
  const query = activeFor(root,uid);
  if (!scopedFinanceReads()) return query;
  return checkReturn ? query.select('fund','to') : query.select();
}

// Missing revisions are the pre-upgrade ledger. Fund contributions and
// returns use their own permission checks and are not expense splits.
export function chargeVersion(payment:Settlement & {fund?:string},versions?:Record<string,string>){
  if(payment.fund)return 'initial';
  const pair=[payment.from,payment.to].map(uid=>versions?.[writeKey(uid,payment.currency)]??'initial');
  return pair.every(value=>value==='initial')?'initial':digest(pair);
}
// All three reads depend on the authorized roster, not the ledger contents.
// Start them in the same round as the accounts and ledgers. The transaction's
// reader coalesces the caller's own finance grant with the other grants.
export async function financeContext(root: FirebaseFirestore.DocumentReference, tx: Transaction, reader: PageReader,
  uid: string, grants: Map<string,string>) {
  const people = [...grants.keys()];
  const [grantDocs, pendingRows, history] = await Promise.all([
    people.length ? reader.getAll(...people.map(id=>root.collection('financeGrants').doc(id))) : [],
    tx.get(activeFor(root,uid)),
    people.length ? undefined : tx.get(root.collection('financeHistory').doc(uid).collection('events').select().limit(1)),
  ]);
  return { grantDocs, pendingRows, hasHistory: history?.empty === false };
}

export async function financeOverview(store: Firestore, context: Awaited<ReturnType<typeof financeContext>>, reader: PageReader,
  uid: string, access: Access, grants: Map<string,string>, split: (Settlement & {proposalVersion?: string})[],
  raw?:unknown,versions?:Record<string,string>) {
  const {grantDocs, pendingRows, hasHistory} = context;
  const version = access.trip.financeVersion ?? 'initial';
  const roles = grantDocs.map(doc=>permission(access,doc.id,grants.get(doc.id)!,doc));
  const permissions = access.role==='OWNER'?roles:undefined;
  const managers=[access.ownerUid,...roles.filter(person=>person.manage).map(person=>person.uid)];
  const book=fundState(raw);
  const key = (id:string) => id === access.ownerUid || grants.has(id) ? membership(access,id,grants.get(id)) : null;
  const others = new Set([...split.filter(item=>item.from===uid),...pendingRows.docs.map(doc=>settlement.parse(doc.data()))]
    .map(item=>item.from===uid ? item.to : item.from).filter(id=>key(id) && uid!==access.ownerUid && id!==access.ownerUid));
  const unavailable = new Set<string>();
  await Promise.all([...others].map(async id=>{if(await blocked(store,reader,uid,id)) unavailable.add(id);}));
  for (const item of split) {
    if (item.from === uid && key(item.to) && !unavailable.has(item.to)) {
      item.proposalVersion = digest([version,key(uid),key(item.to)]);
    }
  }
  const pending = pendingRows.docs.filter(doc=>!doc.get('personal')).map(doc=>{
    const row = doc.data();
    const payment = transferCase.parse(row);
    const valid = key(payment.from) === row.payer && key(payment.to) === row.recipient &&
      !unavailable.has(payment.from) && !unavailable.has(payment.to);
    const manager=payment.fund==='return'?payment.from:payment.to;
    const expected=manager===access.ownerUid?membership(access,manager):roles.find(person=>person.manage && person.uid===manager)?.expected;
    const ready=payment.fund ? payment.currency===(book.currency??'VND') && !!expected && row.managerVersion===expected &&
      (payment.fund==='contribute'||fundLines(book).some(line=>line.uid===payment.to && line.left>=payment.minorAmount))
      : (row.chargeVersion??'initial')===chargeVersion(payment,versions) && split.some(item=>matches(payment,item));
    return { ...payment, id:doc.id, version:row.version, status:row.status,
      canDispute:valid && row.status==='pending', confirmable:valid && row.status === 'pending' && ready };
  });
  const fund={...fundTotals(book),target:book.target,managers,currency:book.currency??'VND',
    currencyLocked:!!raw || pendingRows.docs.some(doc=>!!doc.get('fund')),accounts:book.accounts.filter(row=>!!key(row.uid))};
  return { version, permissions, pending, hasHistory, fund };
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
      const reader=financeReader(tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role)) throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'reconcile',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent)) return;
      const version=writeKey(uid,input.operationId);
      const createdAt=Date.now();
      const id=input.action==='propose' ? digest([input.from,input.to,input.currency,...(input.fund?[input.fund]:[])]) : input.id;
      const ref=root.collection('pendingTransfers').doc(id);
      const current=(await tx.get(ref)).data();
      if(current?.personal)throw new ApiError(409,'conflict');
      if(input.action==='propose' ? !!current : !current || current.version!==input.version) throw new ApiError(409,'conflict');
      const payment=transferCase.parse(input.action==='propose' ? input : current);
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
        const other=await resolveTripAccess(store,reader,otherId,tripId);
        if(!other || !tripPermissions.contribute(other.role) || await blocked(store,reader,from,to)) throw new ApiError(403,'role-denied');
        const payer=membership(access,from,(payerActs ? access : other).grantVersion);
        const recipient=membership(access,to,(payerActs ? other : access).grantVersion);
        if(current && (current.payer!==payer || current.recipient!==recipient)) throw new ApiError(409,'conflict');
        if(input.action==='dispute') {
          tx.update(ref,{status:'disputed',version});
        } else {
          const ledger=root.collection('financial').doc('current');
          const data=(await tx.get(ledger)).data();
          const basis=chargeVersion(payment,data?.chargeRevisions);
          if(current && (current.chargeVersion??'initial')!==basis)throw new ApiError(409,'balance-changed');
          const balances:Balances=data?.balances ?? {};
          const revision=access.trip.financeVersion ?? 'initial';
          let updated:FundBook|undefined;
          let managerVersion:string|undefined;
          if(payment.fund){
            if(currency!==(data?.fund?.currency??'VND'))throw new ApiError(422,'invalid-currency-amount');
            if(input.action==='propose' && access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
            const manager=payment.fund==='contribute'?to:from;
            const role=manager===uid?access:other;
            if(role.role==='OWNER')managerVersion=membership(role,manager);
            else if(role.grantVersion){
              const grant=permission(role,manager,role.grantVersion,await tx.get(root.collection('financeGrants').doc(manager)));
              if(grant.manage)managerVersion=grant.expected;
            }
            if(!managerVersion)throw new ApiError(403,'role-denied');
            if(current && current.managerVersion!==managerVersion)throw new ApiError(409,'conflict');
            updated=changeFund(fundState(data?.fund),manager===to?from:to,minorAmount,payment.fund);
          }else if(!suggestTransfers(balances).some(item=>matches(payment,item))) throw new ApiError(409,'balance-changed');
          if(input.action==='propose'){
            if(input.version!==(payment.fund?revision:digest([revision,payer,recipient]))) throw new ApiError(409,'balance-changed');
            for(const party of parties){
              const checkReturn=payment.fund==='return' && party===to;
              const active=await tx.get(capacityFor(root,party,checkReturn));
              if(checkReturn && active.docs.some(doc=>doc.get('fund')==='return' && doc.get('to')===to))
                throw new ApiError(409,'conflict');
              if(active.size>=maxPending) throw new ApiError(409,'pending-limit');
            }
            tx.create(ref,{...payment,chargeVersion:basis,status:'pending',parties,payer,recipient,version,createdAt,...(managerVersion&&{managerVersion})});
          } else if(updated){
            tx.set(ledger,{fund:updated},{mergeFields:['fund']});
            tx.create(root.collection('fundEvents').doc(version),{...payment,uid,createdAt,proposal:current!.version});
            tx.delete(ref);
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
