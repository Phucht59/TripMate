import { expect, it } from 'vitest';
import { assessGuide, guideInput } from '@tripmate/api-contract/social';
import { visitedDraft, blankGuide, blankDay, blankStop, guidePayload, suggestions } from './guideDraft';

const places = [
  { id:'hue', name:'Đại Nội Huế', destination:'Huế', region:'Miền Trung', category:'Văn hóa', photo:'' },
  { id:'hoi-an', name:'Phố cổ Hội An', destination:'Hội An', region:'Miền Trung', category:'Văn hóa', photo:'' },
];
it('prioritizes destination and permits a deliberate detour outside it',()=>{
  expect(suggestions(places,'hoi an','')).toEqual([places[1]]);
  expect(suggestions(places,'Hội An','van hoa')).toEqual([places[1],places[0]]);
  expect(suggestions(places,'Măng Đen','')).toEqual([]);
  expect(suggestions(places,'Măng Đen','dai noi')).toEqual([places[0]]);
});
it('serializes manually ordered places, optional times and free text without UI keys',()=>{
  const draft = { ...blankGuide(), title:'Cuối tuần',destination:'Hội An' };
  const payload=()=>guideInput.parse(guidePayload(draft));
  expect(payload).toThrow();
  draft.days[0].stops=[
    {...blankStop(),title:'  Ghé quán  ',time:'00:00'},
    {...blankStop(),title:places[1].name,placeId:places[1].id},
  ];
  draft.days.push({...blankDay(),stops:[{...blankStop(),title:'Dạo phố'}]});
  expect(payload().itinerary).toEqual([
    {label:'Ngày 1',placeIds:['hoi-an'],stops:[{title:'Ghé quán',placeId:null,time:'00:00'},{title:'Phố cổ Hội An',placeId:'hoi-an',time:null}]},
    {label:'Ngày 2',placeIds:[],stops:[{title:'Dạo phố',placeId:null,time:null}]},
  ]);
  draft.days[1].stops=Array.from({length:12},()=>({...blankStop(),title:'Đi bộ'}));
  expect(payload().itinerary[1].stops).toHaveLength(12);
  draft.days[1].stops.push({...blankStop(),title:'Ăn trưa'});
  expect(payload).toThrow();
});

it('groups selected visits by local day without copying private memory fields',()=>{
  const row={title:'Hội An',placeId:'hoi-an',day:'2027-01-03',note:'private',mediaIds:['secret'],visitedAt:123,privatePin:[11.94317,108.45583]};
  const draft=visitedDraft([row,{...row,title:'First',day:'2027-01-01'},{...row,title:'Last',placeId:null}]);
  const payload=guidePayload({...draft,title:'Hai ngày',destination:'Hội An'});
  expect(guideInput.safeParse(payload).success).toBe(true);
  expect(payload.itinerary.flatMap(day=>day.stops.map(stop=>stop.title))).toEqual(['First','Hội An','Last']);
  expect(payload.itinerary[1].stops[0]).toEqual({title:'Hội An',placeId:'hoi-an',time:null});
  expect(JSON.stringify([draft,payload])).not.toMatch(/private|secret|visitedAt|2027-01|11\.94317|108\.45583/);
});

it('distinguishes publishing a guide from being eligible for Explore',()=>{
  const catalog=new Map([['da-lat',{name:'Hồ Xuân Hương',aliases:['Xuan Huong Lake']}]]);
  const draft={...blankGuide(),title:'Buổi sáng',destination:'Đà Lạt',summary:'  ',tips:'Để ý giờ'};
  draft.days[0].stops=['Hồ Xuân Hương','  HO  XUAN HUONG','Xuan Huong Lake','Bánh căn'].map((title,i)=>({
    ...blankStop(),title,placeId:i===0?'da-lat':null,
  }));
  const status=()=>assessGuide(guidePayload(draft),catalog);
  expect(guideInput.safeParse(guidePayload(draft)).success).toBe(true);
  expect(status().distinct).toBe(2);
  expect(status().criteria.map(item=>item.met)).toEqual([false,true,false,true]);
  draft.summary='Một vòng quanh hồ';
  draft.days.push(blankDay());
  expect(status().criteria[1].met).toBe(false);
  draft.days[1].stops[0].title='Cà phê';
  expect(status().criteria.every(item=>item.met)).toBe(true);
  const payload=guidePayload(draft);
  payload.itinerary[1].stops[0].title='  ';
  expect(guideInput.safeParse(payload).success).toBe(false);
});
