import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const outcomes=[];
let reference;
for(const size of ['small','large']){
  for(const variant of ['before','after','notes']){
    const file=size+'-'+variant+'.json';
    const {relations,posts,bounded,notes,uploadBytes,rows,cleanup}=JSON.parse(await readFile(new URL(file,import.meta.url)));
    assert.equal(relations,size==='large'?1200:1);
    assert.equal(posts,size==='large'?300:40);
    assert.equal(bounded,variant!=='before');
    assert.equal(notes,variant==='notes');
    assert.equal(rows.length,44);
    assert.equal(cleanup.writes,relations+posts+1);
    const row=name=>rows.find(r=>r.name===name);
    const sum=(key,items=rows)=>items.reduce((s,r)=>s+r[key],0);
    const feed=rows.filter(r=>r.name.startsWith('following-'));
    assert.equal(feed.length,3);
    assert.equal(new Set(rows.map(r=>r.name)).size,rows.length);
    const signature=rows.map(r=>{
      const saving=notes&&/^plan-[1-9]$/.test(r.name);
      if(r.name.startsWith('plan-'))assert.equal(r.writes,saving?4:5);
      return [r.name,r.method,r.status,r.writes+Number(saving),r.responseBytes];
    });
    if(reference)assert.deepEqual(signature,reference);
    else reference=signature;
    for(const r of rows){
      assert.equal(r.status,r.name==='invalid-route'?422:r.name==='media-blocked'?404:200);
      assert.equal(r.writes,r.sent);
      if(r.method==='GET'||r.status!==200)assert.equal(r.writes,0);
    }
    for(const repeat of ['comment-repeat','reconnect-retry','expense-repeat','copy-repeat']){
      assert.equal(row(repeat).writes,0);
    }
    assert.equal(row('publish').storageReads,1);
    for(const name of ['media-first','media-repeat']){
      assert.equal(row(name).responseBytes,uploadBytes);
      assert.equal(row(name).storageReads,0);
      assert(row(name).refs>0);
    }
    assert.equal(row('media-blocked').storageReads,0);
    assert(row('media-blocked').responseBytes<uploadBytes);
    if(size==='large'&&bounded)assert(feed.every(r=>r.queries<=3&&r.results<=82));
    outcomes.push({file,requests:rows.length,refs:sum('refs'),found:sum('found'),queries:sum('queries'),
      results:sum('results'),writes:sum('writes'),transactions:sum('transactions'),attempts:sum('attempts'),
      requestBytes:sum('requestBytes'),responseBytes:sum('responseBytes'),
      feedQueries:sum('queries',feed),feedResults:sum('results',feed),feedRefs:sum('refs',feed)});
  }
}
console.table(outcomes);
