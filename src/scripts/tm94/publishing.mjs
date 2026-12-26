// Cover the final build in one isolated run. Each writer session starts with a clean browser profile.
import {run as composer} from './composer.mjs';
import {run as costs} from './costs.mjs';
import {run as daily} from './daily.mjs';
import {run as drafts} from './drafts.mjs';
export async function run(ctx){
 for(const [suite,test] of Object.entries({composer,costs,daily,drafts})){
  const p=suite==='composer'?ctx.p:(await ctx.login(0)).tab;
  await test({...ctx,p,record:row=>ctx.record({suite,...row}),shot:(page,name)=>ctx.shot(page,suite+'-'+name)});
  if(p!==ctx.p)await p.context().close();
 }
}
