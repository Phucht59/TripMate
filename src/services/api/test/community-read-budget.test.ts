import type {DocumentData,Firestore} from 'firebase-admin/firestore';
import {afterEach,expect,it,vi} from 'vitest';
import {readCommunityPage} from '../src/community.ts';
import {writeKey} from '../src/accounts.ts';

afterEach(()=>vi.unstubAllEnvs());
const id=(n:number)=>'post'+String(n).padStart(3,'0');
const size=109;

// Count requested documents including misses and the minimum one per query.
// No storage calls, image byte reads or per-request middleware are simulated.
function fixture(compact=false){
  vi.stubEnv('TRIPMATE_COMPACT_FEED',compact?'on':'off');
  vi.stubEnv('TRIPMATE_COMMUNITY_HEAD','on');
  vi.stubEnv('TRIPMATE_RANKED_FEED','on');
  vi.stubEnv('TRIPMATE_COMMUNITY_RANKING','on');
  const data=new Map<string,DocumentData>();
  const editorial='tm-ed-v1-'+'a'.repeat(20);
  for(let i=0;i<size;i++){
    const uid=i===0?editorial:'author'+i;
    data.set('members/'+uid,{enabled:true});
    data.set('beta2Accounts/'+uid,{handle:'traveler'+i,displayName:'An'});
    data.set('beta2Posts/'+id(i),{uid,body:'Điểm ngắm hoàng hôn',visibility:'public',createdAt:1000-i,
      mediaIds:['asset'+i],kind:'photo',placeIds:['hoi-an']});
    data.set('beta2Media/asset'+i,{postId:id(i)});
  }
  const counts={documents:0,windows:[] as number[],queries:[] as string[],batches:[] as string[][]};
  const failures=new Set<string>();
  const doc=(path:string)=>({path,id:path.split('/').at(-1)!,collection:(name:string)=>collection(path+'/'+name)});
  const snapshot=(path:string)=>({id:doc(path).id,ref:doc(path),exists:data.has(path),
    data:()=>data.get(path),get:(field:string)=>data.get(path)?.[field]});
  function collection(path:string){
    let limit=Infinity,after='',filter:(key:string)=>boolean=()=>true;
    return {
      doc:(name:string)=>doc(path+'/'+name),
      orderBy(){return this},select(){return this},
      limit(n:number){limit=n;return this},
      startAfter(cursor:string){after=cursor;return this},
      where(field:unknown,operator:string,value:string|string[]){
        if(operator==='in' && Array.isArray(value)){
          if(!value.length || value.length>30)throw Error('Unbounded membership lookup');
          filter=key=>value.includes(doc(key).id);
        }
        else if(field==='visibility' && operator==='==')filter=key=>data.get(key)?.visibility===value;
        else throw Error('Unexpected query');
        return this;
      },
      async get(){
        counts.queries.push(path);
        if(failures.has(path))throw Error('Read failed');
        const docs=Array.from(data.keys()).filter(key=>key.slice(0,key.lastIndexOf('/'))===path &&
          doc(key).id>after && filter(key)).sort().slice(0,limit).map(snapshot);
        if(path==='beta2Posts')counts.windows.push(limit);
        counts.documents+=Math.max(1,docs.length);
        return {docs,size:docs.length};
      },
    };
  }
  const store={doc,collection,collectionGroup(name:string){
    if(name!=='blocks')throw Error('Unexpected group');
    return {where(_field:unknown,operator:string,refs:{path:string}[]){
      if(operator!=='in'||!refs.length||refs.length>30)throw Error('Unbounded reverse lookup');
      return {select(){return this},async get(){
        counts.queries.push('reverse');
        if(failures.has('reverse'))throw Error('Reverse check failed');
        const docs=refs.filter(ref=>data.has(ref.path)).map(ref=>snapshot(ref.path));
        counts.documents+=Math.max(1,docs.length);
        return {docs};
      }};
    }};
  },async getAll(...refs:{path:string}[]){
    counts.batches.push(refs.map(ref=>ref.path));
    counts.documents+=refs.length;
    return refs.map(ref=>snapshot(ref.path));
  }} as unknown as Firestore;
  return {data,counts,failures,read:(user?:string,cursor?:string,restore?:'1'|'2'|'3'|'4')=>
    readCommunityPage(store,user,{mode:'for-you',cursor,restore})};
}

it('loads only the current readers bookmark flags without affecting ranking, cursors or guest data',async()=>{
  const {data,read}=fixture();
  const target=id(2);
  const key='beta2Accounts/reader/saved/'+writeKey('post',target);
  data.set(key,{id:target,kind:'post'});
  data.set('beta2Accounts/reader/saved/'+writeKey('post',id(4)),{id:id(4),kind:'guide'});
  data.get('beta2Posts/'+id(1))!.viewerSaved=true;
  const marked=await read('reader');
  expect(marked.items.filter(row=>row.viewerSaved).map(row=>row.id)).toEqual([target]);
  expect((await read('other')).items.every(row=>row.viewerSaved===false)).toBe(true);
  expect((await read()).items.every(row=>row.viewerSaved===undefined)).toBe(true);
  data.delete(key);
  expect((await read('reader')).items.every(row=>row.viewerSaved===false)).toBe(true);
  vi.stubEnv('TRIPMATE_SCROLL_READS','off');
  const classic=await read('reader');
  expect(marked.nextCursor).toEqual(classic.nextCursor);
  expect(marked.items.map(row=>({...row,viewerSaved:undefined}))).toEqual(classic.items);
});

it('bounds eager markers on dense pages without clipping the saved-place signal',async()=>{
  const {data,read,counts}=fixture(true);
  const root='beta2Accounts/reader/saved/';
  data.set(root+'hoi-an',{kind:'place',id:'hoi-an'});
  for(let i=0;i<24;i++)data.set(root+writeKey('post',id(i)),{id:id(i),kind:'post'});
  const first=await read('reader');
  expect(first.items.filter(post=>post.viewerSaved)).toHaveLength(2);
  expect(first.items.every(post=>post.viewerSaved!==false)).toBe(true);
  const cost=counts.documents;
  vi.stubEnv('TRIPMATE_SCROLL_READS','off');
  const classic=await read('reader');
  expect(cost-(counts.documents-cost)).toBeLessThanOrEqual(2);
  expect(first.items.map(item=>({...item,viewerSaved:undefined}))).toEqual(classic.items);
  expect(first.nextCursor).toBe(classic.nextCursor);
});

it('reduces reads and replays every compact guest cursor',async()=>{
  const {read,counts}=fixture(true);
  const first=await read();
  expect(counts.windows).toEqual([4]);
  expect(counts.documents).toBe(4*4);
  expect(first.items[0].editorial).toBeUndefined();
  expect(first.items.some(row=>row.editorial)).toBe(true);
  const all=[...first.items];
  let cursor=first.nextCursor;
  for(const depth of ['1','2','3','4'] as const){
    const next=await read(undefined,cursor!);
    expect(next.items).toHaveLength(8);
    all.push(...next.items);
    cursor=next.nextCursor;
    const restored=await read(undefined,undefined,depth);
    expect(restored.items).toEqual(all);
    expect(restored.nextCursor).toBe(cursor);
    expect(restored.restoredPages).toBe(Number(depth));
  }
  while(cursor){
    const next=await read(undefined,cursor);
    all.push(...next.items);
    cursor=next.nextCursor;
  }
  expect(all.map(row=>row.id).sort()).toEqual(Array.from({length:size},(_,i)=>id(i)));
});

it.each([8,16,24])('expands sparse openings to %i without reading or ranking past the boundary',async width=>{
  const {read,counts,data}=fixture(true);
  const textCount=width===8?4:width-8;
  for(let i=0;i<textCount;i++)Object.assign(data.get('beta2Posts/'+id(i))!,{kind:'status',mediaIds:[],placeIds:[]});
  for(let i=width+3;i<size;i++)data.delete('beta2Posts/'+id(i));
  const first=await read();
  expect(counts.windows).toEqual([4,4,8,8].slice(0,width/8+1));
  expect(counts.documents).toBe(4*width-textCount);
  expect(first.nextCursor).toBe(id(width-1));
  const last=await read(undefined,first.nextCursor!);
  expect(last.items).toHaveLength(3);
  expect(last.nextCursor).toBeNull();
  const restored=await read(undefined,undefined,'1');
  expect(restored.items).toEqual([...first.items,...last.items]);
  expect(restored.nextCursor).toBeNull();
  data.get('beta2Posts/'+id(0))!.withdrawn=true;
  expect((await read()).items.map(p=>p.id)).not.toContain(id(0));
});

it.each([false,true])('keeps M9 ranking, disjoint raw cursors and stable replay for member=%s',async member=>{
  const {counts,read}=fixture();
  const user=member?'reader':undefined,width=member?24:8;
  const first=await read(user);
  if(process.env.REPORT_COMMUNITY_BENCHMARK==='1')console.info({member,reads:counts.documents,batches:counts.batches.length,queries:counts.queries.length});
  expect(counts.windows).toEqual([width]);
  // Incoming blocks now cost one bounded query when no author blocked the reader.
  expect(counts.documents).toBe(member?24*4+7:8*4);
  expect(first.items[0].editorial).toBeUndefined();
  expect(first.items.some(row=>row.editorial)).toBe(true);
  expect(first.nextCursor).toBe(id(width-1));
  const all=[...first.items];
  let cursor=first.nextCursor;
  while(cursor){
    const next=await read(user,cursor);
    expect(next.nextCursor===null || next.nextCursor>cursor).toBe(true);
    all.push(...next.items);
    cursor=next.nextCursor;
  }
  expect(all.map(row=>row.id).sort()).toEqual(Array.from({length:size},(_,i)=>id(i)));
  const depth=member?'3':'4';
  const restored=await read(user,undefined,depth);
  expect(restored.items).toEqual(all.slice(0,width*(1+Number(depth))));
  expect(restored.nextCursor).toBe(id(restored.items.length-1));
  expect(restored.restoredPages).toBe(Number(depth));
  if(member)expect(await read(user,undefined,'4')).toEqual(first);
  expect(Math.max(...counts.windows)).toBe(member?96:40);
});

it.each([16,24])('replays an expanded guest opening of %i without repeating or skipping posts',async width=>{
  const {data,read,counts}=fixture();
  for(let n=0;n<width-8;n++)Object.assign(data.get('beta2Posts/'+id(n))!,{kind:'status',mediaIds:[],placeIds:[]});
  const first=await read();
  expect(first.nextCursor).toBe(id(width-1));
  expect(counts.windows).toEqual([8,16]);
  const pages=[...first.items];
  let cursor=first.nextCursor;
  for(let n=0;n<4;n++){
    const result=await read(undefined,cursor!);
    cursor=result.nextCursor;
    pages.push(...result.items);
  }
  expect(new Set(pages.map(p=>p.id)).size).toBe(width+32);
  const restored=await read(undefined,undefined,'4');
  expect(restored.items).toEqual(pages);
  expect(restored.nextCursor).toBe(cursor);
  expect(restored.restoredPages).toBe(4);
  data.get('beta2Posts/'+id(10))!.withdrawn=true;
  expect((await read(undefined,undefined,'4')).items.map(p=>p.id)).not.toContain(id(10));
});

it('checks follow-only posts, reaction states and both block directions on every request',async()=>{
  const {data,counts,read,failures}=fixture();
  const viewer='beta2Accounts/reader/';
  for(let i=0;i<24;i++){
    const row=data.get('beta2Posts/'+id(i))!;
    row.visibility=i%2?'followers':'members';
    row.heartCount=1;
    data.set(viewer+'following/'+row.uid,{});
  }
  data.set(viewer+'hearts/'+id(5),{});
  const first=await read('reader');
  if(process.env.REPORT_COMMUNITY_BENCHMARK==='1')console.info({followers:true,reads:counts.documents,batches:counts.batches.length,queries:counts.queries.length});
  expect(first.items).toHaveLength(24);
  // One set of follow matches for access and ranking, one reverse check.
  expect(counts.documents).toBe(127);
  expect(counts.queries.filter(path=>path===viewer+'following')).toHaveLength(1);
  expect(counts.batches.flat().some(path=>path.startsWith(viewer+'following/'))).toBe(false);
  expect(first.items.every(post=>post.feedHint==='following')).toBe(true);
  expect(first.items.filter(post=>post.hearted).map(post=>post.id)).toEqual([id(5)]);
  data.delete(viewer+'following/author1');
  data.delete(viewer+'following/author2');
  data.set(viewer+'blocks/author3',{});
  data.set('beta2Accounts/author4/blocks/reader',{});
  data.set(viewer+'hiddenPosts/'+id(5),{});
  const second=await read('reader');
  expect(second.items).toHaveLength(19);
  expect(second.items.map(post=>post.id)).not.toContain(id(3));
  expect(second.items.map(post=>post.id)).not.toContain(id(4));
  expect(second.items.map(post=>post.id)).not.toContain(id(5));
  expect((await read('other')).items).toHaveLength(0);
  data.delete(viewer+'blocks/author3');
  data.delete('beta2Accounts/author4/blocks/reader');
  expect((await read('reader')).items).toHaveLength(21);
  failures.add(viewer+'blocks');
  await expect(read('reader')).rejects.toThrow('Read failed');
  failures.clear();
  failures.add('reverse');
  await expect(read('reader')).rejects.toThrow('Reverse check failed');
  failures.clear();
  failures.add(viewer+'following');
  await expect(read('reader')).rejects.toThrow('Read failed');
});

it('retains the same order and visibility as point reads across mixed reverse blocks',async()=>{
  const {data,read,counts}=fixture(true);
  for(const i of [2,3,35,71,93])data.set('beta2Accounts/author'+i+'/blocks/reader',{});
  data.set('beta2Accounts/reader/blocks/author6',{});
  data.set('beta2Accounts/reader/following/author7',{});
  data.set('beta2Accounts/reader/hearts/'+id(7),{});
  data.get('beta2Posts/'+id(7))!.heartCount=1;
  data.get('beta2Posts/'+id(5))!.uid='author2';
  const batch=await read('reader',undefined,'3');
  expect(counts.queries.filter(q=>q==='reverse')).toHaveLength(4);
  const before=counts.documents;
  vi.stubEnv('TRIPMATE_INCOMING_BLOCK_BATCH','off');
  expect(await read('reader',undefined,'3')).toEqual(batch);
  expect(counts.documents-before).toBeGreaterThan(before);
  vi.stubEnv('TRIPMATE_INCOMING_BLOCK_BATCH','on');
  data.delete('beta2Accounts/author2/blocks/reader');
  expect((await read('reader')).items.map(r=>r.id)).toEqual(expect.arrayContaining([id(2),id(5)]));
});

it('applies matches beyond the first 30 IDs without carrying access into other windows',async()=>{
  const {data,read}=fixture();
  for(const i of [31,64,94]){
    data.get('beta2Posts/'+id(i))!.visibility='followers';
    data.set('beta2Accounts/reader/following/author'+i,{});
    data.set('beta2Accounts/reader/blocks/author'+(i+1),{});
    data.set('beta2Accounts/author'+(i-1)+'/blocks/reader',{});
  }
  const restored=await read('reader',undefined,'3');
  const items=new Map(restored.items.map(row=>[row.id,row]));
  expect(restored.nextCursor).toBe(id(95));
  expect(items.size).toBe(90);
  for(const i of [31,64,94]){
    expect(items.get(id(i))?.feedHint).toBe('following');
    expect(items.has(id(i+1))).toBe(false);
    expect(items.has(id(i-1))).toBe(false);
  }
});

it('rechecks author, access, media and moderation without backfilling beyond the guest cursor',async()=>{
  const {data,read}=fixture();
  await read();
  data.get('members/author1')!.enabled=false;
  data.get('beta2Posts/'+id(2))!.withdrawn=true;
  data.get('beta2Posts/'+id(3))!.visibility='private';
  data.get('beta2Media/asset4')!.retiring=true;
  data.get('beta2Media/asset5')!.postId=id(6);
  data.delete('beta2Accounts/author6');
  data.get('beta2Posts/'+id(7))!.moderationUntil=Date.now()+60000;
  const next=await read();
  expect(next.items.map(row=>row.id).sort()).toEqual([id(0),id(8)]);
  expect(next.nextCursor).toBe(id(8));
});
