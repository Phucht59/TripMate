import {expect,it,vi,afterEach} from 'vitest';
import {retryPlanCheck} from './retryPlanCheck';

afterEach(()=>{vi.useRealTimers()});
it('retries just the failed read, then surfaces a second failure',async()=>{
  vi.useFakeTimers();
  const read=vi.fn().mockRejectedValue(503);
  const attempt=retryPlanCheck(read,new AbortController().signal,e=>e===503,()=>true);
  const result=expect(attempt).rejects.toBe(503);
  await vi.advanceTimersByTimeAsync(500);
  await result;
  expect(read).toHaveBeenCalledTimes(2);
});
it('never replays across lost permission, cancellation or a changed account',async()=>{
  vi.useFakeTimers();
  for(const denied of [401,403,404,429,503]){
    const read=vi.fn().mockRejectedValue(denied);
    let active=true;
    const result=expect(retryPlanCheck(read,new AbortController().signal,e=>e===503,()=>active)).rejects.toBe(denied);
    await vi.advanceTimersByTimeAsync(100);
    active=false;
    await vi.advanceTimersByTimeAsync(500);
    await result;
    expect(read).toHaveBeenCalledTimes(1);
  }
  const abort=new AbortController();
  const read=vi.fn().mockRejectedValue(503);
  const task=retryPlanCheck(read,abort.signal,()=>true,()=>true);
  await vi.advanceTimersByTimeAsync(50);
  abort.abort();
  await expect(task).rejects.toMatchObject({name:'AbortError'});
  expect(read).toHaveBeenCalledTimes(1);
});
