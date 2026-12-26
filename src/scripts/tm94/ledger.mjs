import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('../../../docs/qa/tm94/',import.meta.url));
const ledger=JSON.parse(readFileSync(resolve(root,'ledger.json'),'utf8'));
const status=['NOT RUN','REPRODUCED','IN PROGRESS','BLOCKED','FAILED','PASS'];
for(const [group,count,width] of [['TM',94,3],['AD',10,2]]){
 const rows=ledger.filter(r=>r.id.startsWith(group+'-'));
 assert.equal(rows.length,count);
 const summary=Object.fromEntries(status.map(s=>[s,0]));
 rows.forEach((r,i)=>{
   assert.equal(r.id,group+'-'+String(i+1).padStart(width,'0'));
   for(const field of ['name','priority','original','repro','accept','area','route','data','api','roles'])assert.ok(r[field],r.id+' '+field);
   assert.ok(status.includes(r.status),r.id);
   summary[r.status]++;
   if(['PASS','REPRODUCED','FAILED'].includes(r.status)){
     for(const field of ['observed','test','command','commit'])assert.ok(r[field],r.id+' '+field);
     assert.ok(r.evidence.length,r.id);
     for(const file of r.evidence){
       const path=resolve(root,file);
       assert.ok(path.startsWith(root.endsWith(sep)?root:root+sep) && existsSync(path),r.id+' '+file);
     }
   }
   if(r.status==='PASS'){
     for(const field of ['cause','risk','changes'])assert.ok(r[field]?.length,r.id+' '+field);
     assert.match(r.commit,/^[0-9a-f]{8,40}$/);
   }
 });
 console.log(group,summary);
}
assert.equal(ledger.length,104);
