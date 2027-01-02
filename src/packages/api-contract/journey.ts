import {transfer,transferIssue} from './transfer.ts';
export {transfer,transferIssue,transferModes,type Transfer} from './transfer.ts';
export {alternativeIssue} from './alternative.ts';
import {reservation} from './booking.ts';
export {reservation,bookingAmounts,type Reservation} from './booking.ts';
import {delayIntent} from './delay.ts';
export {delayIntent,delayedDay,adjustDelay,delayAdjustment} from './delay.ts';
import { currencyCode, currencyDigits, fitsCurrency } from './currency.ts';
export { currencyCode, currencyDigits, fitsCurrency };
import { z } from 'zod';
import { maxTripDays, tripSpan, minuteOfDay, fitsVisit, routeIssue, entityId, operationId, editorialOrigin, tripStop, tripSummary, timezone } from './schemas.ts';
import { publishedDay, audience, guideCostRange, travelMonth } from './social.ts';

export {timezone};
const dates = { startDate: z.iso.date().nullable(), endDate: z.iso.date().nullable() };
// Calendar preview and transaction use the same ordinal-day mapping. This
// preserves local wall clocks across time zones. No date means a relative day.
export function calendarChange<T extends Pick<z.infer<typeof tripStop>,'date'|'dayIndex'|'time'>>(
  activities: readonly T[], oldStart:string|null, start:string|null, end:string|null, overflow?:'ideas'|'last-day',
) {
  const span = tripSpan(start,end);
  return activities.map(before=>{
    const day = oldStart && before.date ? tripSpan(oldStart,before.date) : before.dayIndex;
    if (!day || day<1) return {before,after:before,outside:false,changed:false};
    const outside = !!end && day>span;
    const ordinal = outside && overflow==='last-day' ? span : day;
    const when = start && new Date(Date.parse(start)+(ordinal-1)*86400000).toISOString().slice(0,10);
    const after = outside && overflow==='ideas' ? {...before,date:null,dayIndex:null,time:null}
      : {...before,date:when,dayIndex:ordinal};
    const changed = after.date!==before.date || (!after.date && after.dayIndex!==before.dayIndex);
    return {before,after:changed ? after : before,outside,changed};
  });
}
const revision = z.number().int().positive();
// A transient authorization precondition. Never part of the shared activity.
export const placeOrigin = z.object({postId:entityId,commentId:entityId.optional()}).strict();
// An optional, ordered list for a catalog-based draft. No preferences or
// personal estimates cross the API. The first activity is the selected place.
export const draftSlot=z.object({
  placeId:entityId.optional(),
  day:z.number().int().min(1).max(maxTripDays),time:z.iso.time({precision:-1}),
  minutes:z.number().int().min(1).max(1440),title:z.string().trim().min(1).max(120).optional()
}).strict();
export type DraftSlot=z.infer<typeof draftSlot>;
export function draftIssue(slots:DraftSlot[],start:string,end:string,zone:string){
  const span=tripSpan(start,end);
  if(!slots.length || slots.length>12 || !span)return 'days';
  for(const [i,row] of slots.entries()){
    if(!draftSlot.safeParse(row).success || (!i && row.placeId) || (i?!row.title:row.title!==undefined))return 'fields';
    if((!i && row.day!==1) || row.day>span || (i && row.day<slots[i-1].day))return 'days';
    if(!fitsVisit(minuteOfDay(row.time),{minutes:row.minutes}))return 'clock';
  }
  const issue=routeIssue(zone,slots.map(row=>({
    date:new Date(Date.parse(start)+(row.day-1)*86400000).toISOString().slice(0,10),
    time:row.time,visit:{minutes:row.minutes}
  })),slots.slice(1).map(()=>0));
  if(issue)return issue.reason==='travel'?'overlap':'clock';
}
// Clock choices belong to a route only after the traveler confirms the
// preview. Validate the exact instants in route order, not request array order.
const savedTiming=z.object({time:z.iso.time({precision:-1}),minutes:z.number().int().min(1).max(1440)}).strict();
export type SavedTiming=z.infer<typeof savedTiming>;
export function savedTimesFit(slots:SavedTiming[],date:string,zone:string){
  if(!slots.length || !z.iso.date().safeParse(date).success || !timezone.safeParse(zone).success)return false;
  if(slots.some(s=>!savedTiming.safeParse(s).success || !fitsVisit(minuteOfDay(s.time),{minutes:s.minutes})))return false;
  return !routeIssue(zone,slots.map(s=>({date,time:s.time,visit:{minutes:s.minutes}})),slots.slice(1).map(()=>0));
}
const postNotes=z.array(z.object({
  placeId:entityId,text:z.string().trim().min(1).max(500),
}).strict()).min(1).max(8).optional();
export const tripCreate = z.object({
  initialBudgetVnd:z.number().int().positive().max(1_000_000_000).optional(),
  secondEditorial:z.object({source:editorialOrigin,title:z.string().trim().min(1).max(120)}).strict().optional(),
  firstEditorial:editorialOrigin.optional(),firstIdea:z.literal(true).optional(),
  agenda:z.array(draftSlot).min(1).max(12).optional(),
  operationId, title: z.string().trim().min(1).max(120), destination: z.string().trim().min(1).max(120), timezone,
  ...dates, placeOrigin:placeOrigin.optional(), firstPlaceId: entityId.optional(), firstLocation: tripStop.shape.location, firstCoordinates:tripStop.shape.coordinates, savedPlaceIds: z.array(entityId).max(20),
  postPlaces: z.object({ postId: entityId, privateNotes:postNotes, addedPlaceId: entityId.optional(), placeIds: z.array(entityId).min(1).max(8) }).strict().optional(),
  savedSchedule: z.array(z.object({
    placeId: entityId, day: z.number().int().min(1).max(maxTripDays), transfer:transfer.optional(), timing:savedTiming.optional(),
  }).strict()).min(1).max(20).optional(),
}).strict().refine(row => {
  if(row.firstIdea && (!row.firstLocation && !row.firstPlaceId || row.agenda))return false;
  if(row.secondEditorial){
    const {source}=row.secondEditorial,first=row.firstEditorial;
    if(!first || first.note!==source.note || first.place!==source.place || first.choice===source.choice ||
      first.choice==='general' || source.choice==='general' || row.savedPlaceIds.length || row.agenda)return false;
  }
  if(row.firstEditorial && (!row.firstLocation || row.firstCoordinates || row.placeOrigin))return false;
  if(row.agenda && ((!row.firstPlaceId && !row.firstLocation?.trim()) || row.firstEditorial || row.firstCoordinates || row.placeOrigin || row.savedPlaceIds.length || row.postPlaces ||
    !row.startDate || !row.endDate || draftIssue(row.agenda,row.startDate,row.endDate,row.timezone)))return false;
  if(row.firstCoordinates && (!row.firstLocation || row.placeOrigin))return false;
  if (row.postPlaces && (row.savedPlaceIds.length || row.firstPlaceId || row.firstLocation ||
    new Set(row.postPlaces.placeIds).size !== row.postPlaces.placeIds.length)) return false;
  if(row.postPlaces?.addedPlaceId && (row.postPlaces.placeIds.length!==2 || !row.postPlaces.placeIds.includes(row.postPlaces.addedPlaceId)))return false;
  if (!row.savedSchedule) return true;
  const days = row.startDate ? 1 + (Date.parse(row.endDate ?? row.startDate) - Date.parse(row.startDate)) / 86400000 : maxTripDays;
  const ids = new Set(row.savedSchedule.map(item => item.placeId));
  const order=row.postPlaces?.placeIds ?? row.savedPlaceIds;
  const scheduled=[...row.savedSchedule].sort((a,b)=>a.day-b.day || order.indexOf(a.placeId)-order.indexOf(b.placeId));
  if(scheduled.some(slot=>slot.timing)){
    if(!row.startDate || !Number.isFinite(Date.parse(row.startDate)) || row.firstPlaceId ||
      row.firstLocation || row.agenda || scheduled.some(slot=>slot.transfer) || new Set(order).size!==order.length)return false;
    for(const day of new Set(scheduled.filter(slot=>slot.timing).map(slot=>slot.day))){
      if(!Number.isInteger(day) || day<1 || day>maxTripDays)return false;
      const rows=scheduled.filter(slot=>slot.day===day);
      const times=rows.flatMap(slot=>slot.timing?[slot.timing]:[]);
      const date=new Date(Date.parse(row.startDate)+(day-1)*86400000).toISOString().slice(0,10);
      if(times.length!==rows.length || !savedTimesFit(times,date,row.timezone))return false;
    }
  }
  for(const [index,stop] of scheduled.entries()){
    const leg=stop.transfer;
    if(!leg)continue;
    const previous=scheduled[index-1];
    if(!previous || previous.placeId!==leg.from || transferIssue(leg,previous.day,stop.day,row.startDate,row.timezone))return false;
  }
  return ids.size === row.savedSchedule.length && row.savedSchedule.every(item =>
    item.day <= days && item.placeId !== row.firstPlaceId && (row.postPlaces?.placeIds ?? row.savedPlaceIds).includes(item.placeId));
}, { path: ['savedSchedule'], message: 'Schedule each saved place once within the trip dates.' }).refine(row => !(row.firstPlaceId && row.firstLocation), {
  path: ['firstLocation'], message: 'Choose one first stop.',
}).refine(row => (
  (row.startDate === null && row.endDate === null) ||
  (row.startDate !== null && (row.endDate === null || (row.startDate <= row.endDate && tripSpan(row.startDate, row.endDate) <= maxTripDays)))
), { path: ['endDate'], message: 'End date must follow start date.' });
export const proposalPhoto = z.object({
  postId: entityId, mediaId: entityId, commentId: entityId.optional(),
}).strict();
export const tripParams = z.object({ tripId: entityId });

// Details are retrieved on demand, separately from public guide projections.
// A place is canonical only when the catalog supplied its ID. Match a stable
// earlier visit for an explicit repeat, independently of time overlaps.
type Editorial=z.infer<typeof editorialOrigin>;
export function visitsFor<T extends {id:string;editorial?:Editorial;placeId?:string|null;date?:string|null;dayIndex?:number|null;time?:string|null}>(
  activities:readonly T[],placeId?:string|null,except?:string,source?:Editorial,
){
  if(!placeId && !source)return [];
  return activities.filter(row=>row.id!==except && (placeId ? row.placeId===placeId :
    source && row.editorial?.place===source.place && row.editorial.note===source.note && row.editorial.choice===source.choice)).sort((a,b)=>
    (a.date??'9999').localeCompare(b.date??'9999') ||
    (a.dayIndex??Infinity)-(b.dayIndex??Infinity) ||
    (a.time??'99').localeCompare(b.time??'99') || a.id.localeCompare(b.id));
}

type IdeaPoint={title:string;coordinates?:readonly [number,number]};
// A hint only. An overlapping name or nearby pin never implies consent to merge.
export function relatedIdeas(a:IdeaPoint,b:IdeaPoint){
  const normalized=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const label=normalized(a.title);
  const sameName=!!label && label===normalized(b.title);
  if(!a.coordinates || !b.coordinates)return sameName?{sameName}:null;
  const rad=Math.PI/180;
  const [lat1,lon1]=a.coordinates,[lat2,lon2]=b.coordinates;
  const h=Math.sin((lat2-lat1)*rad/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lon2-lon1)*rad/2)**2;
  const distance=2*6371000*Math.asin(Math.sqrt(Math.min(1,h)));
  return distance<=100 || sameName?{sameName,meters:Math.round(distance)}:null;
}
export const ideaNote=z.object({
  text:z.string().trim().max(600), estimate:z.number().int().positive().max(1_000_000_000).optional(),
  priority:z.boolean().optional(),
}).strict();
export const ideaParams=tripParams.extend({suggestionId:entityId});
export const ideaSourceQuery=z.object({kind:z.enum(['post','place']),id:entityId}).strict();
export const ideaSource=z.object({
  author:z.string().optional(),
  places:z.array(z.object({id:entityId,name:z.string(),destination:z.string(),region:z.string().optional(),coordinates:tripStop.shape.coordinates})),
});
export const ideaEntry=z.object({
  id:entityId,author:z.string(),createdAt:z.number().int(),kind:z.enum(['proposal','comment']),
  proposedTitle:tripStop.shape.title.optional(),proposedPoint:tripStop.shape.coordinates,
  hasPhoto:z.literal(true).optional(),note:ideaNote,source:z.enum(['post','comment','place','manual']).optional(),
});
export const ideaAction=z.discriminatedUnion('action',[
  z.object({action:z.literal('comment'),operationId,note:ideaNote}).strict(),
  z.object({action:z.literal('skip'),operationId,baseRevision:revision}).strict(),
]);
const editFields = z.object({
  occurrence:tripStop.shape.occurrence,
  priority: z.boolean().optional(),
  visit:tripStop.shape.visit,
  coordinates: tripStop.shape.coordinates,
  title: tripStop.shape.title.trim(), placeId: tripStop.shape.placeId, location: tripStop.shape.location,
  date: tripStop.shape.date, time: tripStop.shape.time,
  dayIndex: z.number().int().positive().max(maxTripDays).nullable(),
  sharedNote: z.string().max(2000),
});
const routeDays = z.array(z.number().int().min(1).max(maxTripDays).nullable()).min(1).max(20).optional();
export const mutation = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reminder'), operationId, baseRevision: revision,
    change: z.discriminatedUnion('kind', [
      z.object({ kind:z.literal('add'), text:z.string().trim().min(1).max(160) }).strict(),
      z.object({ kind:z.literal('mark'), id:operationId, done:z.boolean() }).strict(),
      z.object({ kind:z.literal('remove'), id:operationId }).strict(),
    ]) }).strict(),
  z.object({ action: z.literal('set-time-lock'), operationId, baseRevision:revision, stopId:entityId, locked:z.boolean() }).strict(),
  z.object({action:z.literal('alternative'),operationId,baseRevision:revision,
    mode:z.enum(['link','activate','unlink']),stopId:entityId,ideaId:entityId.nullable()}).strict(),
  z.object({action:z.literal('delay-day'),operationId,baseRevision:revision,intent:delayIntent,
    expected:z.array(z.object({id:entityId,time:tripStop.shape.time.unwrap()}).strict()).min(1).max(250)}).strict(),
  z.object({ action: z.literal('undo-order'), operationId, baseRevision:revision }).strict(),
  z.object({ action: z.literal('arrange-day'), operationId, baseRevision:revision,
    stopIds:z.array(entityId).min(2).max(250) }).strict(),
  z.object({ action: z.literal('copy-day'), operationId, baseRevision:revision,
    first:entityId, targetDay:z.number().int().min(1).max(maxTripDays) }).strict(),
  z.object({ action: z.literal('reorder-day'), operationId, baseRevision: revision,
    previewAt:z.number().int().nonnegative().optional(),
    travelMinutes:z.array(z.number().int().min(0).max(10080)).min(1).max(250).optional(),
    stopIds:z.array(entityId).min(2).max(250), times:z.array(tripStop.shape.time.unwrap()).min(2).max(250).optional() }).strict(),
  z.object({ action: z.literal('set-transport'), operationId, baseRevision: revision,
    stopId:entityId, arrival:tripStop.shape.arrival.unwrap().strict() }).strict(),
  z.object({ action: z.literal('save-stop'), editorial:editorialOrigin.optional(), repeatOf:entityId.optional(), placeOrigin:placeOrigin.optional(), operationId, baseRevision: revision, stopId: entityId,
    fields: editFields, privateNote: z.string().max(2000) }).strict(),
  z.object({ action: z.literal('remove-stop'), operationId, baseRevision: revision, stopId: entityId }).strict(),
  z.object({ action: z.literal('append-saved'), repeatOf:z.array(entityId).max(20).optional(), operationId, baseRevision: revision, placeIds: z.array(entityId).min(1).max(20), days: routeDays, times:z.array(savedTiming.nullable()).min(1).max(20).optional() }).strict(),
  z.object({ action: z.literal('append-post'), privateNotes:postNotes, repeatOf:z.array(entityId).max(8).optional(), operationId, baseRevision: revision, postId: entityId,
    placeIds: z.array(entityId).min(1).max(8), days: routeDays, times:z.array(savedTiming.nullable()).min(1).max(20).optional() }).strict(),
  z.object({ action: z.literal('state'), operationId, baseRevision: revision, state: z.enum(['OPEN', 'CLOSED']) }).strict(),
  z.object({ action: z.literal('dates'), operationId, baseRevision: revision, ...dates,
    overflow: z.enum(['ideas','last-day']).optional(), timezone: timezone.optional() }).strict(),
  z.object({ action: z.literal('skip-today'), operationId, baseRevision: revision, stopId:entityId,
    date:z.iso.date(), undoOf:operationId.optional() }).strict(),
  z.object({action:z.literal('arrive'),operationId,baseRevision:revision,stopId:entityId,date:z.iso.date(),undoOf:operationId.optional()}).strict(),
  z.object({ action: z.literal('check-in'), arrivalId:operationId.optional(), undoOf: operationId.optional(), confirmedEarly: z.boolean().optional(), operationId, baseRevision: revision, stopId: entityId }).strict(),
  z.object({ action: z.literal('suggest'), editorial:editorialOrigin.optional(), coordinates:tripStop.shape.coordinates, join:entityId.optional(), separate:z.literal(true).optional(), note:ideaNote.optional(), placeOrigin:placeOrigin.optional(), photo: proposalPhoto.optional(), operationId, baseRevision: revision, placeId: entityId.optional(), location: tripStop.shape.location }).strict(),
  z.object({ action: z.literal('vote'), operationId, baseRevision: revision, suggestionId: entityId, support: z.boolean() }).strict(),
  z.object({ action: z.literal('accept-suggestion'), repeatOf:entityId.optional(), operationId, baseRevision: revision, suggestionId: entityId,
    day: z.number().int().min(1).max(maxTripDays).optional(), time: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional() }).strict(),
]);
export const privateTrip = z.object({
  observedAt:z.number().int().nonnegative().optional(),
  arrival:z.object({stopId:entityId,date:z.iso.date(),operationId}).optional(),
  skipped: z.array(z.object({stopId:entityId, date:z.iso.date(), operationId})).max(250).optional(),
  reminders: z.array(z.object({ id:operationId, text:z.string().max(160), done:z.boolean() })).max(60).optional(),
  stopNotes: z.record(entityId, z.string()), visited: z.array(entityId) });
export const suggestion = z.object({ editorial:editorialOrigin.optional(), coordinates:tripStop.shape.coordinates, hasPhoto: z.literal(true).optional(), id: entityId, placeId: entityId.nullable(), title: z.string(), status: z.enum(['pending', 'accepted','skipped']),
  votes: z.number().int().nonnegative(), supported: z.boolean(), stop: tripStop.pick({ id:true, title:true, date:true, dayIndex:true, time:true }).optional() });
export const memoryPin = z.object({
  baseRevision: revision, privatePin: tripStop.shape.coordinates.unwrap().nullable(),
}).strict();
export const memory = z.object({
  privatePin: tripStop.shape.coordinates,
  role: z.enum(['OWNER','EDITOR','COMPANION']).optional(),
  canDetach: z.literal(true).optional(),
  id: entityId, tripId: entityId, stopId: entityId, title: z.string(), placeId: entityId.nullable(),
  timezone, visitedAt: z.number().int(), revision: revision.default(1), note: z.string().max(2000), mediaIds: z.array(entityId).max(20),
});
export const albumAudience=z.enum(['private','group','recap']);
export const photoGrant=z.object({
  mediaId:entityId,audience:albumAudience,version:entityId,showDay:z.boolean(),
});
export const memoryGrants=z.object({items:z.array(photoGrant).max(20),day:z.iso.date()});
export const albumDecision=photoGrant.extend({operationId,revision}).strict()
  .refine(value=>value.audience!=='private'||!value.showDay);
export const albumPhoto=z.object({
  id:entityId,version:entityId,author:z.string(),own:z.boolean(),day:z.iso.date().optional(),canRecap:z.boolean(),
});
export const recapLink=albumPhoto.pick({id:true,version:true}).strict();
export const recapEdit=z.object({
  title:z.string().trim().max(72).optional(),
  moment:z.string().trim().max(240),favorite:entityId.nullable(),places:z.array(entityId).max(250),
  photos:z.array(recapLink).max(8),showVisits:z.boolean(),showDistance:z.boolean(),confirmCost:guideCostRange.strict().optional(),
}).strict().refine(row=>new Set(row.places).size===row.places.length &&
  new Set(row.photos.map(p=>p.id)).size===row.photos.length && (!row.favorite || row.places.includes(row.favorite)));
export const recapAction=z.discriminatedUnion('action',[
  z.object({action:z.literal('save'),operationId,expected:entityId,snapshot:entityId,edit:recapEdit}).strict(),
  z.object({action:z.literal('share'),operationId,expected:entityId,snapshot:entityId}).strict(),
  z.object({action:z.literal('withdraw'),operationId,expected:entityId}).strict(),
]);
export const recapPlace=z.object({id:entityId,name:z.string(),destination:z.string(),category:z.string(),region:z.string(),photo:z.string(),coordinates:tripStop.shape.coordinates});
export const pinList=z.enum(['want','upcoming','return','favorite']);
export const pinGroup=z.enum(['visited',...pinList.options]);
export const mapSettings=z.object({
  version:entityId,hidden:z.array(pinGroup),lists:z.object({
    want:z.array(entityId),upcoming:z.array(entityId),return:z.array(entityId),favorite:z.array(entityId),
  }),
  places:z.array(recapPlace.extend({province:z.string(),country:z.string()})),
});
export const footprintVisit=z.object({
  suggestedPlaceId:entityId.optional(),
  abroad:z.literal(true).optional(),
  id:entityId,version:entityId,placeId:entityId.nullable(),day:z.iso.date(),hidden:z.boolean(),tripKey:entityId,
});
const mapWrite={operationId,expected:entityId};
export const mapChange=z.discriminatedUnion('action',[
  z.object({...mapWrite,action:z.literal('list'),list:pinList,placeId:entityId,enabled:z.boolean()}).strict(),
  z.object({...mapWrite,action:z.literal('visibility'),list:pinGroup,hidden:z.boolean()}).strict(),
  z.object({...mapWrite,action:z.literal('edit'),id:entityId,placeId:entityId,day:z.iso.date(),abroad:z.boolean().optional()}).strict(),
  z.object({...mapWrite,action:z.literal('hide'),id:entityId,hidden:z.boolean()}).strict(),
  z.object({...mapWrite,action:z.literal('remove'),id:entityId}).strict(),
]);
export const recapCard=z.object({
  title:recapEdit.shape.title,
  author:z.string(),days:z.number().int().positive().nullable(),visits:z.number().int().nonnegative().optional(),
  meters:z.number().int().nonnegative().optional(),moment:z.string(),favorite:entityId.nullable(),places:z.array(recapPlace),
  photos:z.array(albumPhoto),costRange:guideCostRange.optional(),removed:z.boolean(),
});
export const recapRead=z.object({
  timeline:z.array(z.object({day:z.iso.date(),placeId:entityId.nullable()})).max(250).optional(),
  segments:z.object({known:z.number().int().nonnegative(),meters:z.number().int().nonnegative(),missing:z.number().int().nonnegative()}).optional(),
  version:entityId,snapshot:entityId,places:z.array(recapPlace.extend({day:z.iso.date()})),
  visits:z.number().int().nonnegative(),partial:z.boolean(),days:z.number().int().positive().nullable(),
  meters:z.number().int().nonnegative().nullable(),
  draft:recapCard.optional(),shared:z.boolean(),stale:z.boolean(),
});
export const memoryEdit = z.object({
  detach: z.array(entityId).min(1).max(20).optional(), baseRevision: revision.optional(), note: z.string().max(2000), mediaIds: z.array(entityId).max(20) }).strict();
// One bit per plan row at baseRevision. No private stop identifiers in URLs or releases.
export const guideSelection = z.string().regex(/^[01]{1,250}$/);
export const guidePublish = z.object({
  confirmTimezone: timezone.optional(),
  selection: guideSelection.optional(), confirmCost: guideCostRange.strict().optional(),
  operationId, baseRevision: revision, includeSchedule: z.boolean().optional(), summary: z.string().trim().max(1200), tips: z.string().trim().max(1200),
  visibility: audience, travelMonth: travelMonth.optional(),
}).strict();
export const guidePreview = z.object({
  timezone: timezone.optional(),
  title: z.string(), destination: z.string(), revision, cover: z.string().nullable(),
  itinerary: z.array(publishedDay), unscheduled: z.number().int().optional(),
  travelMonth: travelMonth.optional(), costRange: guideCostRange.optional(),
});

export const expenseCategories = ['Di chuyển', 'Lưu trú', 'Ăn uống', 'Vé tham quan', 'Mua sắm', 'Khác'] as const;
// Same integer allocation for writing, reversing and explaining an existing
// shared expense. The stored participant list is independent of today's roster.
export function equalExpenseShares(minorAmount: number, participants: readonly string[]) {
  if (!participants.length) return [];
  const people = [...participants].sort();
  const divided = Math.floor(minorAmount / people.length);
  const remainder = minorAmount % people.length;
  return people.map((uid, index) => ({ uid, minorAmount: divided + (index < remainder ? 1 : 0) }));
}

export const fundMove=z.enum(['contribute','return']);
const fundMoney=z.number().int().nonnegative();
// All amounts in a fund use its single currency, in minor units. Legacy books are VND.
export const fundBook=z.object({
  currency:currencyCode.optional(),target:fundMoney,
  accounts:z.array(z.object({uid:entityId,incoming:fundMoney,returned:fundMoney,spent:fundMoney})).max(100),
});
export const fundInput=z.discriminatedUnion('action',[
  z.object({action:z.literal('target'),currency:currencyCode.optional(),amount:fundMoney.max(1_000_000_000),operationId,version:entityId}).strict(),
  z.object({action:z.literal('spend'),currency:currencyCode.optional(),paid:z.array(z.object({uid:entityId,minorAmount:fundMoney.positive()})).min(1).max(20),amount:fundMoney.positive().max(1_000_000_000),operationId,version:entityId,
    category:z.enum(expenseCategories),note:z.string().trim().min(1).max(200),splitWith:z.array(entityId).min(1).max(20),
    activityId:entityId.optional(),distinctActivity:z.literal(true).optional()}).strict(),
]);
export type FundBook=z.infer<typeof fundBook>;
export function fundLines(book:FundBook){
  return book.accounts.map(row=>({...row,left:row.incoming-row.spent-row.returned}));
}
export function fundTotals(book:FundBook){
  return fundLines(book).reduce((sum,line)=>({incoming:sum.incoming+line.incoming,spent:sum.spent+line.spent,
    returned:sum.returned+line.returned,left:sum.left+line.left}),{incoming:0,returned:0,spent:0,left:0});
}
export function debitFund(book:FundBook,amount:number){
  const available=fundLines(book).filter(line=>line.left>0).map(row=>({uid:row.uid,minorAmount:row.left}));
  if(!Number.isSafeInteger(amount)||amount<=0||fundTotals(book).left<amount)return null;
  const paid=apportion(amount,available).filter(line=>line.minorAmount);
  const accounts=book.accounts.map(row=>({...row,spent:row.spent+(paid.find(item=>item.uid===row.uid)?.minorAmount??0)}));
  return {paid,book:{...book,accounts}};
}

export const budget = z.object({ currency: currencyCode, amount: z.number().nonnegative().max(1_000_000_000) }).strict();
const moneyPart=z.object({uid:entityId,minorAmount:z.number().int().positive().max(1_000_000_000_000)}).strict();
const parts=z.array(moneyPart).min(1).max(20).refine(rows=>new Set(rows.map(item=>item.uid)).size===rows.length);
export const costAllocation=z.object({
  paid:parts,method:z.enum(['equal','parts','percent','exact']),weights:parts,
}).strict();
export type Allocation=z.infer<typeof costAllocation>;
type Line=Allocation['paid'][number];
export function apportion(total:number,weights:Line[]){
  const denom=weights.reduce((n,row)=>n+BigInt(row.minorAmount),0n);
  if(denom<=0n || !Number.isSafeInteger(total) || total<0)throw new Error('invalid-allocation');
  const rows=weights.map(row=>{
    const numerator=BigInt(total)*BigInt(row.minorAmount);
    return {uid:row.uid,minorAmount:Number(numerator/denom),remainder:numerator%denom};
  }).sort((a,b)=>a.remainder===b.remainder?(a.uid===b.uid?0:a.uid<b.uid?-1:1):a.remainder>b.remainder?-1:1);
  const extra=total-rows.reduce((sum,item)=>sum+item.minorAmount,0);
  return rows.map(({uid,minorAmount},i)=>({uid,minorAmount:minorAmount+(i<extra?1:0)}));
}
export function allocateExpense(total:number,input:Allocation){
  const sum=(rows:Line[])=>rows.reduce((value,row)=>value+row.minorAmount,0);
  if(!Number.isSafeInteger(total)||total<=0||sum(input.paid)!==total)return null;
  const units=sum(input.weights);
  if((input.method==='exact' && units!==total) || (input.method==='percent' && units!==10000) ||
    (input.method==='equal' && input.weights.some(row=>row.minorAmount!==1)))return null;
  return {paid:input.paid,shares:apportion(total,input.weights)};
}

export type Outstanding={amount:number;paid:Line[];shares:Line[]};
export function refundAllocation(before:Outstanding,amount:number){
  if(!Number.isSafeInteger(amount)||amount<=0||amount>before.amount)throw new Error('refund-limit');
  const take=(rows:Line[])=>{
    if(rows.reduce((sum,item)=>sum+item.minorAmount,0)!==before.amount)throw new Error('refund-total');
    const taken=apportion(amount,rows).filter(item=>item.minorAmount>0);
    const map=new Map(taken.map(item=>[item.uid,item.minorAmount]));
    const left=rows.map(item=>({uid:item.uid,minorAmount:item.minorAmount-(map.get(item.uid)??0)}));
    return {taken,left};
  };
  const paid=take(before.paid),shares=take(before.shares);
  return {paid:paid.taken,shares:shares.taken,next:{amount:before.amount-amount,paid:paid.left,shares:shares.left}};
}

export const plannedExpense=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('purchase'),deposit:z.literal(true).optional(),operationId,allocation:costAllocation,activityId:entityId.optional(),distinctActivity:z.literal(true).optional(),
    originalAmount:z.number().positive().max(1_000_000_000),currency:currencyCode,category:z.enum(expenseCategories),
    note:z.string().trim().min(1).max(200)}).strict(),
  z.object({kind:z.enum(['refund','apply-deposit']),operationId,sourceId:entityId,expected:entityId,minorAmount:moneyPart.shape.minorAmount,
    note:z.string().trim().min(1).max(200)}).strict(),
]);
const remainder=z.array(z.object({uid:entityId,minorAmount:z.number().int().nonnegative()})).max(20);
export const refundable=z.object({version:entityId,amount:z.number().int().nonnegative(),paid:remainder,shares:remainder});

const expenseFields = z.object({
  originalAmount: z.number().positive().max(1_000_000_000), currency: currencyCode,
  category: z.enum(expenseCategories), note: z.string().max(200),
  visibility: z.enum(['shared', 'private']), payerUid: entityId.optional(),
  splitWith: z.array(entityId).max(20),
});
export const tripListEntry = z.discriminatedUnion('available', [
  z.object({ available: z.literal(false), id: entityId, personalBalance:z.literal(true).optional() }),
  z.object({ available: z.literal(true), id: entityId, trip: tripSummary,
    finances: z.object({ budget: budget.nullable(), sharedActual: z.record(currencyCode, z.number().int().nonnegative()) }).optional(),
    role: z.enum(['OWNER', 'EDITOR', 'COMPANION', 'VIEWER']) }),
]);
export const expenseInput = expenseFields.extend({ operationId, baseRevision: revision, expenseId: entityId.optional(), expectedVersion: revision.optional(),
  booking:z.object({id:entityId,version:entityId}).strict().optional(),
  separatePayment:z.literal(true).optional(),distinctActivity:z.literal(true).optional(),
  offlineGrant:z.string().regex(/^[a-f0-9]{64}$/).optional(),
  // Only private rows can be guarded by their own version instead of the itinerary.
  independentPrivate: z.literal(true).optional(),
}).strict().refine(row=>!row.distinctActivity || (row.visibility==='shared' && !row.expenseId))
  .refine(row=>!row.separatePayment || (row.visibility==='private' && !row.expenseId))
  .refine(row=>!row.booking || (row.independentPrivate && row.visibility==='private' && !row.offlineGrant &&
  !row.expenseId && !row.expectedVersion && !row.payerUid && !row.note && !row.splitWith.length))
  .refine(row=>!row.offlineGrant || (row.independentPrivate && !row.expenseId && !row.payerUid && !row.splitWith.length && row.currency==='VND' && Number.isSafeInteger(row.originalAmount)))
  .refine(row => !row.independentPrivate || (row.visibility === "private" && (!row.expenseId || !!row.expectedVersion)))
  .refine(row => new Set(row.splitWith).size === row.splitWith.length);
export const expense = expenseFields.extend({
  deposit:z.enum(['held','returned','applied']).optional(),depositId:entityId.optional(),
  funded:z.literal(true).optional(),allocation:costAllocation.optional(),refundOf:entityId.optional(),activityId:entityId.optional(),
  version: revision.optional(), id: entityId, ownerUid: entityId, createdAt: z.number().int(),
});
export const settlement = z.object({ from: entityId, to: entityId, currency: currencyCode, minorAmount: z.number().int().positive() });
export const financePermission = z.object({
  operationId, uid: entityId, expected: entityId, manage: z.boolean(),
}).strict();
export const myPayment=z.object({
  code:z.string(),token:entityId,direction:z.enum(['pay','receive']),currency:currencyCode,
  minorAmount:z.number().int().positive(),kind:z.enum(['balance','return','contribute']),
  state:z.enum(['ready','pending','disputed','stale']),
});
export const myBalance=z.object({
  items:z.array(myPayment),more:z.boolean(),nextCursor:entityId.optional(),
  last:myPayment.omit({state:true,token:true}).extend({createdAt:z.number().int()}).optional(),
});
export const myDecision=z.object({
  token:entityId,action:z.enum(['propose','confirm','cancel','dispute']),operationId,cursor:entityId.optional(),
}).strict();
export const transferCase=settlement.extend({fund:fundMove.optional()});
export const reconciliation = z.discriminatedUnion('action', [
  transferCase.extend({ action: z.literal('propose'), operationId, version: entityId }).strict(),
  z.object({ action: z.enum(['cancel', 'dispute', 'confirm']), operationId, id: entityId, version: entityId }).strict(),
]);
export const pendingTransfer = transferCase.extend({
  id: entityId, version: entityId, status: z.enum(['pending', 'disputed']), confirmable: z.boolean(), canDispute:z.boolean(),
});
export const reconciliationEvent = transferCase.extend({
  id: entityId, actor: entityId, action: z.enum(['propose', 'cancel', 'dispute', 'confirm']), createdAt: z.number().int(),
});
const categoryLimit=z.object({
  currency:currencyCode,minorAmount:z.number().int().positive().max(1_000_000_000_000),
  warnAt:z.number().int().min(1).max(100),
}).strict().refine(value=>value.minorAmount<=1_000_000_000*10**currencyDigits(value.currency));
export const limitInput=z.object({
  visibility:z.enum(['private','shared']),category:z.enum(expenseCategories),
  limit:categoryLimit.nullable(),operationId,version:entityId,
}).strict();
export const categoryPlan=z.object({
  version:entityId,
  limits:z.array(z.object({category:z.enum(expenseCategories),limit:categoryLimit})).max(expenseCategories.length),
  totals:z.array(z.object({category:z.enum(expenseCategories),currency:currencyCode,amount:z.number().int().nonnegative()})).nullable(),
});
export type CategoryPlan=z.infer<typeof categoryPlan>;
export const ledgerSnapshot=z.object({
  visibility:z.enum(['private','shared']),
  actual:z.record(currencyCode,z.number().int().nonnegative()),
  plan:categoryPlan,
});
export type LedgerSnapshot=z.infer<typeof ledgerSnapshot>;
export function usageLevel(amount:number,limit:{minorAmount:number;warnAt:number}){
  return amount>limit.minorAmount?'over':BigInt(amount)*100n>=BigInt(limit.minorAmount)*BigInt(limit.warnAt)?'warn':'ok';
}
export const sharedSpending=z.object({
  revision,budget:budget.nullable(),sharedActual:z.record(currencyCode,z.number().int().nonnegative()),
  plan:categoryPlan,
}).strict();
export const expensesOverview = z.object({
  budget: budget.nullable(), actual: z.record(currencyCode, z.number().int().nonnegative()),
  sharedActual: z.record(currencyCode, z.number().int().nonnegative()).optional(),
  privateActual: z.record(currencyCode, z.number().int().nonnegative()).optional(),
  split: z.array(settlement.extend({ proposalVersion: entityId.optional() })),
  finance: z.object({
    version: entityId, pending: z.array(pendingTransfer), hasHistory:z.boolean(),
    deposits:z.record(currencyCode,z.number().int().nonnegative()).optional(),
    categories:z.object({shared:categoryPlan,private:categoryPlan}).optional(),
    fund:z.object({currency:currencyCode.optional(),currencyLocked:z.boolean().optional(),target:fundMoney,incoming:fundMoney,returned:fundMoney,spent:fundMoney,left:fundMoney,
      accounts:fundBook.shape.accounts,managers:z.array(entityId)}).optional(),
    permissions: z.array(z.object({ uid: entityId, expected: entityId, manage: z.boolean() })).optional(),
  }).optional(),
  former: z.array(z.object({ uid: entityId, code: z.string(), viewer: z.literal(true).optional() })).optional(),
  members: z.array(z.object({ uid: entityId, name: z.string() })),
  canManage: z.boolean(),
});

export const teamTask=z.object({
  id:entityId,version:entityId,stopId:entityId.nullable(),title:z.string().trim().min(1).max(160),
  assignee:z.string().nullable(),mine:z.boolean(),done:z.boolean(),due:z.iso.date().nullable(),
  daysBefore:z.number().int().min(0).max(90),activity:z.string().nullable(),suggestionId:entityId.nullable(),
  backup:z.string().nullable().optional(),offered:z.boolean().optional(),canTake:z.boolean().optional(),
  backupId:entityId.optional(),leadId:entityId.optional(),
  dependency:z.object({id:entityId,title:z.string(),done:z.boolean()}).optional(),
});
export const standaloneTaskId=z.string().regex(/^task-[A-Za-z0-9]{20}$/);
const taskTarget={suggestionId:entityId.optional(),taskId:standaloneTaskId.optional()};
export const taskInput=z.discriminatedUnion('action',[
  z.object({action:z.literal('assign'),operationId,expected:entityId,...taskTarget,
    title:teamTask.shape.title,daysBefore:teamTask.shape.daysBefore,member:entityId,baseRevision:revision,
    backup:entityId.optional(),dependsOn:entityId.optional()}).strict().refine(x=>!x.backup||x.backup!==x.member),
  z.object({action:z.enum(['offer','withdraw','take']),operationId,expected:entityId,...taskTarget}).strict(),
  z.object({action:z.literal('done'),operationId,expected:entityId,...taskTarget,done:z.boolean()}).strict(),
]).refine(input=>!!input.taskId!==!!input.suggestionId);
export const taskBoard=z.object({
  items:z.array(teamTask),nextCursor:entityId.nullable(),members:z.array(z.object({id:entityId,name:z.string()})),
});

// Private preparation is deliberately independent of trip summaries, guides
// and member projections. Only explicit detail requests may return secrets.
const prepFields=z.object({
  reservation:reservation.optional(),
  title:z.string().trim().min(1).max(120),kind:z.enum(['pack','task','booking']),
  daysBefore:z.number().int().min(0).max(365),
  cancellation:z.iso.date().nullable(),zone:timezone.nullable(),
  code:z.string().trim().max(100),contact:z.string().trim().max(120),note:z.string().trim().max(500),
}).strict();
const prepRow=prepFields.extend({id:entityId,done:z.boolean(),confirmationId:entityId.nullable().optional(),recordedExpense:entityId.optional()});
export const prepBook=z.object({version:entityId,items:z.array(prepRow).max(80)});
export const prepTimeline=z.object({
  version:entityId,items:z.array(z.object({
    id:entityId,stopIds:z.array(entityId).max(32),state:reservation.shape.state,zone:timezone,
    start:reservation.shape.start,end:reservation.shape.end,
    estimate:z.object({currency:currencyCode,total:z.number()}).optional(),
  }).strict()).max(80),
});
export const prepPreview=z.object({
  version:entityId,items:z.array(prepRow.pick({id:true,title:true,kind:true,daysBefore:true,cancellation:true,zone:true,done:true})
    .extend({fixed:z.object({zone:timezone,start:reservation.shape.start,end:reservation.shape.end,
      due:z.array(z.iso.date()).max(12)}).optional()}).strip()).max(80),
});
export type PrepBook=z.infer<typeof prepBook>;
export type PrepEntry=PrepBook['items'][number];
const prepChange={operationId,version:entityId,baseRevision:revision};
export const prepInput=z.discriminatedUnion('action',[
  z.object({...prepChange,action:z.literal('save'),id:entityId.optional(),value:prepFields}).strict(),
  z.object({...prepChange,action:z.literal('pack'),titles:z.array(prepFields.shape.title).min(1).max(20)}).strict(),
  z.object({...prepChange,action:z.literal('check'),id:entityId,done:z.boolean()}).strict(),
  z.object({...prepChange,action:z.literal('confirmation'),id:entityId,mediaId:z.string().regex(/^[a-f0-9]{32}$/).nullable()}).strict(),
  z.object({...prepChange,action:z.literal('remove'),id:entityId}).strict(),
]);
export function prepDate(start:string|null,daysBefore:number){
  if(!start)return null;
  const day=new Date(start+'T00:00:00Z');
  day.setUTCDate(day.getUTCDate()-daysBefore);
  return day.toISOString().slice(0,10);
}

export * from './postcards.ts';
