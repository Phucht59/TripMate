// Isolated policy experiment (X06). No route, feature flag default, Firestore
// write or migration. Inputs stand for a transaction's current read set.
import { describe, expect, it } from 'vitest';
import { settlement } from '@tripmate/api-contract/journey';
import type { TripRole } from '@tripmate/api-contract';
import type { z } from 'zod';
import { suggestTransfers } from '../src/expenses.ts';

type Payment = z.infer<typeof settlement>;
type State = 'proposed'|'acknowledged'|'disputed'|'cancelled';
type Entry = { actor:string; operation:string; status:State; revision:number };
type Case = { payment:Payment; history:Entry[]; balances:Record<string,number> };
type Grant = { role:TripRole; manageFinance?:boolean } | undefined;

function permitted(grant:Grant) {
  return {
    itinerary: grant?.role==='OWNER' || grant?.role==='EDITOR',
    manage: grant?.role==='OWNER' || (!!grant?.manageFinance && grant.role!=='VIEWER'),
    participant: !!grant && grant.role!=='VIEWER',
  };
}
function record(input:Case,grant:Grant,event:Entry):Case {
  const {history,balances}=input;
  const payment=settlement.strict().parse(input.payment);
  const {actor,status,revision}=event;
  const {currency,from,to,minorAmount}=payment;
  if(!permitted(grant).participant || from===to || (actor!==from && actor!==to)) throw Error('role');
  const replay=history.find(e=>e.actor===actor && e.operation===event.operation);
  if(replay){
    if(replay.status!==status || replay.revision!==revision) throw Error('operation');
    return input;
  }
  if(history.length!==revision) throw Error('revision');
  const prior=history.at(-1)?.status;
  if(!(prior===undefined && status==='proposed' && actor===from ||
      prior==='proposed' && actor===to && (status==='acknowledged' || status==='disputed') ||
      (prior==='proposed'||prior==='disputed') && status==='cancelled' && actor===from)) throw Error('transition');
  if(status==='acknowledged'||status==='proposed'){
    const current=suggestTransfers({[currency]:balances});
    if(!current.some(s=>s.from===from && s.to===to && s.minorAmount===minorAmount))throw Error('balance');
  }
  return {...input, history:[...history,event], balances:status!=='acknowledged'?balances:
    {...balances,[from]:balances[from]+minorAmount,[to]:balances[to]-minorAmount}};
}

describe('X06 • isolated finance option',()=>{
  const start:Case={payment:{from:'mai',to:'linh',minorAmount:125000,currency:'VND'},
    balances:{mai:-125000,linh:125000},history:[]};
  const editor:Grant={role:'EDITOR'};
  const companion:Grant={role:'COMPANION'};
  const propose:Entry={actor:'mai',operation:'send',revision:0,status:'proposed'};
  const ack:Entry={actor:'linh',operation:'receive',revision:1,status:'acknowledged'};
  it('separates itinerary editing from money and never permits a third party to acknowledge',()=>{
    expect(permitted(editor)).toMatchObject({itinerary:true,manage:false});
    expect(permitted({role:'COMPANION',manageFinance:true})).toMatchObject({itinerary:false,manage:true});
    expect(permitted({role:'VIEWER',manageFinance:true})).toMatchObject({itinerary:false,manage:false,participant:false});
    const sent=record(start,editor,propose);
    expect(sent.balances).toEqual(start.balances);
    expect(()=>record(sent,{role:'OWNER'},{...ack,actor:'third'})).toThrow('role');
    expect(()=>record(sent,undefined,ack)).toThrow('role');
    expect(()=>record(sent,editor,{...ack,actor:'mai'})).toThrow('transition');
  });
  it('replays once and rejects stale balances, changed operations and fractions',()=>{
    const sent=record(start,editor,propose);
    const done=record(sent,companion,ack);
    expect(done.balances).toEqual({mai:0,linh:0});
    expect(record(done,companion,ack)).toBe(done);
    expect(()=>record(done,companion,{...ack,status:'disputed'})).toThrow('operation');
    expect(()=>record({...sent,balances:{mai:-1,linh:1}},companion,ack)).toThrow('balance');
    expect(()=>record({...start,payment:{...start.payment,minorAmount:0.1}},editor,propose)).toThrow();
  });
  it('keeps disputed history and leaves the ledger unchanged',()=>{
    const sent=record(start,editor,propose);
    const disputed=record(sent,companion,{...ack,status:'disputed',operation:'dispute'});
    expect(()=>record(disputed,companion,ack)).toThrow('revision');
    const cancelled=record(disputed,editor,{actor:'mai',status:'cancelled',revision:2,operation:'cancel'});
    expect(cancelled.balances).toEqual(start.balances);
    expect(cancelled.history.map(e=>e.status)).toEqual(['proposed','disputed','cancelled']);
  });
});
