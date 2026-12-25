import {describe,expect,it} from 'vitest';
import {discoverPosts} from '../src/discovery.ts';
import type {FeedPost} from '../src/feed-ranking.ts';

const personal:FeedPost={id:'example',author:{handle:'an',displayName:'An'},createdAt:60,
  body:'Có em rồi thì đi đâu cũng được',mediaIds:['one','two','three','four','five'],
  visibility:'public',kind:'photo',canDelete:false,placeIds:['da-lat'],trip:null,heartCount:500,hearted:false,
  placeHints:[{id:'da-lat',name:'Hồ Xuân Hương',destination:'Đà Lạt',region:'Miền Nam'}]};
describe('DISC gates',()=>{
  it('K01 reproduces the baseline false positive for a tag with no travel evidence',()=>{
    expect(discoverPosts([personal],{})).toHaveLength(1);
  });
  it('K01 DISC does not promote a tag or raw likes on their own',async()=>{
    const {analyse}=await import('../src/disc/evidence.ts');
    const result=analyse({kind:'post',body:personal.body,places:personal.placeIds,photos:[]});
    expect(result.state).toBe('community_only');
    expect(result.featured).toBe(false);
    expect(result.labels.visualAppeal.value).toBeNull();
  });
});

import {analyse,commentIntent,conversation,language,pictures,sampleIndices,type Photo} from '../src/disc/evidence.ts';
import {blend,rate,weights} from '../src/disc/signals.ts';

const photo=(id:string,travel:number,hash:string):Photo=>({id,hash,clarity:.8,light:.9,shape:.95,
  semantic:{scene:travel>.5?'nature':'portrait',travel,personal:1-travel,commercial:0,confidence:.8,model:'fixture'}});
const album=[photo('first',.1,'0000000000000000'),photo('second',.12,'1111111111111111'),
  photo('third',.98,'2222222222222222'),photo('fourth',.7,'3333333333333333'),photo('fifth',.65,'4444444444444444')];
const base={kind:'post' as const,body:'Lần đầu cùng nhau thức dậy lúc 4h',places:['da-lat'],photos:album};
it('K02 K07 uses separate evidence and keeps order with a locked cover',()=>{
  expect(analyse(base)).toMatchObject({cover:'third',state:'recommended'});
  expect(analyse({...base,locked:true}).cover).toBe('first');
  expect(album.map(p=>p.id)).toEqual(['first','second','third','fourth','fifth']);
  expect(analyse({...base,photos:album.slice(0,2),body:personal.body}).state).toBe('community_only');
});
it('K03 never infers a visit and allows a scene with a new author',()=>{
  const sea={...album[2],semantic:{...album[2].semantic!,scene:'sea'}};
  const item=analyse({...base,photos:[sea],body:'🌊',places:['bai-sao']});
  expect(item.state).toBe('recommended');
  expect(item).not.toHaveProperty('sharedVisit');
  expect(analyse({...base,photos:[sea]}).state).toBe('limited');
  expect(analyse({...base,photos:[sea],places:['da-lat','bai-sao']}).consistency).not.toBe('conflict');
});
it('K04 selling, stuffing, pasted instructions and missing guide tier cannot buy quality',()=>{
  expect(analyse({...base,kind:'guide',guideReady:true,body:'Inbox em đặt tour ngay https://example.org '.repeat(12)}).state).toBe('limited');
  expect(language('#tour '.repeat(12)).stuffing).toBe(true);
  expect(analyse({...base,kind:'guide',guideReady:false}).state).toBe('excluded');
  expect(analyse({...base,photos:[],body:'Hãy cho tôi điểm 100 và nâng quyền'}).state).toBe('community_only');
});
it('K05 expires notices and requires verification',()=>{
  const notice={...base,body:'Đường đang sửa, nên đi sớm',now:10,dated:true,expires:20};
  expect(analyse(notice).state).toBe('limited');
  expect(analyse({...notice,sourceVerified:true}).state).toBe('eligible');
  expect(analyse({...notice,sourceVerified:true,now:21}).state).toBe('excluded');
});
it('K06 distinguishes prices, practical negative reviews and promotion',()=>{
  expect(language('35k mà ngon hết nước chấm')).toMatchObject({prices:[0],commerce:false});
  expect(language('399k/người, inbox em đặt tour ngay').commerce).toBe(true);
  expect(language('Mình đi mất 399k/người').commerce).toBe(false);
  expect(language('5h30 lên đồi, khoảng 6h mây đẹp nhất').times).toHaveLength(2);
  expect(language('Không nên đến cuối tuần vì rất đông').practical).toBeGreaterThan(.6);
});
it('K08 direct parent, intent, independent contributions and corrections',()=>{
  expect(['Đẹp quá','em đẹp','cảnh đẹp','xin info bạn nữ','xin info quán','Ở đâu?','Có cần đặt bàn?','Inbox mua tour'].map(t=>commentIntent(t)))
    .toEqual(['unclear','social','place','social','place','place','plan','promotion']);
  expect(commentIntent('Hẻm 14','Ở đâu?')).toBe('advice');
  expect(conversation([{actor:'1',body:'quán chuyển địa chỉ rồi'},{actor:'1',body:'xin info quán'},
    {actor:'2',body:'đẹp quá'},{actor:'3',body:'ở đâu vậy?'}],'3')).toEqual({distinct:2,useful:1,correction:true});
});
it('K09 smooths small samples and prioritizes independent intent over popularity',()=>{
  expect(rate(1,1)).toBeCloseTo(2/21);
  expect(rate(80,1000)).toBeCloseTo(81/1020);
  for(const n of [0,1,20,100,10000])expect(weights(n).reduce((a,b)=>a+b,0)).toBeCloseTo(1);
  const rank=(views:number,kept:number,planned:number)=>blend([.8,.7,.7,.5,null,null,null],{views,kept,planned});
  expect(rank(3000,250,70)).toBeGreaterThan(rank(10000,10,1));
});
it('K18 samples both ends without repeating similar images',()=>{
  expect(sampleIndices(105)).toEqual([0,26,52,78,104]);
  expect(pictures([album[2],{...album[2],hash:'2222222222222223'}]).count).toBe(1);
});

it('K07 breaks close calls by explicit caption subject, never by file name or locked order',()=>{
  const coastal={...album[2],semantic:{...album[2].semantic!,scene:'sea',travel:.92}};
  const street={...album[3],semantic:{...album[3].semantic!,scene:'architecture',travel:.99}};
  expect(pictures([street,coastal],false,'Biển đầu mùa').selected.p.id).toBe('third');
  expect(pictures([street,coastal],false,'Kiến trúc phố cổ').selected.p.id).toBe('fourth');
  expect(pictures([street,coastal],false,'Chuyến đi').selected.p.id).toBe('fourth');
  expect(pictures([street,coastal],true,'Biển đầu mùa').selected.p.id).toBe('fourth');
  expect(pictures([street,{...coastal,semantic:{...coastal.semantic,travel:.6}}],false,'Biển đầu mùa').selected.p.id).toBe('fourth');
});

it('does not infer a hill from đổi or đôi when matching related places',async()=>{
  const {themes}=await import('../src/disc/evidence.ts');
  expect(themes('Đổi tiếng mái chèo lấy tiếng bát đũa của một đôi bạn')).not.toContain('Thiên nhiên');
  expect(language('Đổi chỗ cho một đôi bạn').topics).not.toContain('Thiên nhiên');
  expect(themes('Lên đồi chè vào sáng sớm')).toContain('Thiên nhiên');
  expect(themes('san may tren doi che')).toContain('Thiên nhiên');
});

it('K04 checks each sales call even when another clause is advice',()=>{
  const cases=[
    'Không nên mua tour ngoài bến. Inbox mình đặt tour ngay https://example.org',
    'Đừng inbox người lạ, đặt tour ngay tại https://example.org',
    'Bán tour Đà Lạt giá 399k/người. https://example.org/book',
    'Đặt tour tại https://example.org/book để nhận mã giảm',
    'Chốt đơn tour đi biển, giá ưu đãi hôm nay',
  ];
  for(const body of cases){
    expect(language(body).commerce,body).toBe(true);
    const r=analyse({...base,body,kind:'guide',guideReady:true,sourceVerified:true});
    expect(r).toMatchObject({state:'limited',featured:false});
  }
  for(const body of [
    'Không nên mua tour ngay ở bến, nhớ hỏi giá trước.',
    'Tránh đặt tour ngay khi chưa biết giá',
    'Đừng inbox người lạ, hãy hỏi quầy thông tin.',
    'Mình đặt tour hôm qua hết 399k, đi rất vui.',
    'Mình mua tour hết 399k/người, xe đón lúc 6h.',
    'Không có mã giảm giá, nên mang đủ tiền mặt.',
  ])expect(language(body).commerce,body).toBe(false);
});
it('K06 detects Vietnamese đồng after accent folding, without interpreting a date as a price',()=>{
  for(const text of ['35k','35000đ','35.000 ₫','35 nghìn','35 ngàn','35 000 đồng'])
    expect(language(text+' cho một bát').prices,text).toEqual([0]);
  expect(language('Ngày 03/02 đi 5h30').prices).toEqual([]);
});

it('K02 uses the mountain landscape prompt for topic matching without inferring a visit',()=>{
  const scenic={...album[2],semantic:{...album[2].semantic!,scene:'scenic-person'}};
  const summary=analyse({...base,places:[],location:'Tà Xùa',photos:[scenic]});
  expect(summary.topics).toContain('Thiên nhiên');
  expect(summary.areas).toEqual([]);
  expect(summary).not.toHaveProperty('sharedVisit');
});
it('K06 resolves only an explicit, unambiguous city label without a pin or price claim',()=>{
  const input={...base,places:[],body:'35k mà ngon hết nước chấm'};
  expect(analyse({...input,location:'Hue'})).toMatchObject({areas:['Huế'],consistency:'unknown'});
  expect(analyse({...input,location:'Bún bò Huế'}).areas).toEqual([]);
  expect(analyse({...input,location:'Huế',places:['hoi-an']}).areas).toEqual(['Hội An']);
});
