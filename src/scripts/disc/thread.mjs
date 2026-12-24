import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {itemRef} from '../../services/api/src/disc/outbox.ts';

export async function threadTest({db,reader,writer,story,wait,report,login}){
  const other=await login(2);
  const post='/v1/posts/'+story.id;
  const send=(actor,body,operationId=randomBytes(10).toString('hex'))=>call(actor,post+'/comments',{operationId,body,placeIds:[]});
  await wait(600);
  await drain(db,{batch:12});
  const ref=itemRef(db,'post',story.id);
  const before=(await ref.get()).data();
  const op=randomBytes(10).toString('hex');
  const first=await send(reader,'Xin info quán',op);
  assert.deepEqual(await send(reader,'Xin info quán',op),first);
  const pending=db.doc('discJobs/thread_'+story.id);
  const task=(await pending.get()).data();
  assert(task);
  await send(reader,'Cảnh đẹp');
  await send(writer,'Đường đang sửa');
  await send(other,'Em đẹp');
  assert.deepEqual((await pending.get()).data(),task);
  await pending.update({due:Date.now()-1});
  const rows=await drain(db);
  assert.equal(rows.filter(x=>x.result==='discussion').length,1);
  const after=(await ref.get()).data();
  assert.deepEqual(after.discussion,{distinct:2,useful:1,correction:false});
  assert.deepEqual(after.photos,before.photos);
  assert.equal(after.generation,before.generation);
  assert(!(await pending.get()).exists);
  // Existing M12 forms are flat. Simulate a linked comment in the emulator
  // and check that changing only the parent's visibility drops its context.
  const comments=db.collection('beta2Posts/'+story.id+'/comments');
  const child=await send(other,'Hẻm 14');
  await comments.doc(child.id).update({parentId:first.id});
  const roll=async()=>{
    await pending.update({due:Date.now()-1});
    assert.equal((await drain(db)).filter(x=>x.result==='discussion').length,1);
    return (await ref.get()).get('discussion');
  };
  const linked=await roll();
  assert.deepEqual(linked,{distinct:2,useful:2,correction:false});
  await comments.doc(first.id).update({withdrawn:true});
  await send(other,'Đẹp quá');
  const withoutParent=await roll();
  assert.deepEqual(withoutParent,after.discussion);
  assert.deepEqual((await ref.get()).get('photos'),before.photos);
  report.linkedFixture={linked,withoutParent,source:'emulator'};
  await send(reader,'Quán đã đóng cửa');
  await call(writer,post,{visibility:'private',body:'Đi thuyền',baseRevision:0,operationId:randomBytes(10).toString('hex')},'PATCH');
  assert(!(await pending.get()).exists);
  assert(!(await ref.get()).exists);
  report.discussion={...after.discussion,duplicateIgnored:true,singleJob:true,revoked:true,mediaUnchanged:true};
}
