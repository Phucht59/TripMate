import {describe,it,expect,vi,afterEach} from 'vitest';
import type {FeedPost} from '../src/feed-ranking.ts';
import {isEditorial,mixWindow,recommendationWidth,restoreDepth,type Preferences} from '../src/recommendation/community-window.ts';
import {tuneTopic,accumulate,activeBuckets,affinity,communityTopics} from '../src/recommendation/interests.ts';

const now=Date.UTC(2026,11,27);
it('applies a bounded personal preference, restores learned scores and expires without renewal',()=>{
  const day=86400000;
  const learned=accumulate(undefined,[{action:'plan',topics:['Cà phê','Đi bộ']}],now);
  const tuned=tuneTopic(learned,now,'Cà phê','less');
  expect(affinity(tuned,now)['Cà phê']).toBe(-1);
  expect(affinity(tuned,now)['Đi bộ']).toBe(affinity(learned,now)['Đi bộ']);
  expect(tuneTopic(tuned,now,'Cà phê','auto')).toEqual(learned);
  const later=accumulate(tuned,[{action:'read',topics:['Đi bộ']}],now+29*day);
  expect(affinity(later,now+30*day)['Cà phê']).toBeUndefined();
  expect(affinity(tuneTopic([],now,'Nhiếp ảnh','more'),now)['Nhiếp ảnh']).toBe(1);
});
const blank:Preferences={now,saved:new Set(),following:new Set()};
const day=86_400_000;

function entry(index:number,extras:Partial<FeedPost> & {editorial?:true}={}){
  const handle='traveler'+index;
  return {id:String(index).padStart(3,'0'),author:{handle,displayName:handle},createdAt:now-index*60000,
    body:'Trời nắng.',mediaIds:[],visibility:'public' as const,kind:'status' as const,canDelete:false,
    placeIds:[],trip:null,hearted:false,heartCount:0,...extras};
}

describe('For You window and permission boundaries',()=>{
  it('leads a guest window with an actionable image while retaining every stop and reply',()=>{
    const tip=entry(0,{placeIds:['da-lat'],purpose:'review',body:'Lưu ý khi đi du lịch Đà Lạt.'});
    const image=entry(1,{placeIds:['hoi-an'],kind:'photo',mediaIds:['cover']});
    const query=entry(2,{purpose:'question',body:'Đi đâu dịp này?'});
    const guest={...blank,guest:true};
    const input=[tip,image,query];
    expect(mixWindow(input,blank)[0].id).toBe(tip.id);
    const shown=mixWindow(input,guest);
    expect(shown[0].id).toBe(image.id);
    expect(shown.map(p=>p.id).sort()).toEqual(input.map(p=>p.id));
    for(const alternate of [
      {...image,editorial:true as const}, {...image,body:'Chốt đơn, liên hệ ngay!'},
      {...image,placeIds:['not-in-catalog']}, {...image,mediaIds:[]}, {...image,groupId:'group'},
      {...image,visibility:'followers' as const},
    ])expect(mixWindow([tip,alternate],guest)[0].id).toBe(tip.id);
    expect(mixWindow([entry(3),{...image,editorial:true}],guest)[0].id).toBe('003');
  });

  it('keeps personalized and guest windows complete under sparse, repeated and skewed input',()=>{
    for(let offset=0;offset<24;offset++){
      const rows=Array.from({length:24},(_,i)=>entry(i,{
        author:{handle:'person'+((i+offset)%13),displayName:'Traveler'},
        kind:i%3===1?'photo':'status',mediaIds:i%3===1?['cover']:[],
        placeIds:i%2===0?['hoi-an']:['da-lat'],body:'Ghé lúc '+i+' giờ rồi sang phố bên.',
      }));
      for(const opts of [{...blank,guest:true},{...blank,tastes:new Set(['Văn hóa','Thiên nhiên']),following:new Set(['person'+offset%13])}]){
        const order=mixWindow(rows,opts);
        expect(order.map(p=>p.id).sort()).toEqual(rows.map(p=>p.id));
        expect(order[7].author.handle).not.toBe(order[8].author.handle);
      }
    }
  });
  afterEach(()=>vi.unstubAllEnvs());
  it('bounds ranked windows separately for guests and members, with at most 5 raw pages and 100 posts per read',()=>{
    vi.stubEnv('TRIPMATE_COMMUNITY_RANKING','on');
    expect(recommendationWidth({mode:'for-you'},true,false)).toBe(8);
    expect(recommendationWidth({mode:'for-you'},true,true)).toBe(24);
    for(const member of [false,true]){
      expect(recommendationWidth({mode:'for-you'},false,member)).toBe(20);
      for(const extra of [{mode:'following'},{mode:'private'},{mode:'discovery'},{groupId:'board'},{handle:'one'},{placeId:'tag'},{albumTripId:'album'}])
        expect(recommendationWidth({mode:'for-you',...extra},true,member)).toBe(20);
    }
    expect([1,2,3,4,5].map(n=>restoreDepth(24,n))).toEqual([1,2,3,0,0]);
    expect([1,2,3,4,5].map(n=>restoreDepth(8,n))).toEqual([1,2,3,4,0]);
    expect(restoreDepth(20,4)).toBe(4);
    vi.stubEnv('TRIPMATE_COMMUNITY_RANKING','off');
    expect(recommendationWidth({mode:'for-you'},true,false)).toBe(20);
    expect(recommendationWidth({mode:'for-you'},true,true)).toBe(20);
  });

  it('promotes a late real contribution over a full raw page of editorial stories and retains every eligible ID',()=>{
    const editorial=Array.from({length:39},(_,i)=>entry(i,{editorial:true}));
    const reader=entry(39,{body:'Đến lúc 7h, nhớ mua vé trước.',placeIds:['hoi-an'],purpose:'review'});
    const window=[...editorial,reader];
    const ranked=mixWindow(window,blank);
    expect(ranked[0]).toMatchObject({id:'039',feedHint:'experience'});
    expect(ranked.filter(r=>r.editorial)).toHaveLength(39);
    expect(ranked.map(r=>r.id).sort()).toEqual(window.map(r=>r.id));
    expect(window.every(r=>!('feedHint' in r))).toBe(true);
    expect(mixWindow(window,blank)).toEqual(ranked);
    expect(isEditorial('tm-ed-v1-'+ 'a'.repeat(20))).toBe(true);
    expect(isEditorial('tm_guide')).toBe(false);
    expect(isEditorial('tm-ed-v1-alex')).toBe(false);
  });

  it('responds to truthful save, follow, interest and opt-out context without global popularity counters',()=>{
    const input=[entry(0,{placeIds:['hoi-an'],heartCount:10000}),entry(1,{placeIds:['da-lat']})];
    expect(mixWindow(input,blank)[0].id).toBe('000');
    expect(mixWindow(input,{...blank,saved:new Set(['da-lat'])})[0]).toMatchObject({id:'001',feedHint:'saved'});
    expect(mixWindow(input,{...blank,following:new Set(['traveler1'])})[0]).toMatchObject({id:'001',feedHint:'following'});
    expect(mixWindow(input,{...blank,interests:{'Văn hóa':-0.75}})[0].id).toBe('001');
    const first=mixWindow(input,{...blank,interests:{'Văn hóa':0.9}})[0];
    expect(first).toMatchObject({id:'000',feedHint:'interest'});
    expect(first).not.toHaveProperty('interests');
    expect(mixWindow(input,blank)[0].feedHint).not.toBe('interest');
    const invalid=entry(2,{placeIds:['fake']});
    expect(mixWindow([invalid],{...blank,saved:new Set(['fake'])})[0].feedHint).not.toBe('saved');
  });

  it('spreads a prolific author, duplicate captions, places and formats while preserving sparse windows',()=>{
    const first=entry(0,{body:'Đường lên đỉnh núi rất đẹp',placeIds:['da-lat'],purpose:'review'});
    const rows=[first,{...first,id:'001'},{...first,id:'002',author:{handle:'other',displayName:'Other'}},
      entry(3,{placeIds:['hoi-an'],body:'Mua vé vào phố cổ từ mấy giờ?',purpose:'question'})];
    const ranked=mixWindow(rows,{...blank,saved:new Set(['da-lat'])});
    expect(ranked.map(r=>r.id).slice(0,2)).toEqual(['000','003']);
    expect(mixWindow([first],blank)).toHaveLength(1);
    expect(mixWindow([],blank)).toEqual([]);
  });

  it.each([8,24])('does not reward a burst of sales pitches by forcing the first slot at width %i',width=>{
    const vendor={handle:'vendor',displayName:'Shop'};
    const rows=Array.from({length:width},(_,i)=>i<=width/2
      ?entry(i,{author:vendor,body:'Đặt tour ngay, liên hệ ngay!',createdAt:now-28*day})
      :entry(i,{body:'Nên đi sớm để tránh xếp hàng ở cổng.',purpose:'review'}));
    const ordered=mixWindow(rows,{...blank,following:new Set([vendor.handle])});
    expect(ordered.slice(0,3).every(post=>post.author.handle!=='vendor')).toBe(true);
    expect(ordered.map(p=>p.id).sort()).toEqual(rows.map(p=>p.id));
    expect(mixWindow(rows.slice(0,4),blank)).toHaveLength(4);
  });

  it('keeps first-hand advice and warnings separate from direct ads',()=>{
    const pitch=entry(0,{body:'Inbox ngay để chốt đơn',placeIds:['hoi-an']});
    const warning=entry(1,{body:'Không cần đặt tour ngay, có thể mua vé ở quầy.'});
    const advice=entry(2,{body:'Mình mua voucher ở quầy lúc 8h.'});
    expect(mixWindow([pitch,warning,advice],blank).map(p=>p.id)).toEqual(['001','002','000']);
  });

  it('spaces untagged destinations and copied opening lines without inferring bookmarks',()=>{
    const rows=[entry(0,{body:'Hội An chiều nay mưa'}),entry(1,{body:'Hội An buổi sớm ít người'}),
      entry(2,{body:'Đà Lạt có nắng'})];
    const result=mixWindow(rows,{...blank,saved:new Set(['hoi-an'])});
    expect(result.map(p=>p.id)).toEqual(['000','002','001']);
    expect(result.every(p=>p.placeIds.length===0 && p.feedHint!=='saved')).toBe(true);
    const opener='Một chuyến đi đáng nhớ vào những ngày cuối cùng của năm ';
    const similar=[entry(0,{body:opener+'ở bến tàu'}),entry(1,{body:opener+'trên núi'}),entry(2)];
    expect(mixWindow(similar,blank).map(p=>p.id)).toEqual(['000','002','001']);
  });

  it('uses an available author separator even when the alternative caption is identical',()=>{
    const repeated={handle:'writer',displayName:'An'};
    const row=entry(0,{author:repeated,placeIds:['hoi-an'],body:'Nên ghé chùa Cầu sáng sớm từ 7h.'});
    const other=entry(1,{body:row.body,placeIds:row.placeIds,editorial:true});
    const result=mixWindow([row,{...row,id:'002',body:'Đi trước 10h nhé.'},other],blank);
    expect(result.map(p=>p.author.handle)).toEqual(['writer','traveler1','writer']);
  });
});

describe('Opt-in aggregate travel interests',()=>{
  it('records topics, not text, links, IDs or names, with bounded daily influence',()=>{
    const topics=communityTopics('Chụp ảnh ở Hạ Long cùng Linh https://example.org/coffee', ['hoi-an']);
    expect(topics).toContain('Nhiếp ảnh');
    expect(topics).toContain('Văn hóa');
    expect(topics).not.toContain('Cà phê');
    const rows=accumulate(undefined,Array.from({length:200},()=>({topics,action:'plan' as const})),now);
    expect(rows).toEqual([{day:Math.floor(now/day),values:{'Nhiếp ảnh':6,'Văn hóa':6}}]);
    expect(JSON.stringify(rows)).not.toMatch(/Linh|Long|example|hoi-an/);
    expect(activeBuckets([{day:0},{day:now},{day:Math.floor(now/day),values:{invalid:3}}],now)).toEqual([]);
  });
  it('decays feedback, lowers skipped topics, and expires evidence without renewal',()=>{
    const learned=accumulate(undefined,[{action:'read',topics:['Cà phê']},{action:'skip',topics:['Biển đảo']}],now);
    expect(affinity(learned,now)['Biển đảo']).toBeLessThan(0);
    expect(affinity(learned,now+7*day)['Cà phê']).toBeLessThan(affinity(learned,now)['Cà phê']!);
    const continued=accumulate(learned,[{action:'save',topics:['Cà phê']},{action:'place',topics:['Ẩm thực']}],now+29*day);
    expect(activeBuckets(continued,now+30*day)).toEqual([{day:Math.floor(now/day)+29,values:{'Cà phê':3,'Ẩm thực':2}}]);
    expect(affinity(continued,now+60*day)).toEqual({});
  });
});
