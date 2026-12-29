// Place alongside trip-fixture.mjs. Use the matching A35 patch in an emulator.
import assert from 'node:assert/strict';
import {call} from '../m6-pilot.mjs';
import {joinPlan,key,newPlan,ownerOf} from './trip-fixture.mjs';

const button=(parent,name)=>parent.getByRole('button',{name,exact:true});
const local='https://127.0.0.1:4173';
const title='Đặt xe đi cùng nhóm';
const options=['Đi dạo ven hồ','Ngắm bình minh'];

async function submit(page,control,endpoint){
  const [response]=await Promise.all([
    page.waitForResponse(r=>new URL(r.url()).pathname===endpoint && r.request().method()==='POST'),
    control.click(),
  ]);
  assert.equal(response.status(),200,endpoint);
  return response.request().postDataJSON();
}

async function checkFit(dialog){
  assert.ok(await dialog.evaluate(node=>{
    const box=node.getBoundingClientRect();
    return box.left>=-1 && box.right<=innerWidth+1 && node.scrollWidth<=node.clientWidth+1;
  }),'Dialog extends outside viewport');
}

export async function checkTasks({p,record,shot,login,baseURL},width){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  assert.equal(baseURL,local);
  assert.equal(new URL(p.url()).origin,local);
  const owner=await ownerOf(p);
  const {trip,path,read,date}=await newPlan(owner,{title:'Chọn buổi sáng ở Đà Lạt'});
  const team=trip+'/team-tasks',rounds=trip+'/rounds';
  const board=(who=owner)=>call(who,team);
  const votes=(who=owner)=>call(who,rounds);
  const friend=await joinPlan(owner,login,trip,1,'COMPANION');
  const tab=friend.tab;
  const unexpected=[];
  const track=req=>{
    const url=new URL(req.url());
    if(['GET','HEAD','OPTIONS'].includes(req.method()))return;
    if((url.origin===local && url.pathname.startsWith(trip+'/') && ![team,rounds].includes(url.pathname))
      || !['127.0.0.1','localhost'].includes(url.hostname))unexpected.push(url.pathname);
  };
  const pages=[p,tab];
  try{
    assert.notEqual(tab.context(),p.context());
    assert.equal(new URL(tab.url()).origin,local);
    await tab.setViewportSize({width,height:width===390?844:900});
    const before=await read();
    const saved=await board();
    assert.equal(before.activities.length,0);
    assert.deepEqual(saved.items,[]);
    assert.deepEqual((await call(owner,trip+'/suggestions')).items,[]);
    assert.equal(saved.members.length,2);
    const lead=saved.members.find(member=>member.name==='Minh Trần');
    assert.ok(lead,'Fixture account demo-companion must be in the trip');
    const request={action:'assign',taskId:'task-'+key(),expected:'initial',baseRevision:before.trip.revision,
      operationId:key(),title,member:lead.id,daysBefore:1};
    for(const page of pages)page.on('request',track);
    await p.bringToFront();
    await p.goto(path);
    const drawer=p.locator('.tm-plan-drawer');
    await drawer.locator('summary').waitFor();
    if(!await drawer.evaluate(el=>el.open))await drawer.locator('summary').click();
    await button(p,'Ý tưởng và việc nhóm').click();
    const dialog=p.locator('.tm-team-dialog');
    await button(dialog,'Việc nhóm').click();
    const add=button(dialog,'Giao việc');
    if(process.env.VITE_TRIPMATE_COMPANION!=='on'){
      await dialog.getByText('Mở một ý tưởng đã chọn để phân công.',{exact:true}).waitFor();
      assert.equal(await add.count(),0);
      await call(owner,team,request,'POST',404);
      await call(owner,team+'?taskId='+request.taskId,undefined,'GET',404);
      assert.deepEqual((await board()).items,[]);
      await record({id:'A35-disabled',width,directControls:0,write:404,read:404});
      return;
    }
    await add.waitFor();
    await call(friend,team,request,'POST',403);
    await call(owner,team,{...request,member:key(),operationId:key()},'POST',409);
    assert.deepEqual((await board()).items,[]);
    await add.click();
    const assignment=dialog.locator('.tm-team-assignment');
    await assignment.locator('[name=task]').fill(title);
    await assignment.locator('[name=member]').selectOption(lead.id);
    await assignment.locator('[name=daysBefore]').fill('1');
    await checkFit(dialog);
    await shot(p,'dalat-task-new-'+width);
    const posted=await submit(p,button(assignment,'Lưu phân công'),team);
    assert.match(posted.taskId,/^task-[A-Za-z0-9]{20}$/);
    assert.equal(posted.suggestionId,undefined);
    await button(assignment,'Phân công lại').waitFor();
    // The same operation cannot create a second assignment.
    await call(owner,team,posted);
    const assigned=await board(friend);
    assert.equal(assigned.items.length,1);
    const item=assigned.items[0];
    assert.equal(item.id,posted.taskId);
    assert.equal(item.mine,true);
    assert.equal(item.done,false);
    assert.equal(item.assignee,lead.name);
    assert.equal(item.suggestionId,null);
    assert.equal(item.stopId,null);
    assert.equal(item.activity,null);
    assert.equal(item.due,date(0));
    assert.equal((await board()).items[0].mine,false);
    const notices=async ()=>(await call(friend,'/v1/notifications?mode=all')).items.filter(n=>n.taskId===item.id);
    const [notice]=await notices();
    assert.equal(notice?.href,path.split('?')[0]+'?tasks=1');
    assert.ok(notice.label.includes(title));
    await tab.bringToFront();
    await tab.goto(notice.href);
    const theirs=tab.locator('.tm-team-dialog');
    await theirs.locator('.tm-team-item').filter({hasText:title}).click();
    await button(theirs,'Đánh dấu đã xong').waitFor();
    assert.equal(await button(theirs,'Phân công lại').count(),0);
    await checkFit(theirs);
    await shot(tab,'dalat-task-received-'+width);
    await submit(tab,button(theirs,'Đánh dấu đã xong'),team);
    assert.equal((await board()).items[0].done,true);
    assert.equal((await notices()).length,0);

    const roundPage=path+'&round=1';
    const editor=p.locator('.tm-round-dialog');
    await p.bringToFront();
    await p.goto(roundPage);
    await button(editor,'Tạo vòng mới').click();
    await editor.locator('select[name=kind]').selectOption('activity');
    await editor.locator('textarea[name=options]').fill(options.join('\n'));
    await submit(p,button(editor,'Lưu nháp bình chọn'),rounds);
    assert.equal((await votes(friend)).round,null);
    await submit(p,button(editor,'Mở bình chọn'),rounds);
    async function cast(page,index){
      await page.bringToFront();
      await page.goto(roundPage);
      const ballot=page.locator('.tm-round-dialog');
      await button(ballot,'Bỏ phiếu và chọn ngày rảnh').click();
      await ballot.locator('input[name=choice]').nth(index).check();
      await button(ballot,'+ Thêm khoảng rảnh').click();
      await ballot.locator('input[name=freeStart]').fill(date(1));
      await ballot.locator('input[name=freeEnd]').fill(date(2));
      await submit(page,button(ballot,'Gửi phiếu'),rounds);
      await ballot.getByText('Đã lưu phiếu của bạn.',{exact:true}).waitFor();
    }
    await cast(p,0);
    await cast(tab,1);
    await p.bringToFront();
    await p.goto(roundPage);
    await editor.getByText('2/2 người đã trả lời',{exact:true}).waitFor();
    await submit(p,button(editor,'Đóng nhận phiếu'),rounds);
    await button(editor,'Xem trước khi chốt').click();
    await editor.getByText(/Hòa phiếu/).waitFor();
    const tie=await votes();
    assert.equal(tie.round.state,'closed');
    assert.deepEqual(tie.round.counts,[1,1]);
    assert.equal(await editor.locator('select[name=choice]').inputValue(),'');
    assert.equal(await editor.locator('textarea[name=reason]').evaluate(el=>el.required),true);
    await checkFit(editor);
    await shot(p,'dalat-task-tie-'+width);
    await call(owner,rounds,{action:'finalize',expected:tie.version,operationId:key(),
      baseRevision:before.trip.revision,choice:0,reason:'',start:date(1)},'POST',422);
    const after=await read();
    assert.equal(after.trip.revision,before.trip.revision);
    assert.deepEqual(after.activities,[]);
    assert.deepEqual((await call(owner,trip+'/suggestions')).items,[]);
    assert.deepEqual((await call(owner,rounds+'/history')).items,[]);
    assert.equal((await votes()).round.state,'closed');
    assert.deepEqual(unexpected,[]);
    await record({id:'A35',width,assigned:1,received:true,done:true,notificationCleared:true,roleDenied:403,
      invalidMember:409,suggestions:0,counts:tie.round.counts,missingReason:422,activities:0,unexpectedWrites:0});
  }catch(error){
    const visible=await tab.evaluate(()=>!document.hidden).catch(()=>false);
    await shot(visible?tab:p,'dalat-task-failure-'+width);
    throw error;
  }finally{
    for(const page of pages)page.off('request',track);
    await tab.context().close();
    await p.bringToFront();
  }
}
