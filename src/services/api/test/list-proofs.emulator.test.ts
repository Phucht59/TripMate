import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {Firestore} from 'firebase-admin/firestore';
import {afterAll,afterEach,beforeAll,describe,expect,it,vi} from 'vitest';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {attachedPairs,rememberByline,unscopedProfiles} from '../src/list-proofs.ts';
import {listReader} from '../src/list-reader.ts';
import {enabledAuthors,readPage,readPreviewBatch,readPost} from '../src/community.ts';
import {savedWindow} from '../src/saved-window.ts';
import {pinPage} from '../src/inbox-pins.ts';
import {resolveChat} from '../src/inbox.ts';

describe.skipIf(!usesFirebaseEmulators())('Bounded opening reads',()=>{
  let db:Firestore;
  beforeAll(()=>{
    db=new Firestore({projectId:'demo-tripmate-foundation',databaseId:'open-'+randomUUID()});
  });
  afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks()});
  afterAll(async()=>{await db?.terminate()});

  it('rechecks each block direction and account on every direct history page',async()=>{
    const room='historyAB', viewer='readerA', peer='readerB';
    const member=db.doc('members/'+peer);
    await member.set({enabled:true,status:'active'});
    await db.doc('beta2Threads/'+room).set({people:[viewer,peer]});
    const load=()=>db.runTransaction(tx=>resolveChat(db,listReader(db,tx),room,viewer),{readOnly:true});
    for(const path of ['readerA/blocks/readerB','readerB/blocks/readerA']){
      expect((await load()).kind).toBe('direct');
      const ref=db.doc('beta2Accounts/'+path);
      await ref.set({});
      await expect(load()).rejects.toMatchObject({code:'unavailable'});
      await ref.delete();
    }
    await member.update({status:'disabling'});
    await expect(load()).rejects.toMatchObject({code:'unavailable'});
    await member.delete();
    await expect(load()).rejects.toMatchObject({code:'unavailable'});
  });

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

  it('gates prepared covers after archive reads and refuses an edited file, a block or a scope change',async()=>{
    const image=await readFile(new URL('../../../apps/web/public/assets/catalog/ha-long.webp',import.meta.url));
    const owner='tm-ed-v1-'+'9'.repeat(20);
    const viewer='archiveviewer';
    const postId='archivepost',mediaId='licensed';
    const pointer={postId,mediaId};
    const meta={uid:owner,postId,bytes:image.length,sha256:createHash('sha256').update(image).digest('hex'),editionKey:'e2',editorialFile:true};
    const post={uid:owner,createdAt:2,kind:'photo',body:'',visibility:'public',mediaIds:[mediaId],placeIds:[]};
    const parent=db.doc('beta2Posts/'+postId),block=db.doc('beta2Accounts/'+viewer+'/blocks/'+owner);
    const batch=db.batch();
    batch.set(db.doc('members/'+owner),{enabled:true,status:'active'});
    batch.set(db.doc('members/'+viewer),{enabled:true,status:'active'});
    batch.set(db.doc('beta2Accounts/'+owner),{handle:'archived',displayName:'Album'});
    batch.set(parent,post);
    batch.set(db.doc('beta2Media/'+mediaId),meta);
    batch.set(db.doc('beta2EditorialFiles/'+mediaId),{...meta,file:image});
    await batch.commit();
    expect(await readPost(db,postId,post,viewer)).toBeTruthy();
    const read=()=>readPreviewBatch(db,viewer,[pointer]);
    const real=db.runTransaction.bind(db);
    vi.spyOn(db,'runTransaction').mockImplementationOnce(async(callback,options)=>{
      await block.set({});
      return real(callback,options);
    });
    expect((await read()).toString()).toBe('[0]\n');
    await block.delete();
    const ok=await read();
    expect(ok.subarray(ok.indexOf(10)+1).equals(image)).toBe(true);
    await parent.update({visibility:'private'});
    expect((await read()).toString()).toBe('[0]\n');
    await parent.update({visibility:'public'});
    await db.doc('beta2Media/'+mediaId).update({sha256:'changed'});
    const changed=await read();
    expect(changed.toString()).toMatch(/^\[(-1|0)\]\n$/);
  },20000);

  it('checks exact portrait ownership, group and moderation even after a clean directory',async()=>{
    const peers=Array.from({length:8},(_,i)=>({uid:'viewer'+i,name:'public'+i}));
    const ref=(i:number)=>db.doc('beta2Profiles/'+peers[i].name);
    const batch=db.batch();
    peers.forEach((person,i)=>batch.set(ref(i),{uid:person.uid}));
    await batch.commit();
    const read=()=>db.runTransaction(tx=>unscopedProfiles(db,tx,peers),{readOnly:true});
    expect(await read()).toBe(true);
    await ref(0).update({groupId:'family'});
    expect(await read()).toBe(false);
    await ref(0).set({uid:peers[0].uid,moderationUntil:Date.now()+5000});
    expect(await read()).toBe(false);
    await ref(0).set({uid:peers[1].uid});
    await ref(1).set({uid:peers[0].uid});
    expect(await read()).toBe(false);
  });

  it('checks the current range on every repeated cursor, including same-size replacement and stale recent IDs',async()=>{
    const account=db.doc('beta2Accounts/scrollreader');
    const ids=Array.from({length:20},(_,i)=>'thread'+String(i).padStart(2,'0'));
    const ref=(id:string)=>account.collection('threads').doc(id);
    const batch=db.batch();
    batch.set(account,{});
    ids.forEach(id=>batch.set(ref(id),{box:'main'}));
    await batch.commit();
    const read=(cursor?:string,n=20)=>db.runTransaction(tx=>pinPage(db,tx,account.id,cursor,n),{readOnly:true});
    const head=await read(undefined,8);
    expect((await read(head.nextCursor!)).ids).toEqual(ids.slice(8));
    expect((await read(head.nextCursor!)).ids).toEqual(ids.slice(8));
    await db.batch().update(ref(ids[11]),{box:'waiting'}).set(ref('thread21'),{box:'main'}).commit();
    const tail=await read(head.nextCursor!);
    expect(tail.ids).toEqual([...ids.slice(8).filter(id=>id!==ids[11]),'thread21']);
    const active=[...head.ids,...tail.ids].reverse();
    await account.update({inboxRecent:{ids:active,revision:1}});
    const open=await read(undefined,8);
    expect((await read(open.nextCursor!)).ids).toEqual(active.slice(8));
    await ref('thread22').set({box:'main'});
    expect((await read(open.nextCursor!)).ids).toEqual([...active.slice(8),'thread22']);
  },20000);

  it.each([true,false])('verifies the saved page boundary, exact targets, folder changes and missing collection fields (legacy %s)',async legacy=>{
    const scope=legacy?'old':'organized';
    const saved=db.collection('beta2Accounts/'+scope+'/saved');
    const keys=Array.from({length:20},(_,i)=>'s'+String(i).padStart(2,'0'));
    const item=(id:string)=>({kind:'post',id,...(!legacy && {collectionId:'default'})});
    const batch=db.batch();
    for(const key of keys)batch.set(saved.doc(key),item('post'+key));
    await batch.commit();
    let reads=0;
    const get=(cursor?:string,n=20)=>savedWindow(db,scope,saved,cursor,n,()=>{
      reads++;
      return readPage(saved,cursor,n);
    });
    await get();
    const head=await get(undefined,6);
    const next=await get(head.nextCursor!);
    expect(next.nextCursor).toBeNull();
    expect(next.rows.map(r=>r.key)).toEqual(keys.slice(6));
    expect(reads).toBe(1);
    await saved.doc('s12').update({id:'replacement'});
    expect((await get(head.nextCursor!)).rows[6].id).toBe('replacement');
    await saved.doc('s12').update({collectionId:'family'});
    expect((await get(head.nextCursor!)).rows[6].collectionId).toBe('family');
    await db.batch().delete(saved.doc('s16')).set(saved.doc('s20'),item('fresh')).commit();
    expect((await get(head.nextCursor!)).rows.at(-1)?.id).toBe('fresh');
    await saved.doc('s21').set(item('last'));
    expect((await get(head.nextCursor!)).rows.at(-1)?.id).toBe('last');
    await saved.doc('s00a').set(item('insert'));
    expect((await get(undefined,6)).rows[1].id).toBe('insert');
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
