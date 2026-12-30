import {z} from 'zod';

const key='tripmate.explore.reload.v1';
const localQuery=z.string().max(180).refine(text=>!/(?:https?:|www\.|token=|@)/iu.test(text));
const snapshot=z.object({
  actor:z.string().min(1).nullable(),entry:z.string().max(128),until:z.number().finite(),
  explore:z.object({
    destination:z.string().max(120),query:localQuery,
    filter:z.enum(['','Tất cả','Địa điểm','Cẩm nang','Bài viết']),
    interest:z.enum(['','Ẩm thực','Thiên nhiên','Cà phê & Chill','Đi tự túc','Tiết kiệm','Văn hóa','Lưu trú','Săn mây']),
    guideBudget:z.union([z.literal(0),z.literal(1000000),z.literal(2000000),z.literal(5000000),z.literal(10000000)]),
  }),
  comparison:z.object({query:localQuery,ids:z.array(z.string().max(128)).max(2)}).optional(),
  pin:z.object({
    id:z.string().max(128),open:z.boolean(),zoom:z.number().min(0).max(22),
    compactMap:z.boolean().optional(),
    area:z.object({west:z.number(),east:z.number(),south:z.number(),north:z.number()}).optional(),
  }).nullable(),
});

// A short, single-use handoff between documents in this tab. Never store responses,
// map tiles, user permissions, results or pasted URLs. Resolve the pin again on load.
export function saveExploreReload(actor:string|null,entry:string,explore:unknown,pin:unknown,comparison?:unknown){
  try{
    sessionStorage.removeItem(key);
    const result=snapshot.safeParse({actor,entry,explore,pin,comparison,until:Date.now()+15*60000});
    if(result.success)sessionStorage.setItem(key,JSON.stringify(result.data));
  }catch{ /* Private browsing can disable storage. */ }
}
export function takeExploreReload(actor:string|null){
  try{
    const text=sessionStorage.getItem(key);
    if(!text)return {};
    sessionStorage.removeItem(key);
    if(!['/explore','/search'].includes(location.pathname) ||
      (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='reload')return {};
    const data=snapshot.safeParse(JSON.parse(text)).data;
    if(!data || data.actor!==actor || data.until<=Date.now() || data.entry!==(history.state?.usr?.tmLayer?.entry || history.state?.key || 'default'))return {};
    return {
      ...(data.comparison && {comparison:data.comparison}),
      explore:{...data.explore,placesLeft:0,scrollTop:0,filtersLeft:0},
      explorePin:data.pin?{...data.pin,entry:data.entry,listTop:0}:null,
    };
  }catch{return {}}
}
