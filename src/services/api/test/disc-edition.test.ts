import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {discoverySchema,discoverPlaces,placeDetail,resolveEditorial} from '../src/place-detail.ts';
import {catalog,rememberWorld} from '../src/catalog.ts';
import {activeStory,ideaKey,requiresPersonalization,validateEdition} from '../src/disc/edition.ts';
import {editorial,venue,venueTopics} from '../src/disc/feed.ts';
import {diversify} from '../src/disc/rank.ts';
import {deliveryCache} from '../src/disc/delivery.ts';
import {needsVision} from '../src/disc/evidence.ts';
import {discoveryState} from '../src/accounts.ts';

const src=fileURLToPath(new URL('../../../',import.meta.url));
const now=Date.parse('2026-12-26T06:00:00Z');
const raw=()=>JSON.parse(readFileSync(src+'data/discovery-v2/edition.json','utf8'));
vi.mock('../src/disc/outbox.ts',async original=>({
  ...await original<typeof import('../src/disc/outbox.ts')>(),isolated:()=>true,
}));
function enable(){
  vi.spyOn(process,'cwd').mockReturnValue(src);
  vi.spyOn(Date,'now').mockReturnValue(now);
  vi.stubEnv('TRIPMATE_DISC_EDITION','on');
  vi.stubEnv('TRIPMATE_DISC','on');
  vi.stubEnv('TRIPMATE_DISC_RERANK','on');
  vi.stubEnv('TRIPMATE_PILOT_PLACES','off');
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs()});

it('matches the feed for every place and note without accepting withdrawn ideas or external pins',()=>{
  enable();
  const rows=editorial({session:'topics'});
  for(const [id,row] of rows)expect(venueTopics(id),id).toEqual(venue(row,id).topics);
  const {place,id}=raw().notes[0];
  const key=ideaKey(place,id);
  expect(venueTopics(key)).toBeDefined();
  expect(venueTopics(key+'__other')).toBeUndefined();
  vi.stubEnv('TRIPMATE_DISC_EDITION','off');
  expect(venueTopics(key)).toBeUndefined();
  expect(venueTopics(place)).toBeDefined();
  const external='world-remote';
  rememberWorld({...catalog.get(place)!,id:external});
  expect(catalog.has(external)).toBe(true);
  expect(venueTopics(external)).toBeUndefined();
});

it('keeps consent mandatory when individual discovery features are rolled back',()=>{
  enable();
  vi.stubEnv('TRIPMATE_DISC_CONSENT','on');
  for(const name of ['TRIPMATE_DISC_EDITION','TRIPMATE_DISC_RERANK','TRIPMATE_VISITOR_NOTES']){
    vi.stubEnv(name,'off');
    expect(requiresPersonalization()).toBe(true);
  }
  vi.stubEnv('TRIPMATE_DISC_CONSENT','off');
  expect(requiresPersonalization()).toBe(false);
});

it('serves each reviewed idea once and resolves its exact underlying note, option, attribution and destination',()=>{
  enable();
  const rows=editorial({session:'nine'});
  const pack=validateEdition(raw(),now);
  expect(pack.notes.length).toBeGreaterThanOrEqual(27);
  expect(new Set(pack.notes.map(n=>n.topic)).size).toBeGreaterThanOrEqual(6);
  expect([...rows.keys()].filter(id=>!id.startsWith('vn-'))).toHaveLength(9+pack.notes.length);
  const pins=[...rows].filter(([id])=>id.startsWith('vn-'));
  expect(pins.length).toBeGreaterThanOrEqual(120);
  for(const [id,pin] of pins){
    expect(pin.coordinates,id).toHaveLength(2);
    expect(venue(pin,id).image,id).toBeUndefined();
  }
  const spread=new Map<string,number>();
  for(const item of pack.notes){
    const row=discoverySchema.parse(rows.get(ideaKey(item.place,item.id)));
    const detail=placeDetail(catalog.get(item.place)!);
    expect(detail.notes).toContainEqual(row.match);
    expect(row.coordinates).toBeNull();
    expect(row.id).toBe(item.place);
    expect(row.match?.id).toBe(item.id);
    expect(activeStory(item,Date.parse(item.expires))).toBe(false);
    for(const choice of [{id:'general',name:item.idea},...item.options??[]])
      expect(resolveEditorial({place:item.place,note:item.id,choice:choice.id})).toEqual({title:choice.name,destination:row.destination});
    if(item.photo){
      const pic=detail.gallery!.find(pic=>pic.id===item.photo);
      expect(pic?.noteId).toBe(item.id);
      expect(pic?.src).toBe(row.match?.photoSrc);
      expect(pic?.credit.author).toBeTruthy();
      expect(row.photoCredit.author).toBe(pic?.credit.author);
      expect(row.photoCredit.url).toBe(pic?.credit.url);
      expect(row.checkedAt).toBe(item.checkedAt);
    }else expect(row.photo).toBe('');
    spread.set(item.place,1+(spread.get(item.place)??0));
  }
  expect(spread.size).toBe(9);
  expect(Math.min(...spread.values())).toBeGreaterThanOrEqual(2);
  expect(rows.get('hoi-an__buoi-sang')?.photo).toContain('cao-lau');
  expect(rows.get('hoi-an__buoi-sang')?.photo).not.toBe(rows.get('hoi-an')?.photo);
  const candidates=[...rows].map(([key,row])=>venue(row,key));
  const hidden=diversify(candidates,{...discoveryState(),dismissed:['place:hoi-an']},'d2',now);
  expect(hidden.some(r=>r.item.place==='hoi-an')).toBe(false);
  const skipped=diversify(candidates,{...discoveryState(),dismissed:['place:hoi-an__buoi-sang']},'d2',now);
  expect(skipped.some(r=>r.item.id==='hoi-an')).toBe(true);
  expect(skipped.some(r=>r.item.id==='hoi-an__buoi-sang')).toBe(false);
  vi.stubEnv('TRIPMATE_DISC_EDITION','off');
  expect(editorial({session:'rollback'}).size).toBe(9+pins.length);
});

it('paces authentic images over six pages without duplicating or borrowing a cover',()=>{
  enable();
  const cards=[...editorial({session:'mobile'})].map(([key,row])=>venue(row,key));
  for(const session of ['travelguest26','apple','saigon','guest_1','cold-session']){
    const order=diversify(cards,discoveryState(),session,now,undefined,false,undefined,12);
    expect(new Set(order.map(row=>row.item.id)).size).toBe(order.length);
    const images=order.flatMap(row=>row.item.image?[row.item.image]:[]);
    expect(new Set(images).size).toBe(images.length);
    for(const start of [0,12,24,36,48,60]){
      const page=order.slice(start,start+12);
      expect(page.filter(row=>row.item.image).length).toBeGreaterThanOrEqual(start<36?3:1);
      expect(new Set(page.map(row=>row.item.place)).size).toBeGreaterThanOrEqual(6);
    }
  }
});

it('front-loads verified covers on the home grid without exhausting the next five pages',()=>{
  enable();
  const cards=[...editorial({session:'mobile'})].map(([key,row])=>venue(row,key));
  const samples=[];
  for(const limit of [12,20]){
    for(const session of ['travelguest26','apple','saigon','guest_1','cold-session','qa96_collection_X4']){
      const ranked=diversify(cards,discoveryState(),session,now,undefined,false,undefined,limit);
      const count=(start:number,end:number)=>ranked.slice(start,end).filter(r=>r.item.image).length;
      const byPage=Array.from({length:6},(_,i)=>count(i*limit,(i+1)*limit));
      samples.push({limit,session,head:count(0,8),byPage});
      expect(new Set(ranked.map(r=>r.item.id)).size).toBe(ranked.length);
      expect(new Set(ranked.slice(0,8).map(r=>r.item.place)).size).toBeGreaterThanOrEqual(5);
    }
  }
  console.info('Discovery photos',JSON.stringify(samples));
  expect(samples.every(s=>s.head>=4 && s.byPage.slice(1).every(n=>n>=1))).toBe(true);
});

it('fails closed for a wrong source, duplicate, orphan or photo borrowed from another note',()=>{
  for(const change of [{place:'orphan'},{id:'other'},{photo:'cao-lau'},{source:'https://example.org/blog'},{checkedAt:'2027-01-01'}]){
    const draft=raw();
    Object.assign(draft.notes[0],change);
    expect(()=>validateEdition(draft,now)).toThrow();
  }
  const draft=raw();draft.notes.push(draft.notes[0]);
  expect(()=>validateEdition(draft,now)).toThrow(/duplicate/);
});
it('ranks main subjects before side mentions with and without Vietnamese marks',()=>{
  enable();
  for(const [term,id,mention] of [
    ['banh mi hoi an','banh-mi'],['bánh mì Hội An','banh-mi'],
    ['cao lau hoi an','buoi-sang'],['ca phe tung da lat','ca-phe'],['la viet da lat','la-viet'],['Là Việt Coffee','la-viet'],
    ['làng chài Cửa Vạn','cua-van'],['lang chai cua van','cua-van'],
    ['chợ Hội An','cho-hoi-an'],['chỗ ở Hội An','cho-o'],['cho o hoi an','cho-o'],['đi bộ quanh hồ Xuân Hương','ben-ho'],
    ['cheo kayak ha long','tren-vinh'],['bánh căn Đà Lạt','an-sang'],
  ]){
    const hits=discoverPlaces(term,undefined,true);
    if(term==='ca phe tung da lat')expect(hits[0]?.id).toBe('vn-ca-phe-tung');
    // Verified pins may precede the article, but never a side mention.
    const hit=hits.find(row=>row.match);
    expect(hit?.match?.id,term).toBe(id);
    expect(hit?.match?.mention,term).toBe(mention);
  }
});

it('keeps only returned positions, including the last page, within one five-minute order',()=>{
  let clock=now;
  const d=deliveryCache(()=>clock,32000);
  const pointers=Array.from({length:37},(_,i)=>({kind:'place' as const,id:'test-'+i}));
  const {stamp}=d.publish('reader-a',pointers,false);
  const cursor=d.deliver([],{scope:'reader-a',stamp,index:20},{scope:'reader-a',stamp,slots:[0,1,19]});
  expect(d.resume('reader-b',cursor!)).toBeNull();
  expect(d.resume('reader-a',cursor!)?.index).toBe(20);
  d.deliver([],null,{scope:'reader-a',stamp,slots:[20,36]});
  d.deliver([],null,{scope:'reader-a',stamp,slots:[20,36]});
  expect(d.resume('reader-a')?.order.served).toEqual([0,1,19,20,36]);
  clock+=300001;
  const updated=d.publish('reader-a',pointers,false);
  d.deliver([],null,{scope:'reader-a',stamp,slots:[3]});
  expect(d.resume('reader-a')?.order.served).toBeUndefined();
  expect(updated.stamp).not.toBe(stamp);
});

it('reserves semantic analysis for ambiguous scenes, geography, albums and short captions',()=>{
  const anchored='Sáng sớm ở Đà Lạt, săn mây, nên đi bộ lúc 5h, mang theo nước.';
  expect(needsVision(anchored,['da-lat'],1)).toBe(false);
  expect(needsVision(anchored,['da-lat'],3)).toBe(true);
  expect(needsVision(anchored,['hoi-an'],1)).toBe(true);
  expect(needsVision('🌊',['da-lat'],1)).toBe(true);
  expect(needsVision('Inbox đặt tour ngay',['hoi-an'],1)).toBe(false);
});

it('keeps a dominant cafe out of adjacent positions when an alternative exists',()=>{
  enable();
  const rows=Array.from({length:40},(_,i)=>({kind:'post' as const,id:'coffee-'+i,place:'cafe',author:'same',quality:99,
    topics:['Cà phê'],type:'story',createdAt:now}));
  const catalog=[...editorial({session:'skew'})].map(([id,row])=>venue(row,id));
  const profile=discoveryState();
  for(const seed of ['green','blue','orange']){
    const ranked=diversify([...rows,...catalog],profile,seed,now).map(r=>r.item);
    const first=ranked.slice(0,20);
    expect(first.filter(c=>c.author==='same').length).toBeLessThanOrEqual(2);
    expect(first.every((row,i)=>!i||row.place!==first[i-1].place)).toBe(true);
    expect(new Set(ranked.slice(0,40).map(c=>c.id)).size).toBe(40);
  }
});

it('starts each small page with a fresh mix and respects the ordering across a page boundary',()=>{
  enable();
  const rows=Array.from({length:35},(_,i)=>({kind:'post' as const,id:'p-'+i,place:'venue-'+(i%7),
    author:'person-'+(i%5),type:'story',quality:90,topics:['Travel'],createdAt:now}));
  const profile=discoveryState();
  const ranking=diversify(rows,profile,'compact',now,undefined,false,undefined,5);
  expect(ranking).toHaveLength(rows.length);
  for(let first=0;first<25;first+=5){
    const page=ranking.slice(first,first+5);
    expect(new Set(page.map(r=>r.item.place)).size).toBe(5);
    expect(page.every((r,i)=>!first && !i || r.item.author!==ranking[first+i-1].item.author)).toBe(true);
  }
  // Changing page size never changes the hidden or dismissed sets.
  const hidden={...profile,authors:['person-0'],dismissed:['post:p-1']};
  for(const width of [1,5,13,20]){
    const selected=diversify(rows,hidden,'compact',now,undefined,false,undefined,width);
    expect(selected).toHaveLength(27);
    expect(selected.some(r=>r.item.author==='person-0'||r.item.id==='p-1')).toBe(false);
  }
});

it('prices the most similar of the previous five cards exactly even when the window wraps',()=>{
  enable();
  const rows=Array.from({length:26},(_,i)=>({kind:'post' as const,id:'p-'+i,place:'venue-'+(i%6),
    author:'person-'+(i%4),type:'story',quality:90,topics:['Travel'],createdAt:now}));
  // A duplicate image must stay suppressed after several pages, independent of the tail.
  const set=rows.map((r,i)=>({...r,image:'photo-'+(i%25)}));
  const selected=diversify(set,discoveryState(),'wrap',now,undefined,false,undefined,4);
  expect(new Set(selected.map(r=>r.item.image)).size).toBe(25);
  expect(selected).toHaveLength(25);
  for(const [i,{item,adjusted,score}] of selected.entries()){
    const tail=selected.slice(Math.max(0,i-5),i).map(r=>r.item);
    const page=selected.slice(i-i%4,i).map(r=>r.item);
    const author=Math.max(0,...tail.map((a,j)=>a.author===item.author?(j+1)/tail.length*.5:0));
    const content=Math.max(0,...tail.map((a,j)=>(j+1)/tail.length*(a.place===item.place?.85:.25)));
    const samePlace=page.filter(a=>a.place===item.place).length;
    const expected=score-.18*(author+content)+(i%4===0?.24:0)+(i%4===3?.08:0)
      +(samePlace===0 && i%4!==0?.065:0)-(samePlace>=3?2.7:0)
      -(tail.at(-1)?.author===item.author?.55:0)-(tail.at(-1)?.place===item.place?.8:0)
      -(page.filter(a=>a.author===item.author).length>=2?2.8:0);
    expect(adjusted).toBeCloseTo(expected,4);
  }
});
