import {randomUUID} from 'node:crypto';
import {it,expect} from 'vitest';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {serveHosted} from '../src/disc/feed.ts';

it.skipIf(!usesFirebaseEmulators())('revalidates hosted suggestions across pages, hides, opt-outs, blocks and private sources',async()=>{
  const {db}=getFirebaseAdmin();
  const suffix=randomUUID(),owner='author-'+suffix,reader='reader-'+suffix;
  const ref=db.doc('beta2Posts/0000-'+suffix),author=db.doc('beta2Accounts/'+owner);
  const hidden=db.doc('beta2Accounts/'+reader+'/hiddenPosts/'+ref.id);
  const block=author.collection('blocks').doc(reader);
  const prefs=db.doc('beta2Accounts/'+reader+'/settings/discovery');
  const member=db.doc('members/'+owner);
  const media=db.doc('beta2Media/'+suffix);
  const read=(uid?:string)=>serveHosted(db,uid,{session:suffix});
  const ids=async(uid?:string)=>(await read(uid)).items.map(c=>c.id);
  try{
    await Promise.all([author.set({handle:'disctest',displayName:'TripMate'}),member.set({enabled:true}),
      ref.set({uid:owner,visibility:'public',createdAt:Date.now(),kind:'status',placeIds:['ha-long'],mediaIds:[],
        body:'Kinh nghiệm đi du lịch Hạ Long, nên đi kayak lúc 6h, vé vào cửa 50k.',revision:1})]);
    expect(await ids()).toContain(ref.id);
    const first=await serveHosted(db,reader,{session:suffix,limit:2});
    const next=()=>serveHosted(db,reader,{session:suffix,limit:2,cursor:first.nextCursor!});
    expect(first.nextCursor).toBeTruthy();
    const second=await next();
    expect(new Set([...first.items,...second.items].map(c=>c.id)).size).toBe(4);
    await hidden.set({at:Date.now()});
    expect(await ids(reader)).not.toContain(ref.id);
    await expect(next()).rejects.toMatchObject({status:409});
    await hidden.delete();
    await block.set({enabled:true});
    expect(await ids(reader)).not.toContain(ref.id);
    await block.delete();
    await prefs.set({version:1,personalized:true,prefer:['Biển đảo'],less:[],authors:[],hidden:[],dismissed:['place:ha-long']});
    const page=await read(reader);
    expect(page.items.some(c=>c.id===ref.id && c.reason.includes('Biển đảo'))).toBe(true);
    expect(page.items.some(c=>c.id==='ha-long')).toBe(false);
    await ref.update({distribute:false});
    expect(await ids()).not.toContain(ref.id);
    await ref.update({distribute:true,kind:'photo',mediaIds:[suffix]});
    expect(await ids()).not.toContain(ref.id);
    await media.set({scope:'post',uid:owner,postId:ref.id,sha256:'a'.repeat(64)});
    expect((await read()).items.find(c=>c.id===ref.id)?.cover).toBe(suffix);
    await media.update({retiring:true});
    expect(await ids()).not.toContain(ref.id);
    await ref.update({kind:'status',mediaIds:[],visibility:'private'});
    expect(await ids(owner)).not.toContain(ref.id);
    await ref.update({visibility:'public',body:'Inbox đặt tour ngay ở Hạ Long, giá 50k. Du lịch, đi kayak lúc 6h.'});
    expect(await ids()).not.toContain(ref.id);
    const related=await serveHosted(db,undefined,{session:suffix,surface:'related',placeId:'ha-long'});
    expect(related.items.every(c=>c.id!=='ha-long')).toBe(true);
    expect((await db.doc('discJobs/post_'+ref.id).get()).exists).toBe(false);
  }finally{
    await Promise.all([ref,author,member,media,prefs,hidden,block].map(doc=>doc.delete()));
  }
},30000);
