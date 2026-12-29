import assert from 'node:assert/strict';
import {test} from 'node:test';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {ids,entry,summary,saveRow,readRows,csv,exportRows,outcomes,blocks,devices,limit} from './c20-log.mjs';

const sample=id=>({id,consent:true,firstTime:true,device:devices[0],elapsedMs:limit,saved:2,
  secondMs:41000,observed:false,outcome:outcomes[0],prompted:false,reentries:0,exits:0,block:blocks[0]});
test('C20 only decides at five distinct eligible people and includes withdrawals from task and prompted tries',()=>{
  const rows=ids.map(sample);
  assert.equal(summary(rows.slice(0,4)).target,null);
  rows[0].prompted=true;
  assert.deepEqual(summary(rows),{total:5,finished:4,target:true});
  rows[1].outcome=outcomes[2];
  assert.deepEqual(summary(rows),{total:5,finished:3,target:false});
  assert.throws(()=>summary([rows[0],rows[0]]));
});
test('C20 rejects ineligible, incomplete, inconsistent or identifying fields',()=>{
  for(const patch of [{consent:false},{firstTime:false},{elapsedMs:limit+1},{saved:1},
    {secondMs:null},{elapsedMs:1000},{reentries:null},{exits:-1},{block:'Free text'},{id:'../x'},{prompted:'no'}]){
    assert.throws(()=>entry({...sample('P01'),...patch}));
  }
  assert.equal(entry({...sample('P01'),saved:0,secondMs:null,outcome:outcomes[1]}).saved,0);
  assert(!csv([{...sample('P01'),notes:'ignored text'}]).includes('ignored text'));
});
test('C20 storage refuses replacement, exports only observed rows and never invents completion time',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'tm-c20-test-'));
  try{
    assert.deepEqual(await readRows(dir),[]);
    const row={...sample('P02'),outcome:outcomes[1],saved:0,secondMs:null};
    await saveRow(row,dir);
    await assert.rejects(saveRow(sample('P02'),dir),{code:'EEXIST'});
    assert.deepEqual(await readRows(dir),[row]);
    assert.deepEqual(await exportRows(dir),{total:1,finished:0,target:null});
    const body=(await readFile(join(dir,'Ket-qua.csv'),'utf8')).trim().split('\r\n');
    assert.equal(body.length,2);
    assert.deepEqual(body[1].split(',').slice(4,7),['0','','']);
  }finally{await rm(dir,{recursive:true,force:true})}
});
test('C20 refuses manual writes during an automated run and refuses non-demo environments',async()=>{
  const {mode}=await import('./c20-session.mjs');
  const env={TRIPMATE_RUN_KIND:'canonical-ephemeral',GCLOUD_PROJECT:'demo-tripmate-foundation',
    FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:19829',FIRESTORE_EMULATOR_HOST:'127.0.0.1:19830',TRIPMATE_TM94:'dalat',
    TRIPMATE_DALAT_ONLY:'c20',TRIPMATE_TM94_INTERACTIVE:'on',VITE_TRIPMATE_COMPANION:'on'};
  assert.equal(mode(['--preview'],env),'observed');
  for(const key of Object.keys(env))assert.throws(()=>mode(['--preview'],{...env,[key]:'other'}));
  assert.throws(()=>mode(['--preview-smoke'],env));
  assert.throws(()=>mode(['--preview','--preview-smoke'],env));
  const dry={...env,TRIPMATE_DALAT_ONLY:'c20-check'};
  assert.equal(mode(['--preview-smoke','--reuse'],dry),'dry');
  assert.throws(()=>mode(['--preview'],dry));
});
