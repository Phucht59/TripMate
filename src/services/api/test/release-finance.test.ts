import {afterEach,expect,it,vi} from 'vitest';
import {twoParty,suggestTransfers} from '../src/finance.ts';
afterEach(()=>{vi.unstubAllEnvs()});
it('requires receipt by the other party outside a completely isolated legacy demo',()=>{
  vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE','off');
  vi.stubEnv('GCLOUD_PROJECT','tripmate-518b6');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST',undefined);
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST',undefined);
  expect(twoParty()).toBe(true);
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
  expect(twoParty()).toBe(true);
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  expect(twoParty()).toBe(false);
  vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE','on');
  expect(twoParty()).toBe(true);
});
it('groups matching debts without changing the ledger or mixing currencies',()=>{
  const balances={VND:{A:40000,B:10000,C:-80000,D:-40000,E:70000},USD:{B:37,C:-37}};
  const snapshot=structuredClone(balances);
  const plan=suggestTransfers(balances);
  expect(balances).toEqual(snapshot);
  expect(plan).toHaveLength(4);
  expect(plan).toContainEqual({from:'D',to:'A',minorAmount:40000,currency:'VND'});
  expect(plan).toContainEqual({from:'C',to:'B',minorAmount:37,currency:'USD'});
  expect(plan).toEqual(suggestTransfers({...balances,VND:Object.fromEntries(Object.entries(balances.VND).reverse())}));
});
it('finds minimum transfers against an independent pairwise elimination oracle',()=>{
  function minimum(active:number[]):number{
    const [debt,...rest]=active.filter(Boolean);
    if(!debt)return 0;
    return 1+Math.min(...rest.flatMap((credit,i)=>credit*debt>=0?[]:
      [minimum(rest.map((value,j)=>j===i?value+debt:value))]));
  }
  let seed=12262026;
  const rnd=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)};
  for(let n=4;n<=8;n++)for(let i=0;i<100;i++){
    const rows=Array.from({length:n-1},()=>(1+rnd(10))*(rnd(2)?1:-1));
    rows.push(-rows.reduce((a,b)=>a+b,0));
    if(rows.at(-1)===0){i--;continue}
    const plan=suggestTransfers({VND:Object.fromEntries(rows.map((v,j)=>['p'+j,v]))});
    expect(plan).toHaveLength(minimum(rows));
    for(const p of plan){
      rows[Number(p.from.slice(1))]+=p.minorAmount;
      rows[Number(p.to.slice(1))]-=p.minorAmount;
    }
    expect(rows.every(x=>x===0)).toBe(true);
  }
});
