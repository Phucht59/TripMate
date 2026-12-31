import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {verifyMeasurements} from './evidence.mjs'
import assert from 'node:assert/strict'
const root=resolve('../output/QA96')
const docs=resolve('../docs/qa96')
const inputs=process.argv.slice(2)
assert(inputs.length>0,'Provide ordered run names')
const results=new Map(), failures=[]
for(const run of inputs){
 assert.match(run,/^[a-zA-Z0-9-]+$/)
 const folder=root+'/'+run
 const env=JSON.parse(readFileSync(folder+'/environment.json','utf8'))
 assert.equal(env.project,'demo-tripmate-foundation')
 assert.equal(env.head,'8935300184f4873cc438fa369865073b31bba193')
 for(const r of JSON.parse(readFileSync(folder+'/integration.json','utf8'))){
  if(!r.ok)failures.push(run+'/'+r.name)
  results.set(r.name,{run,...r})
 }
}
const expected=[...readFileSync('scripts/qa96/retest.ps1','utf8').matchAll(/^  \w+='([a-z,-]+)'/gm)].flatMap(r=>r[1].split(','))
assert.deepEqual([...results.keys()].sort(),[...expected].sort())
const rows=expected.map(name=>results.get(name))
verifyMeasurements(root,rows)
writeFileSync(docs+'/integration.json',JSON.stringify(rows,null,2)+'\n')
const cols=['name','run','elapsedMs','apiSample','medianMs','bodyBytes','photoBytes','readUnits','writeUnits','attemptedExternal']
writeFileSync(root+'/measurements.tsv','\ufeff'+[cols.join('\t'),...rows.map(r=>cols.map(k=>r[k]??'').join('\t'))].join('\r\n')+'\r\n')
console.log({verified:rows.length,previouslyFailed:failures})
