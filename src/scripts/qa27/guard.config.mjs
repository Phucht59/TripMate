// Differential, isolated unit test: use the archived optimizer with identical
// roads, visit timing, environment and inputs, without writing to the web tree.
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
const ref='2e3e4040893fb74f5e2396d4329262b4c73e994a'
export default {
 resolve:{alias:{'@':resolve('apps/web/src')}},
 test:{include:['scripts/qa27/route-guard.test.ts'],environment:'node'},
 plugins:[{name:'tripmate-qa-guard',enforce:'pre',load(id){
  if(id.endsWith('/features/optimize.ts?previous')){
   return execFileSync('git',['show',ref+':src/apps/web/src/features/optimize.ts'],{encoding:'utf8'})
  }
 }}],
}
