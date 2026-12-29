import {describe,expect,it,vi} from 'vitest';
import {workloadWindow} from '../src/workload.ts';
import {summarize} from '../ops-summary.ts';

describe('Operational counters',()=>{
  it('summarizes cover costs without discarding older windows or logging requests',async()=>{
    let now=0;
    const lines:string[]=[];
    const meter=workloadWindow(row=>lines.push(JSON.stringify(row)),()=>now);
    meter.cover(true,false,188,0,31,100000,true);
    meter.cover(false,true,159,807,40,100000);
    meter.cover(false,false,NaN,10,1,1);
    now=60001;
    meter.http('/v1/community',200,100);
    const old=JSON.parse(lines[0]);
    delete old.covers;
    const prior=JSON.parse(lines[0]);
    delete prior.covers.lateHits;
    const report=await summarize([...lines,JSON.stringify(old),JSON.stringify(prior)]);
    expect(report).toMatchObject({windows:3,invalid:0,
      covers:{served:4,hits:2,lateHits:1,hitRatio:.5,fileWaits:2,lookupMs:694,fileMs:1614,checkMs:142,bytes:400000}});
  });
  it('counts coarse errors, latency, batched reads, public lookups and jobs without identifiers',()=>{
    let now=0;
    const logs=vi.fn();
    const meter=workloadWindow(logs,()=>now);
    meter.http('/v1/posts/private-identifier?search=reserved',200,100);
    meter.http('/v1/community',403,500);
    meter.http('/v1/inbox/someone',429,300);
    meter.http('/v1/trips/private-identifier/expenses',503,5001);
    meter.page(4,true);meter.page(2,false);meter.reuse();meter.reuse();
    meter.pool(true);meter.pool(false);
    meter.queries(2,28,true);
    meter.batch([{result:'ready',bytes:3011,attempted:1,reused:2},{result:'deferred'},{result:'failed'}]);
    meter.coalesced();meter.wakeError();
    expect(logs).not.toHaveBeenCalled();
    now=60000;
    meter.http('/v1/external-identifier',200,240);
    expect(logs).toHaveBeenCalledOnce();
    const [data]=logs.mock.calls[0];
    expect(data).toMatchObject({
      event:'ops.window',windowSeconds:60,requests:5,
      http:{
        community:{calls:2,rejected:1,latency:[1,0,1,0,0,0,0]},
        inbox:{rejected:1,limited:1},
        trips:{errors:1,latency:[0,0,0,0,0,0,1]},
        other:{calls:1,rejected:0},
      },
      pages:{batches:2,references:6,reused:2,errors:1},
      pool:{hits:1,misses:1,queries:2,returned:28,fallbacks:1},
      jobs:{batches:1,examined:3,failed:1,deferred:1,inferences:1,bytes:3011,reused:2,coalesced:1,wakeErrors:1},
    });
    expect(JSON.stringify(data)).not.toMatch(/identifier|reserved|someone|v1|expenses/);
    now+=60000;
    meter.http('/v1/world/cities',200,50);
    expect(logs.mock.calls[1][0]).toMatchObject({requests:1,http:{catalog:{calls:1}},pages:{references:0}});
    expect(logs.mock.calls[1][0].http.community).toBeUndefined();
  });

  it('summarizes disjoint windows without averaging percentiles or printing raw fields',async()=>{
    const lines:string[]=[];
    let now=0;
    const meter=workloadWindow(row=>lines.push(JSON.stringify({...row,extra:'private'})),()=>now);
    for(let i=0;i<8;i++)meter.http('/v1/posts/123',200,80);
    meter.pool(true);
    now=60000;
    meter.http('/v1/community',200,3500);
    meter.pool(false);
    now+=60000;
    meter.http('/v1/posts/456',503,6500);
    const result=await summarize(['bad line',lines[0],JSON.stringify({message:lines[1],private:'raw'}),
      JSON.stringify({event:'ops.window',requests:'private'})]);
    expect(result).toMatchObject({windows:2,invalid:1,requests:10,
      http:{community:{errorRatio:.1,p50Ms:'<=100',p95Ms:'>5000'}},pool:{hitRatio:.5}});
    expect(JSON.stringify(result)).not.toMatch(/private|raw|extra/);
  });

  it('caps the event window under load and tolerates unavailable logs',()=>{
    const logs=vi.fn(()=>{throw Error('offline')});
    const meter=workloadWindow(logs,()=>0);
    for(let i=0;i<512;i++)meter.http('/v1/trips/'+i,200,310);
    expect(logs).toHaveBeenCalledTimes(2);
  });
});
