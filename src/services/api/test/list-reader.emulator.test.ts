import { randomUUID } from 'node:crypto';
import { Firestore, type DocumentReference } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { usesFirebaseEmulators } from '../lib/firebase-admin.mjs';
import { listReader, optionalDoc } from '../src/list-reader.ts';
import { blocked } from '../src/trip-access.ts';
import { enabledAuthors, readPage } from '../src/community.ts';
import { searchWindow } from '../src/disc/search-window.ts';
import { retrySample } from '../src/admin/operations.ts';

describe.skipIf(!usesFirebaseEmulators())('Firestore list reads', () => {
  let db: Firestore;
  beforeAll(() => {
    // A separate emulator database avoids sharing ordered pages or queue totals
    // with the rest of the suite. Never initialize this without both emulators.
    db = new Firestore({projectId:'demo-tripmate-foundation', databaseId:'lists-'+randomUUID()});
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  afterAll(async () => { await db?.terminate(); });

  it('charges no membership point reads for a healthy group and rechecks every exception', async () => {
    const ids = Array.from({length:64},(_,i)=>'tester'+i);
    const batch = db.batch();
    for (const id of ids) {
      batch.set(db.doc('members/'+id), {enabled:true,status:'active'});
      batch.set(db.doc('beta2Accounts/'+id), {handle:id,displayName:'An'});
    }
    await batch.commit();
    const read = () => db.runTransaction(async tx => {
      const get = vi.spyOn(tx,'getAll');
      const authors = await enabledAuthors(db,[...ids,ids[0]],'viewer',listReader(db,tx));
      const paths = get.mock.calls.flat().filter((r): r is DocumentReference => 'path' in r).map(r=>r.path);
      return {authors,paths};
    }, {readOnly:true});
    const fresh = await read();
    expect(fresh.authors.map(a=>a?.handle)).toEqual([...ids,ids[0]]);
    expect(fresh.paths.sort()).toEqual(ids.map(id=>'beta2Accounts/'+id).sort());
    const edit=db.batch();
    edit.set(db.doc('members/tester0'),{enabled:true}); // old record without status
    edit.update(db.doc('members/tester2'),{enabled:false});
    edit.update(db.doc('members/tester33'),{status:'disabling'});
    edit.delete(db.doc('members/tester63'));
    edit.set(db.doc('beta2Accounts/tester27/blocks/viewer'),{});
    edit.set(db.doc('beta2Accounts/viewer/blocks/tester45'),{});
    await edit.commit();
    const changed=await read();
    expect(changed.authors.flatMap((a,i)=>a?[]:[i])).toEqual([2,27,33,45,63]);
    vi.stubEnv('TRIPMATE_LIST_READS','off');
    expect((await read()).authors).toEqual(changed.authors);
  },20000);

  it('keeps financial/current and reverse blocks distinct, including duplicates, retries and failures',async()=>{
    const refs=Array.from({length:37},(_,i)=>db.doc('beta2Trips/t'+i+'/financial/current'));
    await Promise.all([refs[2].set({amount:10}),refs[36].set({amount:30})]);
    const load=()=>db.runTransaction(async tx=>{
      const reader=listReader(db,tx);
      const docs=await Promise.all([...refs,refs[2]].map(ref=>optionalDoc(reader,ref)));
      return docs.flatMap((doc,i)=>doc?[[i,doc.get('amount')]]:[]);
    },{readOnly:true});
    expect(await load()).toEqual([[2,10],[36,30],[37,10]]);
    await refs[2].delete();
    expect(await load()).toEqual([[36,30]]);
    await expect(db.runTransaction(tx=>{
      vi.spyOn(tx,'get').mockRejectedValueOnce(Error('unavailable'));
      return blocked(db,listReader(db,tx),'from','to');
    },{readOnly:true})).rejects.toThrow('unavailable');
  });

  it.each([true,false])('proves a search window again on insertion, edit, opt-in and removal (member %s)',async member=>{
    const coll=db.collection('posts'+member);
    const query=member?coll:coll.where('visibility','==','public');
    const batch=db.batch();
    for(let i=10;i<34;i++)batch.set(coll.doc('p'+i),{visibility:'public',distribute:i===23});
    await batch.commit();
    let scans=0;
    const read=()=>db.runTransaction(async tx=>{
      const page=await searchWindow(db,tx,query,'p10',member,()=>{
        scans++;
        return readPage(query,'p10',20,tx);
      });
      return [page.nextCursor,...page.rows.filter(d=>d.get('distribute')!==false).map(d=>[d.id,d.get('body')])];
    },{readOnly:true});
    const original=await read();
    expect(original).toEqual(['p30',['p23',undefined]]);
    expect(await read()).toEqual(original);
    expect(scans).toBe(1);
    await coll.doc('p23').update({body:'mới'});
    expect(await read()).toEqual(['p30',['p23','mới']]);
    await coll.doc('p15').update({distribute:true});
    expect(await read()).toEqual(['p30',['p15',undefined],['p23','mới']]);
    await coll.doc('p11b').set({visibility:'public'});
    expect(await read()).toEqual(['p29',['p11b',undefined],['p15',undefined],['p23','mới']]);
    await coll.doc('p15').delete();
    expect(await read()).toEqual(['p30',['p11b',undefined],['p23','mới']]);
    await coll.doc('p11b').update({visibility:'private'});
    const changed=await read();
    vi.stubEnv('TRIPMATE_LIST_READS','off');
    expect(await read()).toEqual(changed);
  });

  it('preserves the newest 200 jobs and excludes records without a queue time',async()=>{
    const read=()=>db.runTransaction(tx=>retrySample(db,tx),{readOnly:true});
    const jobs=db.collection('discJobs');
    expect(await read()).toEqual({retries:0,sampled:false});
    const batch=db.batch();
    for(let i=0;i<200;i++)batch.set(jobs.doc('q'+i),{attempts:i===0?3:i===7?2:i%2,queuedAt:i});
    await batch.commit();
    expect(await read()).toEqual({retries:3,sampled:false});
    await jobs.doc('legacy').set({attempts:4});
    expect(await read()).toEqual({retries:3,sampled:false});
    await jobs.doc('q200').set({attempts:1,queuedAt:200});
    expect(await read()).toEqual({retries:1,sampled:true});
  });
});
