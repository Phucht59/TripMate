import {check} from '../disc/check.mjs';
export async function run(ctx){
 const report={};await check({...ctx,report,stage:'d2-operations'});
 await ctx.record({id:'DISC-2 costs',phases:report.phases,ops:report.ops,modelCalls:report.modelCalls,privacy:report.optOut,bytes:report.jsonBytes});
}
