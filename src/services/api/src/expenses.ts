import {checkTripSize} from './trip-size.ts';
import {registerOwnCases} from './personal-balance.ts';
import { createRoute, z } from '@hono/zod-openapi';
import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { bearer, entityId, operationId, operationReceipt, pageQuery } from '@tripmate/api-contract';
import { sharedSpending,prepBook,categoryPlan, limitInput, type CategoryPlan, debitFund, fundInput, allocateExpense, refundAllocation, plannedExpense, refundable, type Outstanding, equalExpenseShares, budget, currencyDigits, fitsCurrency, expense, expenseInput, expensesOverview, settlement, tripParams } from '@tripmate/api-contract/journey';
import { pageOf } from '@tripmate/api-contract/social';
import { ledgerSnapshot } from '@tripmate/api-contract/journey';
import { acknowledgement, digest, exportEntry, writeKey } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, jsonBody, responses, type ApiScope } from './http.ts';
import { preparationEnabled,offlineGrant, blockRefs, resolveTripAccess, tripPermissions, grantSnapshot } from './trip-access.ts';
import { checkReceipt, receiptRef } from './trips.ts';
import { prepareRevision } from './trip-write.ts';

import type { BatchReader } from './page-reader.ts';
import { listReader } from './list-reader.ts';
import { scopedFinanceReads, financeReader, financeDemo, fundState, adjust, canManageFinance, financeContext, financeOverview, registerFinance, suggestTransfers, twoParty } from './finance.ts';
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
  if (value.refundOf) direction=direction===1?-1:1;
  adjust(total, value.currency, amount * direction);
  if (value.visibility === 'private') return;
  const table = balances[value.currency] ??= {};
  if(value.allocation){
    const lines=allocateExpense(amount,value.allocation);
    if(!lines)throw new ApiError(422,'invalid-allocation');
    for(const item of lines.paid)adjust(table,item.uid,item.minorAmount*direction);
    for(const item of lines.shares)adjust(table,item.uid,-item.minorAmount*direction);
    return;
  }
  adjust(table, value.payerUid!, amount * direction);
  for (const share of equalExpenseShares(amount, value.splitWith)) {
    adjust(table, share.uid, -share.minorAmount * direction);
  }
}

export async function participants(store: Firestore, tx: Transaction, tripId: string, ownerUid: string, versions?: Map<string,string>, reader: BatchReader = tx) {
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
  const checks=reader.checks;
  const blocks = checks ? await Promise.all(pairs.flat().map(ref=>checks.optional(ref))) : await reader.getAll(...pairs.flat());
  const blocked = new Set(blocks.flatMap(doc => doc?.exists ? [doc.ref.path] : []));
  const active = candidates.filter((_, index) => !pairs[index].some(ref => blocked.has(ref.path)));
  for (const item of active) versions?.set(item.id,grantSnapshot(item.updateTime)!);
  return [ownerUid, ...active.map(item => item.id)];
}

function expenseCollection(store: Firestore, tripId: string, uid: string, privateEntry: boolean) {
  return store.collection(privateEntry ? `beta2Trips/${tripId}/expensePrivate/${uid}/items` : `beta2Trips/${tripId}/expenses`);
}

// All three routes read the same ledger in this transaction. The query
// is deliberately limited to the shared collection. Never inspect a
// personal booking to decide if a payment in the group might be repeated.
async function checkActivityPayment(tx:Transaction,rows:FirebaseFirestore.CollectionReference,
  amount:number,currency:string,linked:string|undefined,confirmed?:true) {
  if(confirmed || !twoParty())return;
  const match=rows.where('originalAmount','==',amount).where('currency','==',currency);
  // For a linked purchase also consider a prior manually entered payment.
  // For unlinked purchases keep intentional repeated quick entries independent.
  if(linked){
    if(!(await tx.get(match.select().limit(1))).empty)throw new ApiError(409,'possible-activity-payment');
    return;
  }
  // An inequality on activityId needs an extra composite index. Use the
  // equality indexes instead, including for legacy rows without activityId.
  // Don't stop at the first manual payment: a linked one can follow it.
  const batchSize=32;
  const candidates=match.select('activityId').limit(batchSize);
  let page=await tx.get(candidates);
  for(;;){
    if(page.docs.some(row=>row.get('activityId')!=null))throw new ApiError(409,'possible-activity-payment');
    if(page.size<batchSize)return;
    page=await tx.get(candidates.startAfter(page.docs[page.size-1]));
  }
}

function selfManaged(row:FirebaseFirestore.DocumentData, uid:string) {
  return row.ownerUid === uid && (!twoParty() || !row.payerUid || row.payerUid === uid);
}

const actualTotals = z.record(z.string(), z.number().int()).catch(() => ({}));
const expenseReceipt = z.object({ id: entityId, operationId });

// Projection maintained in the same transaction as the ledger. A pre-existing
// book without a complete projection never implies zero spending by category.
type LedgerData=FirebaseFirestore.DocumentData|undefined;
export function categoryState(data:LedgerData):CategoryPlan {
  const actual=actualTotals.parse(data?.actual);
  const plan=categoryPlan.parse(data?.categories??{version:'initial',limits:[],totals:[]});
  if(!Object.keys(actual).length)return {...plan,totals:[]};
  if(!plan.totals)return plan;
  const check:Record<string,number>={};
  for(const line of plan.totals)adjust(check,line.currency,line.amount);
  if(Object.keys({...actual,...check}).some(key=>check[key]!==actual[key]))plan.totals=null;
  return plan;
}
export function updateCategories(data:LedgerData,version:string,before?:Expense,after?:Expense){
  const plan=categoryState(data);
  plan.version=version;
  if(plan.totals){
    for(const row of [before,after]){
      if(!row)continue;
      const {category,currency}=row;
      let line=plan.totals.find(item=>item.category===category && item.currency===currency);
      if(!line){line={category,currency,amount:0};plan.totals.push(line);}
      line.amount+=minor(row.originalAmount,currency)*(row===before?-1:1)*(row.refundOf?-1:1);
      if(line.amount<0 || !Number.isSafeInteger(line.amount)){
        plan.totals=null;
        break;
      }
    }
    if(plan.totals)plan.totals=plan.totals.filter(item=>item.amount>0);
  }
  return plan;
}

// A correction or refund can restore the original amount. Never revive an
// earlier approval just because the calculated transfer is equal again.
function chargeRevisions(data:LedgerData,version:string,...entries:Expense[]){
  const revisions:Record<string,string>={...data?.chargeRevisions};
  for(const row of entries){
    const payers=row.allocation?.paid.map(item=>item.uid)??[row.payerUid??row.ownerUid];
    for(const uid of new Set([...payers,...row.splitWith]))revisions[writeKey(uid,row.currency)]=version;
  }
  return revisions;
}

export function registerExpenses(scope: ApiScope) {
  const {app, db, member} = scope;
  registerFinance(scope);
  registerOwnCases(scope);
  app.openapi(createRoute({
    method:'put',path:'/v1/trips/{tripId}/finance/limits',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(limitInput)},responses:responses(acknowledgement,'Set a private or shared category limit'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const {tripId}=c.req.valid('param');
    const uid=c.get('actor').uid;
    const input=c.req.valid('json');
    const {category,limit,operationId}=input;
    const shared=input.visibility==='shared';
    const store=db();
    const root=store.doc('beta2Trips/'+tripId);
    await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role) || (shared && !await canManageFinance(store,tx,tripId,uid,access)))
        throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,operationId);
      const intent={type:'category-limit',tripId,...input};
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      const ledger=shared?root.collection('financial').doc('current'):root.collection('expensePrivate').doc(uid);
      const plan=categoryState((await tx.get(ledger)).data());
      if(input.version!==plan.version)throw new ApiError(409,'conflict');
      const id=writeKey(uid,operationId);
      const before=plan.limits.find(item=>item.category===category)?.limit??null;
      plan.limits=plan.limits.filter(item=>item.category!==category);
      if(limit)plan.limits.push({category,limit});
      plan.version=id;
      tx.set(ledger,{categories:plan},{mergeFields:['categories']});
      tx.create(ledger.collection('limitHistory').doc(id),{actor:uid,createdAt:Date.now(),category,before,limit});
      if(shared)tx.update(root,{financeVersion:id});
      tx.create(receipt,{tripId,operationId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });

  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/finance/fund',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(fundInput)},responses:responses(acknowledgement,'Set the group target or spend contributions in the fund currency (minor units)'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    const root=store.doc('beta2Trips/'+tripId);
    await store.runTransaction(async tx=>{
      const reader=financeReader(tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if(!access || !await canManageFinance(store,reader,tripId,uid,access))throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'fund',tripId,...input};
      if(intent.action==='spend')delete intent.distinctActivity;
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      if(input.version!==(access.trip.financeVersion??'initial'))throw new ApiError(409,'fund-conflict');
      const id=writeKey(uid,input.operationId);
      const ledger=root.collection('financial').doc('current');
      const data=(await tx.get(ledger)).data();
      const book=fundState(data?.fund);
      const currency=input.currency??'VND';
      // Never reinterpret an existing amount, including a legacy VND proposal
      // awaiting confirmation by another manager. The ledger and proposals
      // are read in the same transaction as the first currency choice.
      if(currency!==(book.currency??'VND')){
        if(input.action!=='target' || data?.fund ||
          !(await tx.get(root.collection('pendingTransfers').where('fund','==','contribute').select().limit(1))).empty)
          throw new ApiError(409,'fund-conflict');
      }
      const createdAt=Date.now();
      if(input.action==='target'){
        tx.set(ledger,{fund:{...book,currency,target:input.amount}},{mergeFields:['fund']});
      }else{
        const {amount,category,note,activityId,splitWith}=input;
        const roster=await participants(store,tx,tripId,access.ownerUid,undefined,reader);
        if(new Set(splitWith).size!==splitWith.length || !splitWith.every(id=>roster.includes(id)))throw new ApiError(422,'invalid-expense-members');
        if(activityId){
          const plan=(await tx.get(root.collection('plans').doc('current'))).data();
          if(!plan || plan.revision!==access.trip.revision || !plan.activities.some((stop:{id:string})=>stop.id===activityId))
            throw new ApiError(409,'conflict');
        }
        const originalAmount=amount/currencyFactor(currency);
        await checkActivityPayment(tx,root.collection('expenses'),originalAmount,currency,activityId,input.distinctActivity);
        const active=book.accounts.filter(line=>roster.includes(line.uid));
        const debit=debitFund({...book,accounts:active},amount);
        if(!debit || digest(input.paid)!==digest(debit.paid))throw new ApiError(409,'fund-conflict');
        debit.book.accounts.push(...book.accounts.filter(line=>!roster.includes(line.uid)));
        const row=expense.parse({id,version:1,createdAt,ownerUid:uid,visibility:'shared',currency,originalAmount,
          funded:true,note,category,splitWith,...(activityId&&{activityId}),allocation:{method:'equal',paid:debit.paid,
            weights:splitWith.map(uid=>({uid,minorAmount:1}))}});
        const actual=actualTotals.parse(data?.actual);
        const balances:Balances=data?.balances??{};
        applyExpense(balances,actual,row,1);
        const ref=root.collection('expenses').doc(id);
        tx.create(ref,row);
        tx.set(exportEntry(store,uid,'expenses',ref),{kind:'expenses',path:ref.path});
        tx.create(root.collection('unrefunded').doc(id),{amount,version:id,paid:debit.paid,shares:equalExpenseShares(amount,splitWith)});
        tx.set(ledger,{actual,balances,fund:debit.book,chargeRevisions:chargeRevisions(data,id,row),categories:updateCategories(data,id,undefined,row)},{mergeFields:['actual','balances','fund','categories','chargeRevisions']});
      }
      tx.create(root.collection('fundEvents').doc(id),{...input,actor:uid,createdAt});
      tx.update(root,{financeVersion:id});
      tx.create(receipt,{tripId,operationId:input.operationId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({ok:true as const},200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/finance/expenses/{expenseId}',middleware:[member] as const,security:bearer,
    request:{params:tripParams.extend({expenseId:entityId})},
    responses:responses(refundable,'Remaining refundable amount in minor currency units'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const {tripId,expenseId}=c.req.valid('param');
    const uid=c.get('actor').uid;
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !await canManageFinance(store,tx,tripId,uid,access))throw new ApiError(404,'unavailable');
      const document=await tx.get(store.doc('beta2Trips/'+tripId+'/unrefunded/'+expenseId));
      if(!document.exists)throw new ApiError(404,'unavailable');
      return refundable.parse(document.data());
    },{readOnly:true});
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/finance/expenses',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(plannedExpense)},
    responses:responses(expenseReceipt,'Post a shared split or an append-only refund'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const store=db();
    const root=store.doc('beta2Trips/'+tripId);
    const id=writeKey(uid,input.operationId);
    const ref=root.collection('expenses').doc(id);
    await store.runTransaction(async tx=>{
      const reader=financeReader(tx);
      const access=await resolveTripAccess(store,reader,uid,tripId);
      if(!access || !await canManageFinance(store,reader,tripId,uid,access))throw new ApiError(403,'role-denied');
      const receipt=receiptRef(store,uid,input.operationId);
      const intent={type:'finance-entry',tripId,...input};
      if(intent.kind==='purchase')delete intent.distinctActivity;
      if(checkReceipt((await tx.get(receipt)).data(),intent))return;
      if(access.trip.state!=='OPEN')throw new ApiError(403,'trip-closed');
      const ledger=root.collection('financial').doc('current');
      const data=(await tx.get(ledger)).data();
      const actual=actualTotals.parse(data?.actual);
      const balances:Balances=data?.balances??{};
      let row:Expense;
      const base={id,version:1,ownerUid:uid,visibility:'shared',createdAt:Date.now(),note:input.note};
      const remaining=root.collection('unrefunded').doc(input.kind!=='purchase'?input.sourceId:id);
      if(input.kind!=='purchase'){
        const [original,snapshot]=await tx.getAll(root.collection('expenses').doc(input.sourceId),remaining);
        const source=expense.safeParse(original.data());
        const prior=snapshot.data();
        if(!source.success || !source.data.allocation || source.data.refundOf || !prior)throw new ApiError(404,'unavailable');
        if(prior.version!==input.expected || input.minorAmount>prior.amount)throw new ApiError(409,'refund-limit');
        const applying=input.kind==='apply-deposit';
        const held=source.data.deposit==='held';
        if(applying && !held)throw new ApiError(409,'not-deposit');
        const refund=refundAllocation(prior as Outstanding,input.minorAmount);
        const {currency,category,activityId}=source.data;
        if(source.data.funded){
          const book=fundState(data?.fund);
          for(const line of refund.paid){
            const account=book.accounts.find(row=>row.uid===line.uid);
            if(!account || account.spent<line.minorAmount)throw new ApiError(409,'fund-conflict');
            account.spent-=line.minorAmount;
          }
          tx.update(ledger,{fund:fundState(book)});
        }
        row=expense.parse({...base,...(source.data.funded&&{funded:true}),currency,category,
          ...(held&&{deposit:applying?'applied':'returned',depositId:input.sourceId}),
          ...(!applying&&{refundOf:input.sourceId}),originalAmount:input.minorAmount/currencyFactor(currency),
          splitWith:refund.shares.map(line=>line.uid),...(activityId&&{activityId}),
          allocation:{method:'exact',paid:refund.paid,weights:refund.shares}});
        tx.set(remaining,{...refund.next,version:id});
        if(applying)tx.create(root.collection('unrefunded').doc(id),{
          amount:input.minorAmount,version:id,paid:refund.paid,shares:refund.shares,
        });
      }else{
        const {currency,originalAmount,allocation,category,activityId}=input;
        if(!fitsCurrency(originalAmount,currency))throw new ApiError(422,'invalid-currency-amount');
        const amount=minor(originalAmount,currency);
        const lines=allocateExpense(amount,allocation);
        if(!lines)throw new ApiError(422,'invalid-allocation');
        const roster=await participants(store,tx,tripId,access.ownerUid,undefined,reader);
        if(![...lines.paid,...lines.shares].every(item=>roster.includes(item.uid)))throw new ApiError(422,'invalid-expense-members');
        if(activityId){
          const plan=(await tx.get(root.collection('plans').doc('current'))).data();
          if(!plan || plan.revision!==access.trip.revision || !plan.activities.some((stop:{id:string})=>stop.id===activityId))
            throw new ApiError(409,'conflict');
        }
        await checkActivityPayment(tx,ref.parent,originalAmount,currency,activityId,input.distinctActivity);
        row=expense.parse({...base,...(input.deposit&&{deposit:'held'}),category,originalAmount,currency,allocation,splitWith:lines.shares.map(line=>line.uid),
          ...(activityId&&{activityId})});
        tx.create(remaining,{amount,version:id,...lines});
      }
      if(row.deposit){
        const deposits:Record<string,number>=data?.deposits??{};
        adjust(deposits,row.currency,(row.deposit==='held'?1:-1)*minor(row.originalAmount,row.currency));
        if((deposits[row.currency]??0)<0)throw new ApiError(409,'conflict');
        tx.set(ledger,{deposits},{mergeFields:['deposits']});
      }
      if(!row.deposit || row.deposit==='applied'){
        applyExpense(balances,actual,row,1);
        tx.set(ledger,{actual,balances,chargeRevisions:chargeRevisions(data,id,row),categories:updateCategories(data,id,undefined,row)},{mergeFields:['actual','balances','categories','chargeRevisions']});
      }else{
        // Held and returned deposits add a ledger row without changing spend.
        // Invalidate old page cursors and report snapshots for these rows too.
        tx.set(ledger,{categories:updateCategories(data,id)},{mergeFields:['categories']});
      }
      tx.create(ref,row);
      tx.set(exportEntry(store,uid,'expenses',ref),{kind:'expenses',path:ref.path});
      tx.update(root,{financeVersion:id});
      tx.create(receipt,{tripId,id,operationId:input.operationId,status:'confirmed',digest:digest(intent)});
    });
    return c.json({id,operationId:input.operationId},200);
  });

  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/expenses/shared-summary',middleware:[member] as const,security:bearer,
    request:{params:tripParams},responses:responses(sharedSpending,'Current shared totals and limits only, without people or private ledger'),
  }),async c=>{
    const {tripId}=c.req.valid('param'),uid=c.get('actor').uid,store=db();
    const summary=await store.runTransaction(async tx=>{
      const access=await resolveTripAccess(store,tx,uid,tripId);
      if(!access || !tripPermissions.contribute(access.role) || !twoParty())throw new ApiError(404,'unavailable');
      const row=(await tx.get(store.doc('beta2Trips/'+tripId+'/financial/current'))).data();
      return sharedSpending.parse({revision:access.trip.revision,budget:row?.budget??null,
        sharedActual:actualTotals.parse(row?.actual),plan:categoryState(row)});
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(summary,200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/expenses/overview', middleware: [member] as const, security: bearer,
    request: { params: tripParams },
    responses: responses(expensesOverview, 'Planned budget, actual totals and group transfers'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const store = db();
    const result = await store.runTransaction(async tx => {
      const reader = scopedFinanceReads() ? listReader(store,tx) : tx;
      const access = await resolveTripAccess(store, reader, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
      const versions = new Map<string,string>();
      const team = await participants(store, tx, tripId, access.ownerUid,versions,reader);
      const root = store.doc('beta2Trips/'+tripId);
      const [[ledger, own, ...profiles], canManage, context] = await Promise.all([
        reader.getAll(
          root.collection('financial').doc('current'),
          root.collection('expensePrivate').doc(uid),
          ...team.map(memberUid => store.doc(`beta2Accounts/${memberUid}`)),
        ),
        canManageFinance(store,reader,tripId,uid,access),
        twoParty() ? financeContext(root,tx,reader,uid,versions) : undefined,
      ]);
      const row = ledger.data();
      const actual = actualTotals.parse(row?.actual);
      for (const [currency, value] of Object.entries(actualTotals.parse(own.data()?.actual))) adjust(actual, currency, value);
      // Historical balances outlive grants. Never add former debtors to new splits
      // or look up their current profiles. Only parties and managers see those rows.
      const active = new Set(team);
      const split = suggestTransfers(row?.balances ?? {}).filter(({ from, to }) =>
        (active.has(from) && active.has(to)) || canManage || uid === from || uid === to);
      const finance = context ? await financeOverview(store,context,reader,uid,access,versions,split,row?.fund,row?.chargeRevisions) : undefined;
      const inactive = [...new Set([...split,...(finance?.pending ?? [])].flatMap(item => [item.from, item.to]))]
        .filter(id => !active.has(id));
      // Only the owner may distinguish an active viewer from another historic
      // participant here. Never fetch names or expose a blocked grant.
      const former = await Promise.all(inactive.map(async id => ({
        uid:id,code:writeKey(tripId,id).slice(0,6),
        ...(access.role==='OWNER' && (await resolveTripAccess(store,reader,id,tripId))?.role==='VIEWER' && {viewer:true as const}),
      })));
      return {
        budget: row?.budget ?? null,
        actual, sharedActual: actualTotals.parse(row?.actual), privateActual: actualTotals.parse(own.data()?.actual),
        split, ...(former.length && { former }),
        members: team.map((memberUid, index) => ({ uid: memberUid, name: profiles[index].data()?.displayName ?? 'Thành viên' })),
        canManage, finance:finance && {...finance,deposits:row?.deposits??{},categories:{shared:categoryState(row),private:categoryState(own.data())}},
      };
    }, { readOnly: true });
    return c.json(expensesOverview.parse(result), 200);
  });
  app.openapi(createRoute({
    method: 'get', path: '/v1/trips/{tripId}/expenses', middleware: [member] as const, security: bearer,
    request: { params: tripParams, query: pageQuery.extend({ visibility: z.enum(['shared', 'private']).optional(),
      snapshot:z.literal('1').optional(), known:entityId.optional() }) },
    responses: responses(pageOf(expense).extend({ledger:ledgerSnapshot.optional(),unchanged:z.literal(true).optional()}),
      'Common or personal ledger. With snapshot=1, read totals with the page. A matching known version returns unchanged instead of rows.'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { tripId } = c.req.valid('param');
    const { cursor, visibility='shared', snapshot, known } = c.req.valid('query');
    if(known && (!snapshot || cursor))throw new ApiError(422,'invalid-input');
    const store = db();
    const page = await store.runTransaction(async tx => {
      const access = await resolveTripAccess(store, tx, uid, tripId);
      if (!access || !tripPermissions.contribute(access.role)) throw new ApiError(404, 'unavailable');
      // A scope has its own version. Checking a report needs neither the
      // other ledger nor any participant profiles. Authorize even on a hit.
      const items=expenseCollection(store, tripId, uid, visibility==='private');
      const root=store.doc('beta2Trips/'+tripId);
      const readLedger=async()=>{
        if(!snapshot || !twoParty())return;
        const ref=visibility==='private'?root.collection('expensePrivate').doc(uid):root.collection('financial').doc('current');
        const row=(await tx.get(ref)).data();
        return ledgerSnapshot.parse({visibility,actual:actualTotals.parse(row?.actual),plan:categoryState(row)});
      };
      const rows=()=>readPage(items,cursor,undefined,tx);
      const [ledger,first]=await Promise.all([readLedger(),known?undefined:rows()]);
      if(ledger && known===ledger.plan.version)return {items:[],nextCursor:null,unchanged:true as const,ledger};
      const result=first??await rows();
      return {items:result.rows.map(row=>expense.parse({...row.data(),id:row.id})),nextCursor:result.nextCursor,...(ledger && {ledger})};
    }, { readOnly: true });
    c.header('Cache-Control','private, no-store');
    return c.json(page,200);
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
      if (!row || row.allocation || row.visibility !== visibility || (!selfManaged(row,uid) &&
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
    // Only the itinerary revision may be refreshed on an explicit resubmit.
    // Keep the immutable expense payload and grant in the replay identity.
    const fingerprint = { type: 'expense', tripId, ...input, ...(input.offlineGrant && {baseRevision:0}) };
    // Acknowledgement changes admission, never the payment or its replay key.
    // Offline retries must still find a receipt after an interrupted response.
    delete fingerprint.separatePayment;
    delete fingerprint.distinctActivity;
    await store.runTransaction(async tx => {
      const reader = financeReader(tx);
      const access = await resolveTripAccess(store, reader, uid, tripId);
      if (!access || access.role === 'VIEWER') throw new ApiError(403, 'role-denied');
      const receipt = receiptRef(store, uid, input.operationId);
      if(input.offlineGrant && input.offlineGrant!==offlineGrant(access,uid,tripId))throw new ApiError(403,'membership-changed');
      if (checkReceipt((await tx.get(receipt)).data(), fingerprint)) return;
      if (access.trip.state === 'CLOSED') throw new ApiError(403, 'trip-closed');
      if(input.offlineGrant && input.baseRevision!==access.trip.revision)throw new ApiError(409,'conflict',{currentRevision:access.trip.revision});
      // Keep existing receipts replayable and legacy ledger rows reversible.
      if (!fitsCurrency(input.originalAmount,input.currency)) throw new ApiError(422,'invalid-currency-amount');
      const isPrivate = input.visibility === 'private';
      const ref = expenseCollection(store, tripId, uid, isPrivate).doc(id);
      const totalRef = store.doc(isPrivate ? `beta2Trips/${tripId}/expensePrivate/${uid}` : `beta2Trips/${tripId}/financial/current`);
      const preparation=input.booking?store.doc('beta2Trips/'+tripId+'/preparations/'+uid):null;
      const [expenseDoc, accounting, booking] = await tx.getAll(ref, totalRef, ...(preparation ? [preparation] : []));
      const previous = expenseDoc.data();
      const personal=booking?prepBook.safeParse(booking.data()).data:undefined;
      if(input.booking){
        if(!preparationEnabled() || !isPrivate || !input.independentPrivate || process.env.TRIPMATE_PRIVATE_ENTRY_VERSION==='off')
          throw new ApiError(403,'role-denied');
        const entry=personal?.items.find(item=>item.id===input.booking!.id);
        const plan=entry?.reservation;
        if(input.baseRevision!==access.trip.revision || !personal || personal.version!==input.booking.version ||
          previous || !entry || entry.recordedExpense || !plan || !['booked','confirmed'].includes(plan.state) ||
          !plan.amounts || plan.amounts.currency!==input.currency || plan.amounts.total!==input.originalAmount)
          throw new ApiError(409,'conflict');
        // The personal booking points to its receipt. No booking data is copied into the ledger.
        entry.recordedExpense=id;
        personal.version=id;
      }
      if(isPrivate && !input.expenseId && !input.separatePayment && preparationEnabled() &&
        (accounting.data()?.actual?.[input.currency]??0)>=input.originalAmount){
        // Serialize competing private writes through the same per-user total.
        // Match both entry orders. Two unrelated manual payments stay independent.
        const match=ref.parent.where('originalAmount','==',input.originalAmount).where('currency','==',input.currency);
        const candidates=input.booking?match:match.where('fromBooking','==',true);
        if(!(await tx.get(candidates.select().limit(1))).empty)throw new ApiError(409,'possible-booking-payment');
      }
      if (previous?.allocation) throw new ApiError(409,'adjustment-required');
      if (input.expenseId && (!previous || (!selfManaged(previous,uid) && !await canManageFinance(store,reader,tripId,uid,access)))) {
        throw new ApiError(404, 'unavailable');
      }
      if (previous && (input.expectedVersion ?? 1) !== (previous.version ?? 1)) {
        throw new ApiError(409,'conflict',{currentRevision:access.trip.revision});
      }
      const team = isPrivate ? [uid] : await participants(store, tx, tripId, access.ownerUid, undefined, reader);
      const payer = isPrivate ? uid : input.payerUid ?? previous?.payerUid ?? uid;
      const people = isPrivate ? [uid] : input.splitWith.length ? input.splitWith : team;
      if ((payer !== uid && !await canManageFinance(store,reader,tripId,uid,access)) ||
        ![payer, ...people].every(memberUid => team.includes(memberUid))) throw new ApiError(422, 'invalid-expense-members');
      if(!isPrivate && !input.expenseId)await checkActivityPayment(tx,ref.parent,input.originalAmount,input.currency,undefined,input.distinctActivity);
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
      if(preparation && personal){
        checkTripSize(preparation.path,personal,'private');
        tx.set(preparation,personal);
      }
      tx.set(ref, isPrivate && (input.booking || previous?.fromBooking===true) ? {...next,fromBooking:true} : next);
      tx.set(exportEntry(store, next.ownerUid, 'expenses', ref), { kind: 'expenses', path: ref.path });
      advance?.(twoParty() && input.visibility === 'shared' ? writeKey(uid,input.operationId) : undefined);
      const fields:FirebaseFirestore.DocumentData={actual:totals,...(!isPrivate && {balances})};
      if(!isPrivate)fields.chargeRevisions=chargeRevisions(accounting.data(),writeKey(uid,input.operationId),next,...(previous?[expense.parse({...previous,id})]:[]));
      if(twoParty() || (financeDemo() && accounting.data()?.categories)){
        fields.categories=updateCategories(accounting.data(),writeKey(uid,input.operationId),previous?expense.parse({...previous,id}):undefined,next);
      }
      tx.set(totalRef,fields,{mergeFields:Object.keys(fields)});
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
      if (row?.allocation) throw new ApiError(409,'adjustment-required');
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
      const fields:FirebaseFirestore.DocumentData={actual:totals,...(!privateEntry && {balances})};
      if(!privateEntry)fields.chargeRevisions=chargeRevisions(ledger.data(),writeKey(uid,input.operationId),expense.parse({...row,id:expenseId}));
      if(twoParty() || (financeDemo() && ledger.data()?.categories)){
        fields.categories=updateCategories(ledger.data(),writeKey(uid,input.operationId),expense.parse({...row,id:expenseId}));
      }
      tx.update(totalRef,fields);
      advance?.(twoParty() && input.visibility === 'shared' ? writeKey(uid,input.operationId) : undefined);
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
      advance(twoParty() ? writeKey(uid,input.operationId) : undefined);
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
