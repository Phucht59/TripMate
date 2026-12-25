import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {saveRef} from '../../services/api/src/community.ts';
import {digest,discoveryState} from '../../services/api/src/accounts.ts';
import {profileWithHistory,day} from '../../services/api/src/disc/learning.ts';
import {venueTopics} from '../../services/api/src/disc/feed.ts';
import {together,rules} from './together.mjs';

export async function togetherCheck({reader,writer,load,wait,report,db,p,shot}){
  const ids=['bai-sao','dai-noi'],background='dalat-palace';
  const topics=new Map([...ids,background].map(id=>[id,venueTopics(id)]));
  assert([...topics.values()].every(t=>t?.length));
  const prefs='/v1/account/discovery';
  const set=async(who,patch)=>call(who,prefs,{...await call(who,prefs),...patch,operationId:randomBytes(10).toString('hex')},'PUT');
  const save=(who,id,enabled,display)=>call(who,'/v1/saved/place/'+id,{enabled,display},'PUT');
  const actor=['beta2-demo-owner','beta2-demo-companion'];
  const who=[reader,writer],grants=[],screens=[];
  for(const [i,person] of who.entries()){
    for(const id of ids)await save(person,id,false);
    const options=await set(person,{personalized:true,hidden:[],dismissed:[]});
    grants.push({actor:actor[i],active:true,purpose:'test-pairs',version:options.version,from:Date.now(),until:Date.now()+day});
    const page=await load(person);
    screens.push(ids.map(id=>page.items.find(x=>x.kind==='place' && x.id===id).display));
  }
  await wait(1100);
  for(const [i,person] of who.entries()){
    const events=screens[i].flatMap(display=>[{display,action:'seen'},{display,action:'open'}]);
    await call(person,'/v1/discovery/feedback',{events});
    for(const [j,id] of ids.entries())await save(person,id,true,screens[i][j]);
  }

  // Only these two known test accounts, and only their two public place saves.
  const snapshot=async()=>db.runTransaction(async tx=>{
    const refs=actor.flatMap(uid=>[db.doc('members/'+uid),db.doc('beta2Accounts/'+uid+'/settings/discovery'),
      db.doc('discFeedback/'+digest(['feedback',uid])),...ids.map(id=>saveRef(db,uid,'place',id))]);
    const docs=await tx.getAll(...refs);
    return actor.map((uid,i)=>{
      const start=i*5;
      const [member,pref,receipt,...saved]=docs.slice(start,start+5);
      const bookmarks=new Map(saved.flatMap((doc,j)=>doc.get('kind')==='place' && doc.get('id')===ids[j]
        ?[[ids[j],doc.createTime.toMillis()]]:[]));
      return {actor:uid,member:member.data(),preferences:pref.data(),rows:receipt.get('rows'),
        bookmarks,grant:grants[i]};
    });
  },{readOnly:true});
  const meter=installMeter();
  let pair;
  try{
    report.testOnlyReads=meter.start();
    pair=await snapshot();
    assert.equal(report.testOnlyReads.keys,10);
    assert.equal(report.testOnlyReads.writes,0);
  }finally{meter.end();meter.close()}
  for(const s of pair)for(const id of ids){
    assert(s.bookmarks.has(id));
    assert(s.rows.some(r=>r.id===id && r.saved && r.savedAt===s.bookmarks.get(id)));
  }
  const now=Date.now();
  assert.equal(together(pair,now,topics).size,0);
  // Add just enough controlled contributors to make either real API undo decisive.
  const others=Array.from({length:48},(_,i)=>{
    const actor='sim-'+i,at=now-(i+1)*3600000;
    const rows=(i<rules.minPair-2?ids:[background]).map(id=>({
      kind:'place',generation:'catalog',id,issued:at-2000,seen:at-500,saved:true,savedAt:at,
    }));
    return {actor,member:{enabled:true},preferences:{personalized:true,version:1,hidden:[]},
      grant:{actor,active:true,purpose:'test-pairs',version:1,from:now-4*day,until:now+day},
      rows,bookmarks:new Map(rows.map(r=>[r.id,r.savedAt]))};
  });
  const linked=(subjects,at=Date.now())=>together([...others,...subjects],at,topics).get(ids[0])?.includes(ids[1])??false;
  assert(linked(pair),'both current confirmations required');
  grants[1].active=false;
  assert(!linked(pair),'no separate permission');
  grants[1].active=true;
  assert(!linked(pair,now+day),'expired simulated authorization');
  await save(writer,ids[1],false);
  assert(!linked(await snapshot()),'undo from authenticated account');
  const before=pair[0].preferences;
  const history=raw=>profileWithHistory(discoveryState(raw),raw,Date.now());
  const sea='Biển đảo',culture='Văn hóa';
  assert(history(before).learned[sea]>0 && history(before).recent[sea]>0);
  await p.bringToFront();
  await p.setViewportSize({width:360,height:800});
  await p.goto('/places/son-tra');
  const panel=p.locator('.tm-place-links');
  const item=panel.locator('article').filter({has:p.locator('a[href="/places/bai-sao"]')});
  await panel.getByRole('button',{name:'Trải nghiệm liên quan'}).click();
  await item.locator('[data-save-kind="place"][aria-pressed="true"]').waitFor();
  await item.locator('.tm-disc-options').click();
  await p.getByRole('dialog').getByRole('button',{name:'Ẩn địa điểm này'}).click();
  const undo=panel.getByRole('button',{name:'Hoàn tác',exact:true});
  await undo.waitFor();
  await item.waitFor({state:'detached'});
  await panel.locator('article').first().waitFor();
  await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await wait(450);await shot('hidden');
  assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
  const hidden=(await snapshot())[0].preferences;
  assert(!history(hidden).learned[sea] && !history(hidden).recent[sea]);
  assert(history(hidden).learned[culture]>0);
  assert(!(await load(reader)).items.some(r=>r.id===ids[0]));
  assert((await load(writer)).items.some(r=>r.id===ids[0]));
  await undo.click();
  await undo.waitFor({state:'detached'});
  await item.locator('[data-save-kind="place"][aria-pressed="true"]').waitFor();
  await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await wait(450);await shot('restored');
  assert(report.screens.every(x=>!x.overflow));
  const restored=(await snapshot())[0].preferences;
  assert.deepEqual(restored.dismissed??[],[]);
  assert(history(restored).learned[sea]>0);
  assert.deepEqual(restored.learning,before.learning);
  assert(!linked([{...pair[0],preferences:restored},pair[1]]),'old grant must not reactivate after changing choices');
  await set(reader,{personalized:false});
  assert.equal((await snapshot())[0].preferences.learning,undefined);
  assert.equal((await call(reader,'/v1/saved/place/'+ids[0])).available,true);
  for(const person of who)assert.doesNotMatch(JSON.stringify(await load(person)),/test-pairs|lưu cùng|coSave|savedAt|grantVersion/i);
  report.pairs={simulatedPermission:true,bookmarksVerified:true,twoAloneSuppressed:true,withdrawal:true,
    expired:true,undo:true,masked:true,undoFromDetail:true,accountIsolation:true,restored:true,resetPreservesSave:true,served:false};
}
