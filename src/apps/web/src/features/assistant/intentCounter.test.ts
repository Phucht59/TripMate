import {beforeEach,expect,it,vi} from 'vitest';
import {intentCounter as qa} from './intentCounter';

vi.mock('../../lib/companion',()=>({companionEnabled:true}));
beforeEach(()=>qa.reset());

it('keeps unfinished, abandoned, cancelled and waiting tasks in the denominator',()=>{
  expect(qa.summary()).toMatchObject({started:0,lowEffortRate:null,cancellationRate:null});
  qa.start('trip');
  const left=qa.start('expense');
  left.abandon();
  left.abandon();
  const cancelled=qa.start('delay');
  cancelled.cancel();
  cancelled.attempt().confirmed();
  const waiting=qa.start('expense');
  waiting.attempt().waiting();
  waiting.abandon();
  waiting.cancel();
  qa.start('trip').attempt().confirmed();
  expect(qa.summary()).toMatchObject({
    started:5,unfinished:1,abandoned:1,cancelled:1,pending:1,completed:1,
    lowEffort:1,lowEffortRate:1/5,cancellationRate:1/5,
  });
  expect(qa.summary('expense')).toMatchObject({started:2,abandoned:1,pending:1});
});

it('counts one intent across a double click, rejected request, lost reply and successful retry',()=>{
  const task=qa.start('expense');
  const id=task.intentId;
  expect(id).toBeTruthy();
  const rejected=task.attempt();
  expect(task.attempt()).toBe(rejected);
  rejected.failed();
  const lost=task.attempt();
  lost.waiting();
  const latest=task.attempt();
  lost.confirmed();
  rejected.failed();
  expect(qa.summary()).toMatchObject({started:1,pending:1,completed:0,retried:1});
  latest.confirmed();
  latest.confirmed();
  lost.failed();
  task.attempt().failed();
  expect(task.intentId).toBe(id);
  expect(qa.summary()).toMatchObject({started:1,pending:0,completed:1,retried:1,recovered:1,lowEffort:1});
  expect(qa.start('expense').intentId).not.toBe(id);
});

it('accepts the original receipt without a second write and counts only a confirmed undo',()=>{
  const delay=qa.start('delay');
  const attempt=delay.attempt();
  attempt.waiting();
  delay.undo();
  expect(qa.summary()).toMatchObject({pending:1,undone:0});
  attempt.confirmed();
  expect(qa.summary()).toMatchObject({completed:1,recovered:1,retried:0,lowEffort:1});
  delay.undo();
  delay.undo();
  attempt.confirmed();
  expect(qa.summary()).toMatchObject({started:1,completed:0,recovered:0,undone:1,lowEffortRate:0});
});

it('resumes a draft and counts reentry or system repair once per task',()=>{
  const trip=qa.start('trip');
  trip.abandon();
  trip.resume();
  trip.reenter();
  trip.reenter();
  trip.attempt().confirmed();
  const delay=qa.start('delay');
  delay.repair();
  delay.repair();
  delay.attempt().confirmed();
  expect(qa.summary()).toMatchObject({started:2,abandoned:0,reentered:1,repaired:1,completed:2,lowEffort:0});
  trip.undo();
  expect(qa.summary()).toMatchObject({lowEffort:0,completed:1,undone:1});
});

it('does not collect arbitrary categories or expose identifiers and ignores stale callbacks after reset',()=>{
  const network=vi.spyOn(globalThis,'fetch');
  try{
    const unknown=qa.start('unrecognized' as never);
    unknown.attempt().confirmed();
    expect(unknown.intentId).toBeNull();
    const old=qa.start('trip');
    const ack=old.attempt();
    expect(qa.summary().started).toBe(1);
    expect(JSON.stringify(qa.summary())).not.toContain(old.intentId!);
    qa.reset();
    qa.start('trip');
    ack.confirmed();
    expect(qa.summary()).toMatchObject({started:1,completed:0,unfinished:1});
    expect(network).not.toHaveBeenCalled();
  }finally{network.mockRestore()}
});

it('clears on opt-out and cannot re-enable collection by resetting',async()=>{
  vi.resetModules();
  const {intentCounter}=await import('./intentCounter');
  const pending=intentCounter.start('trip').attempt();
  intentCounter.optOut();
  pending.confirmed();
  intentCounter.reset();
  expect(intentCounter.start('trip').intentId).toBeNull();
  expect(intentCounter.summary().started).toBe(0);
});

it('does nothing outside the isolated Companion build',async()=>{
  vi.resetModules();
  vi.doMock('../../lib/companion',()=>({companionEnabled:false}));
  try{
    const {intentCounter}=await import('./intentCounter');
    const task=intentCounter.start('expense');
    task.attempt().confirmed();
    expect(task.intentId).toBeNull();
    expect(intentCounter.summary().started).toBe(0);
  }finally{vi.doUnmock('../../lib/companion')}
});
