import { z } from 'zod';

// Shared by journeys and guide copies without importing one schema from the other.
export const timezone = z.string().refine(value => {
  try { new Intl.DateTimeFormat('vi', { timeZone: value }); return true; } catch { return false; }
});

export const errorEnvelope = z.object({
  code: z.string(),
  requestId: z.uuid(),
  // Optional for older clients, offline responses and staged server upgrades.
  field: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/).optional(),
  retryable: z.boolean().optional(),
  retryAfterSeconds: z.number().int().positive().optional(),
  currentRevision: z.number().int().positive().optional(),
});
export const entityId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const operationId = z.string().regex(/^[A-Za-z0-9]{20}$/);
// Inclusive of both endpoints, including leap-year trips.
export const maxTripDays = 366;
export function tripSpan(start?: string | null, end?: string | null) {
  return start && end ? 1 + (Date.parse(end) - Date.parse(start)) / 86400000 : 0;
}
export function lastTripDate(first: string) {
  const last = new Date(Date.parse(first) + (maxTripDays - 1) * 86400000).toISOString();
  return last.startsWith('+') ? '9999-12-31' : last.slice(0, 10);
}

export const tripRoles = z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']);
export type TripRole = z.infer<typeof tripRoles>;

export const tripSummary = z.object({
  id: entityId,
  title: z.string().min(1).max(120),
  destination: z.string().max(120),
  timezone: z.string(),
  revision: z.number().positive().int(),
  state: z.enum(['OPEN', 'CLOSED']),
  startDate: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
  automaticEnd: z.literal(true).optional(),
  source: z.object({ guideId: entityId, version: z.number().int().positive(), title: z.string(), author: z.string() }).nullable().optional(),
});

export const travelMode = z.enum(['auto','motorcycle','pedestrian']);
const clockTime=z.iso.time({precision:-1});
export const visitPlan=z.object({
  minutes:z.number().int().min(1).max(1440),
  // Absent = unknown, [] = closed. Each window belongs to this visit day.
  windows:z.array(z.object({open:clockTime,close:clockTime}).strict()).max(2).optional(),
}).strict().refine(({windows})=>!windows || windows.every(({open,close},i)=>
  open<close && (!i || windows[i-1].close<=open)));
export type VisitPlan=z.infer<typeof visitPlan>;
export function minuteOfDay(time:string){
  return Number(time.slice(0,2))*60+Number(time.slice(3,5));
}
export function fitsVisit(start:number,visit?:VisitPlan){
  const end=start+(visit?.minutes??60);
  return start>=0 && end<=1440 && (!visit?.windows ||
    visit.windows.some(w=>minuteOfDay(w.open)<=start && end<=minuteOfDay(w.close)));
}
// Interpret wall time in the trip zone without depending on the device zone.
// Sample both sides of a clock change, then round trip each possible offset.
// No instant is chosen for a repeated wall time.
const zoneClocks = new Map<string,Intl.DateTimeFormat>();
export function localClockIssue(zone:string,date?:string|null,time?:string|null) {
  const value=localClockValue(zone,date,time);
  return typeof value==='number'?undefined:value;
}
export function localClockValue(zone:string,date?:string|null,time?:string|null,occurrence?:number) {
  const times=localClockCandidates(zone,date,time);
  if(!Array.isArray(times))return times;
  if(times.length===1)return times[0];
  return occurrence!==undefined && times.includes(occurrence) ? occurrence : 'repeated' as const;
}
export function localClockCandidates(zone:string,date?:string|null,time?:string|null) {
  if(!date || !time)return;
  const naive=Date.parse(date+'T'+time+':00Z');
  if(!Number.isFinite(naive))return;
  let clock=zoneClocks.get(zone);
  if(!clock){
    try{
      clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'2-digit',
        day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    }catch{return 'unknown' as const;}
    if(zoneClocks.size>=16)zoneClocks.clear();
    zoneClocks.set(zone,clock);
  }
  function local(instant:number){
    const p=Object.fromEntries(clock!.formatToParts(instant).map(part=>[part.type,part.value]));
    return Date.parse(p.year.padStart(4,'0')+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second+'Z');
  }
  const offsets=new Set([-36,0,36].map(h=>{
    const sample=naive+h*3600000;
    return local(sample)-sample;
  }));
  if(![...offsets].every(Number.isFinite))return 'unknown' as const;
  const candidates=[...offsets].filter(offset=>local(naive-offset)===naive);
  if(!candidates.length)return 'gap' as const;
  return candidates.map(offset=>naive-offset).sort((a,b)=>a-b);
}

type Slot = {
  date?: string | null; dayIndex?: number | null; time?: string | null;
  visit?: VisitPlan; id?: string; placeId?: string | null; occurrence?: number;
};

// Compare local calendar minutes, independent of the device time zone. A trip
// uses either civil dates or day numbers. An idea has no implicit start.
export function inspectSlot<T extends Slot>(items: readonly T[], draft: Slot, timezone?:string) {
  const start = minuteOfDay(draft.time ?? '');
  const duration = draft.visit?.minutes ?? 60;
  const day = draft.date ? Date.parse(draft.date) / 86400000 : draft.dayIndex;
  // Once a fold is involved, compare elapsed time. A civil clock alone
  // cannot tell two visits an hour apart at the same local time apart.
  const resolve = timezone && (draft.occurrence!==undefined || items.some(item=>item.occurrence!==undefined));
  const instant = resolve ? localClockValue(timezone,draft.date,draft.time,draft.occurrence) : undefined;
  let crossesFold = draft.occurrence!==undefined;
  const busy = items.flatMap(item => {
    if (!draft.time || !item.time || day == null || (draft.id && item.id === draft.id) ||
        !!draft.date !== !!item.date) return [];
    const other = item.date ? Date.parse(item.date) / 86400000 : item.dayIndex;
    if (other == null || Math.abs(day - other) > 1) return [];
    let from = (other - day) * 1440 + minuteOfDay(item.time);
    if(timezone && typeof instant==='number' && (draft.occurrence!==undefined || item.occurrence!==undefined)){
      const otherInstant=localClockValue(timezone,item.date,item.time,item.occurrence);
      if(typeof otherInstant==='number'){
        const elapsed=start+(otherInstant-instant)/60000;
        if(elapsed!==from)crossesFold=true;
        from=elapsed;
      }
    }
    return [{item, from, until: from + (item.visit?.minutes ?? 60)}];
  }).sort((a,b) => a.from - b.from);
  const overlaps = busy.flatMap(({item,from,until}) => {
    const minutes = Math.min(start + duration, until) - Math.max(start, from);
    return minutes > 0 ? [{item,minutes}] : [];
  });
  function next(buffer: number) {
    if (!draft.time || day == null || crossesFold) return;
    const windows = draft.visit?.windows?.map(w => [minuteOfDay(w.open), minuteOfDay(w.close)]) ?? [[0,1440]];
    for (const [open, close] of windows) {
      let candidate = Math.max(start,open);
      for (const {item,from,until} of busy) {
        const travel = item.placeId && item.placeId === draft.placeId ? 0 : buffer;
        if (candidate + duration + travel <= from) break;
        candidate = Math.max(candidate,until + travel);
      }
      if (candidate + duration <= close && fitsVisit(candidate,draft.visit)) {
        const value=String(Math.floor(candidate/60)).padStart(2,'0') + ':' + String(candidate%60).padStart(2,'0');
        if(!timezone || !localClockIssue(timezone,draft.date,value))return value;
      }
    }
  }
  const clockIssue=timezone ? localClockIssue(timezone,draft.date,draft.time) : undefined;
  return {overlaps,next,clockIssue};
}

export const editorialOrigin=z.object({place:entityId,note:entityId,choice:entityId}).strict();
// Only a declared duration can carry an activity across a calendar boundary.
// A missing duration does not establish that someone is still at a stop.
export function inProgress(stop:{date:string|null;time:string|null;visit?:VisitPlan;occurrence?:number},zone:string,now:number){
  if(!stop.date || !stop.time || !stop.visit || Math.abs(now-Date.parse(stop.date))>3*86400000)return false;
  const start=localClockValue(zone,stop.date,stop.time,stop.occurrence);
  return typeof start==='number' && start<=now && now<start+stop.visit.minutes*60000;
}

// Automatic planning can only change visits that have not started. An
// undated itinerary has no wall clock yet. Unknown local times fail closed.
type VisitClock={date?:string|null;time:string|null;occurrence?:number;visited?:boolean};
export function visitStarted(stop:VisitClock,zone:string,now:number){
  if(stop.visited)return true;
  if(!stop.date)return false;
  if(!stop.time){
    // An untimed visit is still available on its local day.
    try{
      const day=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
      return stop.date<day;
    }catch{return true;}
  }
  const start=localClockValue(zone,stop.date,stop.time,stop.occurrence);
  return typeof start!=='number' || start<=now;
}

// Check both ends. Pinning elapsed IDs alone would still allow compaction
// to move an unvisited stop into an earlier, already elapsed gap.
export function crossesVisitBoundary(before:VisitClock,after:VisitClock,zone:string,now:number){
  return visitStarted(before,zone,now) || visitStarted(after,zone,now);
}

export const tripStop = z.object({
  occurrence:z.number().int().optional().describe('Chosen Unix instant in milliseconds for a repeated local time only'),
  editorial:editorialOrigin.optional(),
  priority: z.literal(true).optional(),
  timeLocked: z.literal(true).optional(),
  visit:visitPlan.optional(),
  coordinates: z.tuple([z.number().min(-85).max(85),z.number().min(-180).max(180)])
    .refine(([lat,lon])=>lat!==0 || lon!==0).optional(),
  arrival: z.object({from:entityId,mode:travelMode}).optional(),
  id: entityId,
  title: z.string().min(1).max(120),
  placeId: entityId.nullable(),
  location: z.string().trim().min(1).max(120).optional(),
  date: z.iso.date().nullable(),
  time: z.iso.time({ precision: -1 }).nullable(),
  dayIndex: z.number().int().positive().nullable().optional(),
  visited: z.boolean().optional(),
});

// Read-only. Omitted from viewer projections, copies and mutation fields.
export const previousSlot = z.object({
  occurrence: tripStop.shape.occurrence,
  date: tripStop.shape.date, dayIndex: tripStop.shape.dayIndex, time: tripStop.shape.time,
  revision: z.number().int().positive(), source: z.enum(['OWNER','EDITOR']),
});
export const grantVersion = z.string().regex(/^\d{1,12}_\d{1,9}$/);
export const copyPreferences = z.object({
  people:z.number().int().min(1).max(99).optional(),
  budgetVnd:z.number().int().min(1).max(999_999_999_999).optional(),
  mode:z.enum(['walk','bike','motorbike','car','transit']).optional(),
}).strict();
export const tripReadResult = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('VIEWER'),
    grantVersion: grantVersion.optional(),
    trip: tripSummary,
    activities: z.array(tripStop),
  }),
  z.object({
    role: z.enum(['OWNER', 'EDITOR', 'COMPANION']),
    offlineGrant:z.string().regex(/^[a-f0-9]{64}$/).optional(),
    offlineUntil:z.number().int().positive().optional(),
    copyPreferences:copyPreferences.optional(),
    groupAlbum:z.literal(true).optional(),
    recap:z.literal(true).optional(),
    teamIdeas:z.literal(true).optional(),
    preparation:z.literal(true).optional(),
    groupRounds:z.literal(true).optional(),
    undoOrderFrom: entityId.optional(),
    grantVersion: grantVersion.optional(),
    trip: tripSummary,
    activities: z.array(tripStop.extend({ alternativeId:entityId.optional(), photoSuggestionId: entityId.optional(), previousSlot: previousSlot.optional(), sharedNote: z.string().max(2000).optional() })),
  }),
]);

export const operationReceipt = z.object({
  proposalId:entityId.optional(),
  maxOverlapMinutes: z.number().int().positive().max(1440).optional(),
  operationId,
  status: z.enum(['pending', 'confirmed', 'rejected']),
  revision: z.number().int().positive().optional(),
  code: z.string().nullable().optional(),
  currentRevision: z.number().int().positive().optional(),
});

export const pageQuery = z.object({ cursor: entityId.optional() });
export const resumeQuery = pageQuery.extend({
  restore: z.enum(['1', '2', '3', '4']).optional().describe('Extra pages on return. Ignored when following a cursor.'),
});
export const pageSize = 20;
export const bearer = [{ firebaseBearer: [] }];
export const openApiConfig = {
  openapi: '3.1.0',
  info: { title: 'TripMate Shared API', version: '2.0.0-beta.2' },
  servers: [{ url: 'https://api.heytripmate.me' }],
};

// Validate elapsed travel against the exact itinerary preview on both sides.
// Distances and durations remain estimates. Only the server owns the plan.
type RoutedSlot={date?:string|null;dayIndex?:number|null;time:string|null;visit?:VisitPlan};
export function routeIssue(zone:string,stops:RoutedSlot[],minutes:number[],exit?:RoutedSlot,prior:readonly RoutedSlot[]=[]){
  const rows=exit?[...stops,exit]:stops;
  if(minutes.length!==rows.length-1)return {index:0,reason:'count'} as const;
  let end:number|undefined;
  for(const [index,stop] of rows.entries()){
    if(!stop.time){
      if(index===stops.length)break;
      return {index,reason:'clock'} as const;
    }
    const start=stop.date?localClockValue(zone,stop.date,stop.time):
      ((stop.dayIndex??1)*1440+minuteOfDay(stop.time))*60000;
    if(typeof start!=='number')return {index,reason:'clock'} as const;
    if(index===0)for(const previous of prior){
      if(!previous.time || !!previous.date!==!!stop.date)continue;
      const gap=previous.date && stop.date?(Date.parse(stop.date)-Date.parse(previous.date))/86400000:
        (stop.dayIndex??1)-(previous.dayIndex??1);
      if(gap!==1)continue;
      const then=previous.date?localClockValue(zone,previous.date,previous.time):
        ((previous.dayIndex??1)*1440+minuteOfDay(previous.time))*60000;
      if(typeof then!=='number')return {index,reason:'clock'} as const;
      if(then+(previous.visit?.minutes??60)*60000>start)return {index,reason:'overnight'} as const;
    }
    if(end!==undefined && start<end+minutes[index-1]*60000)return {index,reason:'travel'} as const;
    if(index===stops.length)break;
    const duration=stop.visit?.minutes??60;
    end=start+duration*60000;
    if(stop.date){
      const finish=minuteOfDay(stop.time)+duration;
      const endDate=finish===1440?new Date(Date.parse(stop.date)+86400000).toISOString().slice(0,10):stop.date;
      const time=String(Math.floor(finish/60)%24).padStart(2,'0')+':'+String(finish%60).padStart(2,'0');
      if(localClockValue(zone,endDate,time)!==end)return {index,reason:'clock'} as const;
    }
  }
}
