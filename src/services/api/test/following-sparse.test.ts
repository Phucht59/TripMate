import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { afterEach, expect, it, vi } from 'vitest';
import { readCommunityPage } from '../src/community.ts';

afterEach(() => vi.unstubAllEnvs());

function directory() {
  vi.stubEnv('TRIPMATE_BOUNDED_FOLLOWING', 'on');
  const data = new Map<string, DocumentData>();
  const reads: string[] = [];
  const queries: [string,number][] = [];
  const follows = 'beta2Accounts/linh/following/';
  // The active author is beyond the 61-ID probe, not part of its sample.
  for (let i=0; i<61; i++) data.set(follows+'a'+i,{});
  data.set(follows+'tam',{});
  data.set('beta2Accounts/tam',{handle:'tam', displayName:'Tâm'});
  data.set('members/tam',{enabled:true});
  const post = (i:number) => 'post'+String(i).padStart(3,'0');
  for (let i=0; i<144; i++) data.set('beta2Posts/'+post(i),{
    uid:i<80?'other':'tam', kind:'status', createdAt:1000-i, placeIds:[], mediaIds:[],
    visibility:i<80?'public':'followers', body:'Đường đi ven biển',
  });
  const doc = (path:string) => ({path,id:path.split('/').at(-1)!});
  const snapshot = (path:string) => ({
    id:doc(path).id, ref:doc(path), exists:data.has(path), data:()=>data.get(path),
  });
  const collection = (path:string) => {
    let after='', size=Infinity, filter:string[]|undefined;
    return {
      doc:(id:string)=>doc(path+'/'+id),
      select(){ return this; }, orderBy(){ return this; },
      startAfter(id:string){ after=id; return this; },
      limit(n:number){ size=n; return this; },
      where(_field:unknown, comparison:string, values:string[]){
        expect(comparison).toBe('in');
        filter=values;
        return this;
      },
      async get(){
        queries.push([path,size]);
        const docs = [...data.keys()].sort().filter(key =>
          key.slice(0,key.lastIndexOf('/'))===path && doc(key).id>after &&
          (!filter || filter.includes(doc(key).id))).slice(0,size).map(snapshot);
        return {docs,size:docs.length};
      },
    };
  };
  const store = {doc,collection,async getAll(...refs:{path:string}[]){
    reads.push(...refs.map(r=>r.path));
    return refs.map(r=>snapshot(r.path));
  }} as unknown as Firestore;
  const read = (cursor?:string, restore?:'4') => readCommunityPage(store,'linh',{mode:'following',cursor,restore});
  return {data,reads,queries,post,read,follows};
}

it('skips four unrelated windows, respects hidden posts and resumes at the first complete matching window', async () => {
  const {data,reads,queries,post,read,follows}=directory();
  data.set('beta2Accounts/linh/hiddenPosts/'+post(82),{});
  const page=await read();
  expect(page.items).toHaveLength(19);
  expect(page.items[0].id).toBe(post(80));
  expect(page.items.some(p=>p.id===post(82))).toBe(false);
  expect(page.nextCursor).toBe(post(99));
  expect(queries.filter(([path])=>path==='beta2Posts').map(([,size])=>size)).toEqual([20,80]);
  expect(queries[0][1]).toBe(61);
  expect(reads.filter(path=>path.startsWith(follows))).toEqual([follows+'other',follows+'tam']);
  const restored=await read(undefined,'4');
  expect(restored).toEqual(page);
  const second=await read(page.nextCursor!);
  expect(second.items[0].id).toBe(post(100));
  expect(second.items).toHaveLength(20);
  data.set('beta2Accounts/tam/blocks/linh',{});
  expect((await read(page.nextCursor!)).items).toEqual([]);
  data.delete('beta2Accounts/tam/blocks/linh');
  data.delete(follows+'tam');
  expect((await read(page.nextCursor!)).items).toEqual([]);
});

it('never walks past 100 unrelated rows and never drops results already fetched by the lookahead', async () => {
  const {data,post,read}=directory();
  for (let i=80;i<105;i++) data.get('beta2Posts/'+post(i))!.visibility='private';
  const empty=await read();
  expect(empty.items).toEqual([]);
  expect(empty.nextCursor).toBe(post(99));
  expect((await read(empty.nextCursor!)).items[0].id).toBe(post(105));
  data.get('beta2Posts/'+post(21))!.uid='tam';
  data.get('beta2Posts/'+post(44))!.uid='tam';
  const one=await read();
  expect(one.items.map(p=>p.id)).toEqual([post(21)]);
  expect(one.nextCursor).toBe(post(39));
  expect((await read(one.nextCursor!)).items.map(p=>p.id)).toEqual([post(44)]);
});
