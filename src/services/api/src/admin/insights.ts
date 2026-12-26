import {createRoute,z} from '@hono/zod-openapi';
import {bearer} from '@tripmate/api-contract';
import {groupFilter,ageFilter,traffic,buildId,resourceUnit,insightFilter,insights,denominator,
  type Insights,type InsightFilter,type ResourceUnit} from '@tripmate/api-contract/admin';
import {ApiError,responses,type ApiScope} from '../http.ts';
import {requireStaff,staffOnly} from './access.ts';
import {active,current} from '../disc/limits.ts';

const day=86400000;
const nonnegative=z.number().int().nonnegative().max(1e12);
const key=z.string().regex(/^[0-9a-f]{16,32}$/);
const eventKind=z.enum(['page','seen','detail','save','unsave','idea','plan','create','contribute',
  'tripDay','today','finish','publish','hide','report','error','appeal','reverse','caseOpen','caseClose','fixPin']);
const units=z.partialRecord(resourceUnit,nonnegative);
export const signal=z.object({
  schema:z.literal(1),event:key,visitor:key,session:key,kind:eventKind,at:z.number().int().positive(),
  version:buildId,traffic,stage:groupFilter,age:ageFilter,bot:z.boolean(),permitted:z.boolean(),committed:z.boolean(),
  object:key.optional(),civilDate:z.iso.date().optional(),visibleMs:nonnegative.optional(),visiblePart:z.number().min(0).max(1).optional(),
  focused:z.boolean().optional(),foreground:z.boolean().optional(),cards:nonnegative.optional(),authors:nonnegative.optional(),
  durationMs:nonnegative.optional(),units:units.optional(),
}).strict();
type Signal=z.infer<typeof signal>;
const book=z.object({label:z.string().min(1).max(80),date:z.iso.date(),region:buildId,
  fixedMonthly:nonnegative.nullable(),price:units}).strict();
export const study=z.object({asOf:z.iso.date(),events:z.array(signal).max(1600),prices:z.object({VND:book,USD:book}).strict()}).strict();
export type Study=z.infer<typeof study>;
const midnight=(date:string)=>Date.parse(date+'T00:00:00+07:00');
const local=(at:number)=>Math.floor((at+7*3600000)/day);
const unique=<T>(rows:T[],fn:(r:T)=>string)=>new Set(rows.map(fn));
const ratio=(a:number,b:number)=>b?a/b:null;
const session=(r:Signal)=>r.visitor+'/'+r.session;
const item=(r:Signal)=>r.visitor+'/'+r.object;
const sessionItem=(r:Signal)=>session(r)+'/'+r.object;
const tripDay=(r:Signal)=>item(r)+'/'+r.civilDate;
const groupBy=(rows:Signal[],fn:(r:Signal)=>string)=>{
  const map=new Map<string,Signal[]>();
  for(const r of rows){
    const id=fn(r);
    if(!map.has(id))map.set(id,[]);
    map.get(id)!.push(r);
  }
  return map;
};
export function analyseStudy(data:Study,filter:InsightFilter,quota:number):Insights{
  if(filter.from && filter.to && filter.from>filter.to)throw new ApiError(422,'invalid-dates');
  const end=Math.min(midnight(data.asOf),filter.to?midnight(filter.to):Infinity)+day;
  const start=filter.from?midnight(filter.from):0;
  const known=new Set<string>();
  const events=data.events.filter(r=>{
    if(!r.permitted || r.bot || !r.committed || r.at>=end || r.at<start || filter.traffic!==r.traffic ||
      (filter.version && filter.version!==r.version) || (filter.age && filter.age!==r.age) ||
      (filter.stage && filter.stage!==r.stage) || known.has(r.event))return false;
    known.add(r.event);
    return true;
  }).sort((a,b)=>a.at-b.at);
  const rows=(kind:Signal['kind'])=>events.filter(r=>r.kind===kind);
  const rates:Insights['rates']=[];
  function rate(name:Insights['rates'][number]['name'],n:number,d:number){
    rates.push({name,numerator:n,denominator:d,ratio:ratio(n,d)});
  }
  const pages=rows('page');
  const sessions=groupBy(pages,session);
  const seen=rows('seen').filter(r=>r.object && r.foreground && (r.visibleMs??0)>=1000 &&
    (r.focused || (r.visiblePart??0)>=.5) && sessions.has(session(r)));
  const views=groupBy(seen,sessionItem);
  const eligible=unique(seen,session);
  // Pair a confirmed save with the same viewed object, then convert only once per session.
  const saves=rows('save').filter(r=>r.object && (views.get(sessionItem(r))?.[0]?.at??Infinity)<=r.at);
  const saved=unique(saves,session);
  rate('saved',saved.size,eligible.size);
  const mature=Array.from(groupBy(saves,item).values(),s=>s[0]).filter(s=>s.at+7*day<=end);
  for(const kind of ['plan','idea'] as const){
    const actions=groupBy(rows(kind),item);
    rate(kind==='plan'?'scheduled':'ideas',mature.filter(s=>actions.get(item(s))?.some(r=>r.at>=s.at && r.at-s.at<=7*day)).length,mature.length);
  }
  const trips=unique(rows('tripDay').filter(r=>r.object && r.civilDate),tripDay);
  const opened=unique(rows('today').filter(r=>trips.has(tripDay(r))),tripDay);
  rate('openedToday',opened.size,trips.size);
  const members=groupBy(rows('tripDay').filter(r=>r.object),r=>r.object!);
  const groups=[...members].filter(([,r])=>unique(r,e=>e.visitor).size>=2);
  const contributions=groupBy(rows('contribute'),r=>r.object??'');
  rate('collaboration',groups.filter(([id,participants])=>{
    const allowed=unique(participants,r=>r.visitor);
    return unique((contributions.get(id)??[]).filter(r=>allowed.has(r.visitor)),r=>r.visitor).size>=2;
  }).length,groups.length);
  const visitors=[...groupBy(pages,r=>r.visitor).values()];
  for(const days of [1,7,30] as const){
    const mature=visitors.filter(v=>local(v[0].at)+days<local(end));
    rate(days===1?'d1':days===7?'d7':'d30',mature.filter(v=>v.some(p=>local(p.at)-local(v[0].at)===days)).length,mature.length);
  }
  const created=[...groupBy(rows('create').filter(r=>r.object),r=>r.visitor).values()].filter(v=>v[0].at+90*day<=end);
  rate('secondTrip',created.filter(v=>v.some(p=>p.object!==v[0].object && p.at-v[0].at<=90*day)).length,created.length);
  const inspected=[...sessions.values()].filter(v=>v[0].cards!==undefined);
  rate('empty',inspected.filter(v=>v.every(p=>p.cards===0)).length,inspected.length);
  const authors=inspected.filter(v=>v[0].authors!==undefined && v[0].cards);
  rate('singleAuthor',authors.filter(v=>v[0].authors===1).length,authors.length);
  for(const [kind,name] of [['hide','hidden'],['report','reported'],['error','errors']] as const)
    rate(name,unique(rows(kind).filter(r=>sessions.has(session(r))),session).size,sessions.size);
  const appeals=unique(rows('appeal').filter(r=>r.object),r=>r.object!);
  rate('reversed',unique(rows('reverse').filter(r=>r.object && appeals.has(r.object)),r=>r.object!).size,appeals.size);
  const closed=unique(rows('caseClose'),r=>r.object??'');
  const oldest=rows('caseOpen').find(r=>r.object && !closed.has(r.object));
  const fixes=rows('fixPin').flatMap(r=>r.durationMs===undefined?[]:[r.durationMs]);
  const usage=(key:ResourceUnit)=>events.reduce((sum,e)=>sum+(e.units?.[key]??0),0);
  const useful=unique([...saves,...rows('plan')].filter(r=>eligible.has(session(r))),session);
  const activity={pages:pages.length,impressions:views.size,images:usage('images'),useful:useful.size};
  const {price,...source}=data.prices[filter.currency];
  // Prices in millionths of a currency unit keep intermediate calculations integral.
  const costs=resourceUnit.options.map(unit=>{
    const quantity=usage(unit);
    const basis=Object.fromEntries(denominator.options.map(key=>[key,ratio(1000*quantity,activity[key])]));
    const rate=price[unit];
    return {unit,quantity,basis,price:rate===undefined?null:rate/1e6,amount:rate===undefined?null:quantity*rate/1e6};
  });
  const total=activity.pages && costs.every(c=>c.quantity===0 || c.price!==null)?
    costs.reduce((n,c)=>n+(c.amount??0),0):null;
  // A unique image may need no model at all. Include work deferred in the
  // sample when estimating demand, then apply the scenario's own quota once.
  const uniqueImages=usage('uniqueImages');
  const modelDemand=Math.min(uniqueImages,usage('inferences')+usage('deferred'));
  const scenarios=[[9000,1200],[120000,15000],[1500000,150000]].map(([pages,images])=>{
    if(!activity.pages || !activity.images || !uniqueImages)return {pages,images,unique:null,inferences:null,total:null};
    const unique=Math.min(images,Math.round(images*uniqueImages/activity.images));
    const demand=Math.round(unique*modelDemand/uniqueImages);
    const inferences=Math.min(demand,quota*30);
    const projected=costs.map(c=>{
      const count=c.unit==='inferences'?inferences:c.unit==='uniqueImages'?unique:c.unit==='images'?images:
        c.unit==='deferred'?demand-inferences:Math.ceil(c.quantity*pages/activity.pages);
      return !count?0:c.price===null?null:c.price*count;
    });
    return {pages,images,unique,inferences,total:projected.includes(null)||source.fixedMonthly===null?null:
      source.fixedMonthly+projected.reduce<number>((sum,v)=>sum+(v??0),0)};
  });
  return insights.parse({filter,events:events.length,activity,rates,unitCosts:costs,total,scenarios,
    asOf:data.asOf,days:unique(events,r=>String(local(r.at))).size,source:{...source,currency:filter.currency},
    versions:[...unique(data.events.filter(e=>e.traffic===filter.traffic && !e.bot && e.permitted),r=>r.version)].sort(),
    oldestCaseHours:oldest?(end-oldest.at)/3600000:null,pinMeanHours:fixes.length?fixes.reduce((a,b)=>a+b,0)/fixes.length/3600000:null});
}

// Only the isolated QA loader writes the aggregate input. No endpoint accepts raw user events.
export function registerInsights({app,db,member}:ApiScope){
  const middleware=[staffOnly,member];
  app.openapi(createRoute({method:'get',path:'/v1/admin/insights',middleware,security:bearer,
    request:{query:insightFilter},responses:responses(insights,'Filtered offline product metrics and cost assumptions')}),async c=>{
    const store=db(),filter=c.req.valid('query');
    const result=await store.runTransaction(async tx=>{
      const {staff}=await requireStaff(c,store,tx);
      if(!staff.regions.includes('VN') || !staff.roles.some(role=>role==='analysis'||role==='operations'))
        throw new ApiError(403,'insights-required');
      const [source,config]=await tx.getAll(store.doc('adminStudies/current'),current(store));
      if(!source.exists)throw new ApiError(404,'missing-study');
      const limit=active(config.data()).limits.inferencesPerDay;
      return analyseStudy(study.parse(source.data()),filter,Math.min(240,limit));
    },{readOnly:true});
    return c.json(result,200);
  });
}
