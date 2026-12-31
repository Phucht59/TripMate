import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Firestore} from 'firebase-admin/firestore';
import {afterAll,afterEach,beforeAll,describe,expect,it,vi} from 'vitest';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {attachedPairs,rememberByline} from '../src/list-proofs.ts';
import {listReader} from '../src/list-reader.ts';
import {enabledAuthors,readPreviewBatch} from '../src/community.ts';
import {pinPage} from '../src/inbox-pins.ts';

describe.skipIf(!usesFirebaseEmulators())('Bounded opening reads',()=>{
  let db:Firestore;
  beforeAll(()=>{
    db=new Firestore({projectId:'demo-tripmate-foundation',databaseId:'open-'+randomUUID()});
  });
  afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks()});
  afterAll(async()=>{await db?.terminate()});

  it('checks exact author/name pairs, replacements, deletions, disables and blocks in the current snapshot',async()=>{
    const ids=Array.from({length:34},(_,i)=>'writer'+i);
    const batch=db.batch();
    for(const id of ids){
      const author={handle:id,displayName:'Bạn '+id};
      rememberByline(db,id,author);
      batch.set(db.doc('members/'+id),{enabled:true,status:'active'});
      batch.set(db.doc('beta2Accounts/'+id),author);
    }
    await batch.commit();
    const current=()=>db.runTransaction(async tx=>{
      const reads=vi.spyOn(tx,'getAll');
      const authors=await enabledAuthors(db,ids,'reader',listReader(db,tx));
      return {authors,batches:reads.mock.calls.length};
    },{readOnly:true});
    const first=await current();
    expect(first.authors.map(a=>a?.handle)).toEqual(ids);
    expect(first.batches).toBe(0);
    const change=db.batch();
    change.update(db.doc('beta2Accounts/writer1'),{displayName:'Bạn writer2'});
    change.update(db.doc('beta2Accounts/writer2'),{displayName:'Bạn writer1'});
    change.set(db.doc('beta2Accounts/writer3/blocks/reader'),{});
    change.set(db.doc('beta2Accounts/reader/blocks/writer4'),{});
    change.delete(db.doc('beta2Accounts/writer5'));
    change.update(db.doc('members/writer31'),{enabled:false});
    await change.commit();
    const next=await current();
    expect(next.authors[1]?.displayName).toBe('Bạn writer2');
    expect(next.authors.flatMap((a,i)=>!a?[i]:[])).toEqual([3,4,5,31]);
    vi.stubEnv('TRIPMATE_LIST_PROOFS','off');
    expect((await current()).authors).toEqual(next.authors);
  },20000);

  it('keeps exact attachment pairs across batches, detects retirement and honors legacy false values',async()=>{
    const pairs=Array.from({length:40},(_,i)=>({ref:db.doc('beta2Media/pair'+i),postId:'album'+i}));
    const load=async()=>{
      const matches=await attachedPairs(db,listReader(db),[...pairs,pairs[4]]);
      return pairs.flatMap(({ref,postId},i)=>matches.get(ref.path)===postId?[]:[i]);
    };
    const batch=db.batch();
    for(const {ref,postId} of pairs)batch.set(ref,{postId});
    await batch.commit();
    expect(await load()).toEqual([]);
    await Promise.all([pairs[1].ref.update({postId:pairs[2].postId}),pairs[2].ref.update({postId:pairs[1].postId}),
      pairs[4].ref.delete(),pairs[8].ref.update({removedAt:0,retiring:false})]);
    expect(await load()).toEqual([1,2,4]);
    await pairs[32].ref.update({retiring:true});
    expect(await load()).toEqual([1,2,4,32]);
    await pairs[32].ref.set({postId:'album32'});
    await pairs[33].ref.update({removedAt:Date.now()});
    expect(await load()).toEqual([1,2,4,33]);
  },20000);

  it('falls back to exact document reads when retirement indexes are dense',async()=>{
    const dense=new Firestore({projectId:'demo-tripmate-foundation',databaseId:'dense-'+randomUUID()});
    try{
      const batch=dense.batch();
      const pairs=Array.from({length:38},(_,i)=>({ref:dense.doc('beta2Media/image'+i),postId:'post'+i}));
      pairs.forEach(({ref,postId},i)=>batch.set(ref,{postId,...(i>=5 && {removedAt:42})}));
      await batch.commit();
      const reader=listReader(dense);
      const pointReads=vi.spyOn(reader,'getAll');
      const rows=await attachedPairs(dense,reader,pairs);
      expect(pointReads).toHaveBeenCalledTimes(2);
      expect(rows.size).toBe(5);
      expect(rows.get(pairs[4].ref.path)).toBe(pairs[4].postId);
      expect(rows.has(pairs[5].ref.path)).toBe(false);
    }finally{await dense.terminate()}
  },20000);

  it('checks every preview again after storage and isolates a revoked or replaced attachment',async()=>{
    const file=await readFile(new URL('../../../apps/web/public/assets/catalog/ha-long.webp',import.meta.url));
    const digest={bytes:file.length,sha256:createHash('sha256').update(file).digest('hex')};
    const uids=['a','b','c','d','e'].map(ch=>'tm-ed-v1-'+ch.repeat(20));
    const items=uids.map((_,i)=>({postId:'post'+i,mediaId:'pic'+i}));
    const batch=db.batch();
    batch.set(db.doc('members/testviewer'),{enabled:true,status:'active'});
    uids.forEach((uid,i)=>{
      const {postId,mediaId}=items[i];
      const identity={...digest,uid,postId,editionKey:'test',editorialFile:true};
      batch.set(db.doc('members/'+uid),{enabled:true,status:'active'});
      batch.set(db.doc('beta2Accounts/'+uid),{handle:'peer'+i,displayName:'Peer'});
      batch.set(db.doc('beta2Posts/'+postId),{uid,createdAt:1,kind:'photo',body:'',visibility:'public',mediaIds:[mediaId],placeIds:[]});
      batch.set(db.doc('beta2Media/'+mediaId),identity);
      batch.set(db.doc('beta2EditorialFiles/'+mediaId),{...identity,file});
    });
    await batch.commit();
    const real=db.runTransaction.bind(db);
    vi.spyOn(db,'runTransaction').mockImplementationOnce(async(callback,options)=>{
      await Promise.all([
        db.doc('beta2Accounts/'+uids[0]+'/blocks/testviewer').set({}),
        db.doc('beta2Media/pic1').update({retiring:true}),
        db.doc('beta2Posts/post2').update({visibility:'private'}),
        db.doc('beta2Media/pic3').update({sha256:'changed'}),
      ]);
      return real(callback,options);
    });
    const frame=await readPreviewBatch(db,'testviewer',items);
    const end=frame.indexOf(10);
    expect(JSON.parse(frame.toString('utf8',0,end))).toEqual([0,0,0,0,file.length]);
    expect(frame.subarray(end+1).equals(file)).toBe(true);
    await db.doc('members/testviewer').update({enabled:false});
    expect((await readPreviewBatch(db,'testviewer',items)).toString()).toBe('[0,0,0,0,0]\n');
  },20000);

  it('retains original pin and recent order across a short head and rejects a stale cursor',async()=>{
    const account=db.doc('beta2Accounts/directory');
    const ids=Array.from({length:42},(_,i)=>'channel'+String(i).padStart(2,'0'));
    const batch=db.batch();
    batch.set(account,{inboxPins:{revision:1,ids:ids.slice(35,38)},inboxRecent:{revision:4,ids:ids.slice(32).reverse()}});
    for(const id of ids)batch.set(account.collection('threads').doc(id),{box:'main'});
    await batch.commit();
    const read=(cursor?:string,n=20)=>db.runTransaction(tx=>pinPage(db,tx,account.id,cursor,n),{readOnly:true});
    const head=await read(undefined,8);
    const result=[...head.ids];
    let cursor=head.nextCursor;
    while(cursor && result.length<=42){
      const next=await read(cursor);
      result.push(...next.ids);
      cursor=next.nextCursor;
    }
    expect(result).toEqual([...new Set([...ids.slice(35,38),...ids.slice(32).reverse(),...ids])]);
    await account.update({'inboxRecent.revision':5});
    await expect(read(head.nextCursor!)).rejects.toMatchObject({status:409});
  },20000);
});
