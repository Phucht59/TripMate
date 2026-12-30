import {afterEach,expect,it,vi} from 'vitest';
import {OpenAPIHono} from '@hono/zod-openapi';
import type {DecodedIdToken} from 'firebase-admin/auth';
import type {Firestore} from 'firebase-admin/firestore';
import {digest,writeKey} from '../src/accounts.ts';
import {registerExpenses} from '../src/expenses.ts';
import {registerInvites} from '../src/invites.ts';
import {ApiError,type ApiEnv,type ApiScope} from '../src/http.ts';

const trip='beta2Trips/holiday', path='/v1/trips/holiday/expenses';
const manager=trip+'/financeGrants/editor';
const operationId='a'.repeat(20);
const fields={category:'Khác',note:'',currency:'VND',originalAmount:5000};

// Exercise the actual routes with local references. A query has no standalone
// get() so an expense page cannot silently escape its authorization snapshot.
class Ref {
  constructor(readonly path:string) {}
  doc(id:string){return new Ref(this.path+'/'+id)}
  collection(id:string){return this.doc(id)}
  where(){return this}
  limit(){return this}
  orderBy(){return this}
  select(){return this}
}

function fixture(uid='editor'){
  vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE','on');
  vi.stubEnv('TRIPMATE_SCOPED_FINANCE_READS','on');
  const rows=new Map<string,object>([
    [trip,{state:'OPEN',ownerUid:'owner',revision:1,title:'Trip',destination:'',timezone:'UTC',startDate:null,endDate:null}],
    [trip+'/plans/current',{revision:1,activities:[]}],
    [trip+'/grants/editor',{state:'ACTIVE',role:'EDITOR'}],
    [trip+'/grants/guest',{state:'ACTIVE',role:'COMPANION'}],
    [manager,{membership:digest(['owner',0,'editor','1_0']),manage:true}],
  ]);
  const batches:string[][]=[], queries:string[]=[], writes:string[]=[];
  const snapshot=(ref:Ref)=>({
    ref,id:ref.path.split('/').at(-1),exists:rows.has(ref.path),
    data:()=>structuredClone(rows.get(ref.path)),updateTime:{seconds:1,nanoseconds:0},
  });
  const save=(ref:Ref,value:object)=>{writes.push(ref.path);rows.set(ref.path,value)};
  const tx={
    async getAll(...refs:Ref[]){batches.push(refs.map(ref=>ref.path));return refs.map(snapshot)},
    async get(ref:Ref){
      if(ref.path.split('/').length%2===0)return (await tx.getAll(ref))[0];
      queries.push(ref.path);
      const docs=[...rows.keys()].filter(key=>key.slice(0,key.lastIndexOf('/'))===ref.path).map(key=>snapshot(new Ref(key)));
      return {docs,size:docs.length,empty:docs.length===0};
    },
    create:save,set:save,update:(ref:Ref,value:object)=>save(ref,{...rows.get(ref.path),...value}),
  };
  const store={
    doc:(path:string)=>new Ref(path),collection:(path:string)=>new Ref(path),
    runTransaction:(run:(transaction:typeof tx)=>unknown)=>run(tx),
  } as unknown as Firestore;
  const app=new OpenAPIHono<ApiEnv>();
  const member:ApiScope['member']=async(c,next)=>{c.set('actor',{uid} as DecodedIdToken);await next()};
  app.onError((error,c)=>{
    if(error instanceof ApiError)return c.json({code:error.code},error.status);
    throw error;
  });
  const scope = {app,db:()=>store,member,browse:member,activeIdentity:member,verified:member};
  registerExpenses(scope);
  registerInvites(scope);
  const post=(input:object)=>app.request(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  return {app,rows,batches,queries,writes,post};
}

afterEach(()=>{vi.unstubAllEnvs()});

it('batches roster checks before names and refreshes hidden people, chat and fund badges on every open', async () => {
  vi.stubEnv('TRIPMATE_MEMBER_PRECONDITIONS','on');
  const {app,rows,batches,queries}=fixture('owner');
  const roster='/v1/trips/holiday/members';
  const chat='beta2Threads/'+writeKey('owner','trip-chat:holiday');
  const block='beta2Accounts/guest/blocks/owner';
  rows.set(chat,{startedBy:'owner',tripId:'holiday',people:['owner','editor']});
  rows.set(block,{});
  const first=await app.request(roster);
  expect(first.status).toBe(200);
  expect(await first.json()).toMatchObject({items:[
    {uid:'owner',managesFund:true},
    {uid:'editor',managesFund:true,chatVersion:'1_0',grantVersion:'1_0'},
  ]});
  expect(queries).toEqual([trip+'/grants']);
  expect(batches).toHaveLength(3);
  expect(batches[1]).toEqual(expect.arrayContaining([chat,manager,block,'beta2Accounts/owner/blocks/guest']));
  expect(batches[2]).toEqual(['beta2Accounts/owner','beta2Accounts/editor']);
  expect(batches.flat()).not.toContain('beta2Accounts/guest');
  rows.delete(block);
  rows.delete(chat);
  rows.delete(manager);
  const next=await (await app.request(roster)).json();
  expect(next.items).toMatchObject([{uid:'owner'},{uid:'editor',chatVersion:null},{uid:'guest',chatVersion:null}]);
  expect(next.items[1]).not.toHaveProperty('managesFund');
  const visitor=fixture('guest');
  visitor.rows.set(trip+'/grants/guest',{state:'ACTIVE',role:'VIEWER'});
  expect((await visitor.app.request(roster)).status).toBe(404);
  expect(visitor.queries).toEqual([]);
});

it('ends a full roster at 20, reading no account data for a lookahead grant', async () => {
  const {app,rows,batches}=fixture('owner');
  const roster='/v1/trips/holiday/members';
  for(let n=0;n<17;n++)rows.set(trip+'/grants/mate'+String(n).padStart(2,'0'),{state:'ACTIVE',role:'COMPANION'});
  const full=await (await app.request(roster)).json();
  expect(full.items).toHaveLength(20);
  expect(full.nextCursor).toBeNull();
  rows.set(trip+'/grants/older',{state:'ACTIVE',role:'EDITOR'});
  const page=await (await app.request(roster)).json();
  expect(page.items).toEqual(full.items);
  expect(page.nextCursor).toBe('mate16');
  expect(batches.flat().some(path=>path.endsWith('/older'))).toBe(false);
});

it('loads both ledgers, active profiles and finance grants together, refreshing grants and blocks on the next request',async()=>{
  const {app,rows,batches,queries}=fixture();
  rows.set(trip+'/financial/current',{balances:{VND:{editor:-5000,guest:5000}}});
  const first=await app.request(path+'/overview');
  expect(first.status).toBe(200);
  expect(await first.json()).toMatchObject({canManage:true,split:[{proposalVersion:expect.any(String)}]});
  expect(batches).toHaveLength(5);
  expect(queries).toEqual([trip+'/grants',trip+'/pendingTransfers']);
  expect(batches.find(group=>group.includes(manager))).toEqual(expect.arrayContaining([
    trip+'/financeGrants/guest',trip+'/financial/current',trip+'/expensePrivate/editor','beta2Accounts/owner','beta2Accounts/guest',
  ]));
  expect(batches.flat().filter(key=>key===manager)).toHaveLength(1);
  rows.delete(manager);
  rows.set('beta2Accounts/guest/blocks/editor',{});
  const next=await (await app.request(path+'/overview')).json();
  expect(next.canManage).toBe(false);
  expect(next.finance.fund.managers).toEqual(['owner']);
  expect(next.split[0]).not.toHaveProperty('proposalVersion');
});

it('checks for prior events when the owner has no active contributors', async()=>{
  const {app,rows}=fixture('owner');
  rows.delete(trip+'/grants/editor');
  rows.delete(trip+'/grants/guest');
  rows.set(trip+'/financeHistory/owner/events/event',{});
  expect(await (await app.request(path+'/overview')).json()).toMatchObject({finance:{hasHistory:true}});
});

it.each(['private','shared'])('reads the %s page inside the membership transaction and rejects a subsequent viewer',async visibility=>{
  const {app,rows,queries}=fixture();
  const url=path+'?visibility='+visibility;
  const collection=trip+(visibility==='private'?'/expensePrivate/editor/items':'/expenses');
  rows.set(collection+'/sample',{...fields,ownerUid:'editor',visibility,splitWith:['editor'],createdAt:1});
  expect(await (await app.request(url)).json()).toMatchObject({items:[{id:'sample',visibility}]});
  rows.set(trip+'/grants/editor',{state:'ACTIVE',role:'VIEWER'});
  expect((await app.request(url)).status).toBe(404);
  expect(queries).toEqual([collection]);
});

it('reads management and block documents only once per shared correction and replays without a second debit',async()=>{
  const {post,rows,batches,writes}=fixture();
  const prior={...fields,visibility:'shared',splitWith:['guest'],payerUid:'owner'};
  rows.set(trip+'/expenses/item',{...prior,ownerUid:'owner',createdAt:1,version:1});
  rows.set(trip+'/financial/current',{actual:{VND:5000},balances:{VND:{owner:5000,guest:-5000}}});
  const edit={...prior,operationId,expenseId:'item',expectedVersion:1,baseRevision:1,originalAmount:6000};
  expect((await post(edit)).status).toBe(200);
  const refs=batches.flat();
  expect(refs.filter(key=>key===manager)).toHaveLength(1);
  expect(refs.filter(key=>key.includes('/blocks/'))).toHaveLength(4);
  const count=writes.length;
  expect((await post(edit)).status).toBe(200);
  expect((await post({...edit,originalAmount:7000})).status).toBe(409);
  expect(writes).toHaveLength(count);
  expect(rows.get(trip+'/financial/current')).toMatchObject({actual:{VND:6000},balances:{VND:{owner:6000,guest:-6000}}});
});

it('loads the private booking with its expense and total, retaining the original receipt on retry',async()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  vi.stubEnv('TRIPMATE_TEAM_IDEAS','on');
  vi.stubEnv('TRIPMATE_PREPARATION','on');
  vi.stubEnv('TRIPMATE_PRIVATE_ENTRY_VERSION','on');
  const {post,rows,batches,writes}=fixture();
  const prep=trip+'/preparations/editor',ledger=trip+'/expensePrivate/editor',id=writeKey('editor',operationId);
  rows.set(prep,{version:'first',items:[{id:'stay',kind:'booking',title:'Hotel',daysBefore:0,cancellation:null,zone:null,
    code:'',contact:'',note:'',done:false,reservation:{kind:'hotel',state:'booked',zone:'UTC',stopIds:[],manager:'',
      amounts:{currency:'VND',total:5000,deposit:0,refunded:0,installments:[]}}}]});
  const input={...fields,operationId,visibility:'private',baseRevision:1,independentPrivate:true,
    booking:{id:'stay',version:'first'},splitWith:[]};
  expect((await post(input)).status).toBe(200);
  expect(batches).toContainEqual([ledger+'/items/'+id,ledger,prep]);
  expect(rows.get(prep)).toMatchObject({items:[{recordedExpense:id}]});
  const count=writes.length;
  expect((await post(input)).status).toBe(200);
  expect(writes).toHaveLength(count);
});
