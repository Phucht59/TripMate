import type {DocumentData,Firestore} from 'firebase-admin/firestore';
import {afterEach,expect,it,vi} from 'vitest';
import {readCommunityPage} from '../src/community.ts';

afterEach(()=>vi.unstubAllEnvs());
const id=(n:number)=>'post'+String(n).padStart(3,'0');
const size=109;

// Count requested documents including misses and the minimum one per query.
// No storage calls, image byte reads or per-request middleware are simulated.
function fixture(){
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
  const counts={documents:0,windows:[] as number[]};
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
        if(operator==='in' && Array.isArray(value))filter=key=>value.includes(doc(key).id);
        else if(field==='visibility' && operator==='==')filter=key=>data.get(key)?.visibility===value;
        else throw Error('Unexpected query');
        return this;
      },
      async get(){
        const docs=Array.from(data.keys()).filter(key=>key.slice(0,key.lastIndexOf('/'))===path &&
          doc(key).id>after && filter(key)).sort().slice(0,limit).map(snapshot);
        if(path==='beta2Posts')counts.windows.push(limit);
        counts.documents+=Math.max(1,docs.length);
        return {docs,size:docs.length};
      },
    };
  }
  const store={doc,collection,async getAll(...refs:{path:string}[]){
    counts.documents+=refs.length;
    return refs.map(ref=>snapshot(ref.path));
  }} as unknown as Firestore;
  return {data,counts,read:(user?:string,cursor?:string,restore?:'3'|'4')=>
    readCommunityPage(store,user,{mode:'for-you',cursor,restore})};
}

it.each([false,true])('keeps M9 ranking, disjoint raw cursors and stable replay for member=%s',async member=>{
  const {counts,read}=fixture();
  const user=member?'reader':undefined,width=member?24:8;
  const first=await read(user);
  expect(counts.windows).toEqual([width]);
  // Each row has a unique author and one attachment. Include two block
  // checks per member, the consent record and three bounded queries.
  expect(counts.documents).toBe(member?24*6+4:8*4);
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
