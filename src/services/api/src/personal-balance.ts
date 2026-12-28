import {createRoute,type z} from '@hono/zod-openapi';
import type {Firestore,Transaction} from 'firebase-admin/firestore';
import {bearer,pageQuery} from '@tripmate/api-contract';
import {fundLines,myBalance,myDecision,transferCase,tripParams} from '@tripmate/api-contract/journey';
import {acknowledgement,digest,writeKey} from './accounts.ts';
import {activeFor,adjust,capacityFor,chargeVersion,changeFund,fundState,maxPending,scopedFinanceReads,suggestTransfers,twoParty} from './finance.ts';
import {ApiError,jsonBody,responses,type ApiScope} from './http.ts';
import {pageReader,type PageReader} from './page-reader.ts';
import {blocked,grantSnapshot,resolveTripAccess,tripPermissions} from './trip-access.ts';
import {checkReceipt,receiptRef} from './trips.ts';

type Payment=z.infer<typeof transferCase>;
type Ledger=Record<string,Record<string,number>>;

export async function leftVoluntarily(store:Firestore,reader:PageReader,tripId:string,uid:string){
  if(!twoParty())return;
  const root=store.doc('beta2Trips/'+tripId);
  const [snapshot,permission]=await reader.getAll(root,root.collection('grants').doc(uid));
  const trip=snapshot.data(),grant=permission.data();
  if(!trip || !['OPEN','CLOSED'].includes(trip.state) || typeof trip.ownerUid!=='string' || trip.ownerUid===uid ||
    grant?.state!=='REVOKED' || grant.selfLeft!==true || !['EDITOR','COMPANION'].includes(grant.role) ||
    await blocked(store,reader,uid,trip.ownerUid))return;
  return {trip,former:true,key:grantSnapshot(permission.updateTime)!};
}

async function party(store:Firestore,reader:PageReader,tripId:string,uid:string){
  const access=await resolveTripAccess(store,reader,uid,tripId);
  if(!access)return leftVoluntarily(store,reader,tripId,uid);
  if(!tripPermissions.contribute(access.role))return;
  return {trip:access.trip,former:false,key:access.grantVersion??'owner'};
}

function transferId(payment:Payment){
  return digest([payment.from,payment.to,payment.currency,...(payment.fund?[payment.fund]:[])]);
}
function describe(tripId:string,uid:string,payment:Payment){
  const {minorAmount,currency,from,fund}=payment;
  return {direction:from===uid?'pay' as const:'receive' as const,minorAmount,currency,kind:fund??'balance' as const,
    code:digest([tripId,transferId(payment),minorAmount]).slice(0,10).toUpperCase()};
}

// Build the action from current server documents. No participant ID, raw trip
// data, split among third parties or narrative is returned to a former member.
async function ownCases(store:Firestore,tx:Transaction,tripId:string,uid:string,cursor?:string,decision=false){
  const reader=pageReader(tx);
  const me=await party(store,reader,tripId,uid);
  if(!me)throw new ApiError(404,'unavailable');
  const root=store.doc('beta2Trips/'+tripId);
  const ledger=root.collection('financial').doc('current');
  const lastRef=root.collection('personalReceipts').doc(uid);
  // The latest receipt is only displayed on GET. A decision still checks
  // its own receipt and the parties of the current page in this transaction.
  const refs=decision && scopedFinanceReads() ? [ledger] : [ledger,lastRef];
  const [snapshot,lastDoc]=await reader.getAll(...refs);
  const data=snapshot.data(),last=lastDoc?.data();
  const balances:Ledger=data?.balances??{};
  const book=fundState(data?.fund);
  const owner=me.trip.ownerUid as string;
  const options:Payment[]=suggestTransfers(balances).filter(item=>item.from===uid||item.to===uid);
  for(const line of fundLines(book)){
    if(line.left>0 && line.uid!==owner && (uid===owner || uid===line.uid)){
      options.push({from:owner,to:line.uid,currency:book.currency??'VND',minorAmount:Math.min(line.left,1_000_000_000),fund:'return'});
    }
  }
  const active=await tx.get(activeFor(root,uid));
  const candidates=new Map<string,Payment>();
  const old=new Map(active.docs.map(doc=>[doc.id,doc.data()]));
  for(const [id,row] of old)candidates.set(id,transferCase.parse(row));
  const amounts=new Map(options.map(item=>[transferId(item),item.minorAmount]));
  for(const item of options){
    const id=transferId(item);
    if(!candidates.has(id))candidates.set(id,item);
  }
  const resolve=async(id:string)=>{
    const other=await party(store,reader,tripId,id);
    if(!other || await blocked(store,reader,uid,id))return;
    return other;
  };
  const latest=last && (await resolve(last.other))?{...describe(tripId,uid,transferCase.parse(last)),createdAt:last.createdAt}:undefined;
  const project=async([id,payment]:[string,Payment])=>{
    const row=old.get(id);
    const sending=payment.from===uid;
    if(!sending && payment.to!==uid)return null;
    const other=await resolve(sending?payment.to:payment.from);
    if(!other || (!me.former&&!other.former&&!row?.personal))return null;
    const pair=digest([owner,me.trip.ownerEpoch??0,sending?me.key:other.key,sending?other.key:me.key]);
    const applicable=amounts.get(id)===payment.minorAmount;
    const basis=chargeVersion(payment,data?.chargeRevisions);
    const stale=row && ((row.chargeVersion??'initial')!==basis || !row.personal || row.pair!==pair || !applicable);
    const state=!row?'ready':row.status==='disputed'?'disputed':stale?'stale':'pending';
    const token=digest([uid,tripId,id,pair,row?.version??me.trip.financeVersion??'initial',state,payment.minorAmount]);
    return {payment,id,pair,row,basis,output:{...describe(tripId,uid,payment),state,token}};
  };
  // Keep pending transfers first and bind continuation to this account,
  // membership and ledger version. A changed ledger requires a fresh page.
  const ordered=[...candidates].sort(([a],[b])=>Number(old.has(b))-Number(old.has(a)) || (a<b?-1:a>b?1:0));
  const mark=(id:string)=>digest(['mine',tripId,uid,me.key,owner,me.trip.ownerEpoch??0,me.trip.financeVersion??'initial',id]);
  const index=cursor ? ordered.findIndex(([id])=>mark(id)===cursor) : -1;
  if(cursor && index===-1)throw new ApiError(409,'conflict');
  const size=20;
  const cases:NonNullable<Awaited<ReturnType<typeof project>>>[]=[];
  // Only advertise a next page if there is another authorized entry.
  for(let i=index+1;i<ordered.length && cases.length<=size;i+=size+1){
    const batch=await Promise.all(ordered.slice(i,i+size+1).map(project));
    cases.push(...batch.filter(row=>row!==null));
  }
  const more=cases.length>size;
  return {cases:cases.slice(0,size),root,ledger,book,balances,latest,more,active,
    nextCursor:more?mark(cases[size-1].id):undefined};
}

export function registerOwnCases({app,db,member}:ApiScope){
  app.openapi(createRoute({
    method:'get',path:'/v1/trips/{tripId}/finance/mine',middleware:[member] as const,security:bearer,
    request:{params:tripParams,query:pageQuery.strict()},responses:responses(myBalance,'Personal settlement cases without itinerary or roster'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const store=db();
    const result=await store.runTransaction(async tx=>{
      const {cases,latest,more,nextCursor}=await ownCases(store,tx,tripId,uid,c.req.valid('query').cursor);
      return myBalance.parse({items:cases.map(row=>row.output),last:latest,more,nextCursor});
    },{readOnly:true});
    c.header('Cache-Control','private, no-store');
    return c.json(result,200);
  });
  app.openapi(createRoute({
    method:'post',path:'/v1/trips/{tripId}/finance/mine',middleware:[member] as const,security:bearer,
    request:{params:tripParams,body:jsonBody(myDecision)},responses:responses(acknowledgement,'Resolve only my departure-related obligations'),
  }),async c=>{
    if(!twoParty())throw new ApiError(404,'unavailable');
    const uid=c.get('actor').uid;
    const {tripId}=c.req.valid('param');
    const input=c.req.valid('json');
    const {action,operationId}=input;
    const store=db();
    await store.runTransaction(async tx=>{
      const receipt=receiptRef(store,uid,operationId);
      const intent={type:'personal-balance',tripId,...input};
      const prior=(await tx.get(receipt)).data();
      if(prior){
        const reader=pageReader(tx);
        if(!await party(store,reader,tripId,uid))throw new ApiError(404,'unavailable');
        const replay=checkReceipt(prior,intent);
        if(replay){
          const scoped=scopedFinanceReads();
          const other=await party(store,scoped?reader:pageReader(tx),tripId,replay.counterparty);
          if(!other || await blocked(store,scoped?reader:tx,uid,replay.counterparty))
            throw new ApiError(404,'unavailable');
          return;
        }
      }
      const {root,ledger,book,balances,cases,active:mine}=await ownCases(store,tx,tripId,uid,input.cursor,true);
      const item=cases.find(entry=>entry.output.token===input.token);
      if(!item)throw new ApiError(409,'conflict');
      const {payment,id,row,output,pair,basis}=item;
      const {from,to,minorAmount,currency}=payment;
      if(from===to || uid!==(action==='propose'||action==='cancel'?from:to))throw new ApiError(403,'role-denied');
      const parties=[from,to];
      const ref=root.collection('pendingTransfers').doc(id);
      const version=writeKey(uid,operationId),createdAt=Date.now();
      if(action==='propose'){
        if(row || output.state!=='ready')throw new ApiError(409,'conflict');
        for(const person of parties){
          const checkReturn=payment.fund==='return' && person===to;
          const active=person===uid && scopedFinanceReads()?mine:await tx.get(capacityFor(root,person,checkReturn));
          if(active.size>=maxPending)throw new ApiError(409,'pending-limit');
          if(checkReturn && active.docs.some(doc=>doc.get('fund')==='return'&&doc.get('to')===to))
            throw new ApiError(409,'conflict');
        }
        tx.create(ref,{...payment,version,createdAt,parties,personal:true,pair,chargeVersion:basis,status:'pending'});
      }else{
        if(!row)throw new ApiError(409,'conflict');
        if(action==='cancel')tx.delete(ref);
        else if(output.state!=='pending')throw new ApiError(409,'conflict');
        else if(action==='dispute')tx.update(ref,{status:'disputed',version});
        else{
          if(payment.fund==='return'){
            const fund=changeFund(book,to,minorAmount,'return');
            tx.update(ledger,{fund});
            tx.create(root.collection('fundEvents').doc(version),{...payment,uid,createdAt,proposal:row.version});
          }else{
            if(payment.fund)throw new ApiError(409,'conflict');
            adjust(balances[currency],from,minorAmount);
            adjust(balances[currency],to,-minorAmount);
            tx.update(ledger,{balances});
            tx.create(root.collection('settlements').doc(version),{...payment,operationId,uid,createdAt,proposal:row.version});
          }
          tx.delete(ref);
          for(const person of parties)tx.set(root.collection('personalReceipts').doc(person),{
            ...payment,createdAt,other:person===from?to:from,
          });
        }
      }
      const eventId=String(9999999999999-createdAt).padStart(13,'0')+'_'+version;
      for(const person of parties)tx.create(root.collection('financeHistory').doc(person).collection('events').doc(eventId),{
        ...payment,id:eventId,actor:uid,action,createdAt,
      });
      tx.update(root,{financeVersion:version});
      tx.create(receipt,{operationId,tripId,status:'confirmed',digest:digest(intent),counterparty:uid===from?to:from});
    });
    return c.json({ok:true as const},200);
  });
}
