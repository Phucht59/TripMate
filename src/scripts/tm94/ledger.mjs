import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,sep,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readdirSync,statSync} from 'node:fs';
const root=fileURLToPath(new URL('../../../docs/qa/tm94/',import.meta.url));
const ledger=JSON.parse(readFileSync(resolve(root,'ledger.json'),'utf8'));
const scripts=dirname(fileURLToPath(import.meta.url));
const final=process.argv.includes('--final');
const commits=new Set();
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
     const suite=r.command.match(/-Suite ([a-z]+)/)?.[1];
     assert.ok(suite && existsSync(resolve(scripts,suite+'.mjs')),r.id+' test suite');
     assert.ok(r.evidence.some(file=>file.endsWith('.json')),r.id+' missing report');
     let observed=false;
     for(const name of r.evidence){
       const file=resolve(root,name);
       assert.ok(statSync(file).size>0,r.id+' empty evidence');
       if(!name.endsWith('.json'))continue;
       const report=JSON.parse(readFileSync(file,'utf8'));
       // Some joint checks use a compact identifier such as TM-023/024/025.
       // A screenshot or an unrelated JSON file alone does not prove a pass.
       observed ||= !!report.observations?.some(item=>{
         if(typeof item.id!=='string')return false;
         const [first,...rest]=item.id.split('/');
         return first===r.id || (first.startsWith(group+'-') && rest.includes(r.id.slice(3)));
       });
     }
     assert.ok(observed,r.id+' has no matching observation');
     commits.add(r.commit);
     assert.match(r.commit,/^[0-9a-f]{8,40}$/);
   }
 });
 console.log(group,summary);
 if(final)assert.equal(summary.PASS,count);
}
assert.equal(ledger.length,104);

if(final){
 const files=readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.md'));
 for(const file of files){
   const path=resolve(root,file);
   for(const [,href] of readFileSync(path,'utf8').matchAll(/\]\(([^)]+)\)/g)){
     if(/^(https?:|#)/.test(href))continue;
     assert.ok(existsSync(resolve(dirname(path),decodeURI(href.split('#')[0]))),file+' '+href);
   }
 }
 const history=execFileSync('git',['log','--format=%H','HEAD'],{cwd:scripts,encoding:'utf8'}).split('\n');
 for(const id of commits)assert.equal(history.filter(hash=>hash.startsWith(id)).length,1,'Unresolved commit '+id);
 console.log('Verified',commits.size,'implementation commits and local links in',files.length,'documents');
}
