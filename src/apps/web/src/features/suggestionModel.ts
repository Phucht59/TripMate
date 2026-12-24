import {z} from 'zod';

// Only an optional ranking hint for public catalog items. No prompt, user ID, trip, vote or ledger.
const key=z.string().regex(/^[a-z0-9_-]{1,100}$/);
const request=z.object({task:z.literal('rank'),days:z.number().int().min(1).max(14),sourceIds:z.array(key).min(1).max(24)}).strict();
const response=z.object({sourceIds:z.array(key).min(1).max(24),
  assumptions:z.array(z.enum(['one-stop-per-day'])).max(1),
  unresolved:z.array(z.enum(['hours','price','journey'])).max(3),changes:z.tuple([])}).strict();
export type RankRequest=z.infer<typeof request>;
type LocalModel=(input:RankRequest,signal:AbortSignal)=>Promise<unknown>;
export function ranker(model:LocalModel,enabled=false,limit=3,timeoutMs=500){
  let left=Math.max(0,Math.min(8,Math.floor(limit))),failures=0;
  return async function suggest(input:RankRequest){
    const parsed=request.safeParse(input);
    if(!enabled || !parsed.success || !left || failures>=2 || new Set(input.sourceIds).size!==input.sourceIds.length)return null;
    left--;
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>|undefined;
    try{
      const timeout=new Promise<never>((_,reject)=>{
        timer=setTimeout(()=>{controller.abort();reject(new Error('timeout'))},Math.min(2000,Math.max(1,timeoutMs)));
      });
      const result=response.parse(await Promise.race([model(parsed.data,controller.signal),timeout]));
      if(result.sourceIds.length!==input.sourceIds.length || new Set(result.sourceIds).size!==result.sourceIds.length ||
        result.sourceIds.some(id=>!input.sourceIds.includes(id)))throw new Error('unknown-source');
      failures=0;
      return result;
    }catch{failures++;return null}
    finally{clearTimeout(timer);controller.abort()}
  };
}
// Explicitly synthetic, in-memory adapter for device-review builds only.
export function demoRanker(){
  const enabled=import.meta.env.MODE==='device-review' && import.meta.env.VITE_TRIPMATE_RANK_FIXTURE==='on';
  return ranker(async ({sourceIds})=>({sourceIds,assumptions:['one-stop-per-day'],unresolved:['hours','price','journey'],changes:[]}),enabled);
}
