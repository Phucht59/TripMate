import { currencyCode, fitsCurrency } from './currency.ts';
import { z } from 'zod';
import { searchText } from './search.ts';
import { copyPreferences, maxTripDays, entityId, editorialOrigin, operationId, timezone } from './schemas.ts';

export const travelTastes = [
  'Ẩm thực', 'Cà phê', 'Đi tự túc', 'Thiên nhiên', 'Văn hóa', 'Nghỉ dưỡng', 'Nhiếp ảnh', 'Đi bộ',
] as const;
const taste = z.enum(travelTastes);
export const handle = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9_-]{1,28})[a-z0-9]$/);
export const mentions = () => /(?<![\p{L}\p{M}\d_@])(@[a-z0-9][a-z0-9_-]{1,28}[a-z0-9])(?![\p{L}\p{M}\d_-])/giu;
export const profile = z.object({
  handle,
  displayName: z.string().trim().min(1).max(80),
  tastes: z.array(taste).max(5),
  bio: z.string().trim().max(160).optional(),
  coverId: entityId.nullable().optional(),
});
export const profileView = profile.extend({ following: z.boolean(), groupId: entityId.optional() });
// Keep the small, re-encoded profile portrait out of feed and account reads.
// Grid entries are public post IDs, never file paths or private media IDs.
const portrait = z.string().min(24).max(20480).regex(/^[A-Za-z0-9+/]+={0,2}$/).nullable();
const photoGrid = z.array(entityId).max(9).refine(ids => new Set(ids).size === ids.length);
export const profileDisplay = z.object({
  version: z.number().int().nonnegative(), avatar: portrait, grid: photoGrid,
  defaultView:z.enum(['all','photos','text','visits']).optional(),
  passportTheme:z.enum(['classic','ocean','pine','sunset']).optional(),
  covers: z.array(z.object({postId:entityId,index:z.number().int().min(0).max(19)}).strict()).max(9).optional(),
});
export const profileDisplayWrite = profileDisplay.partial({avatar:true,grid:true}).strict()
  .refine(data=>(data.avatar!==undefined || data.grid!==undefined || data.defaultView!==undefined || data.passportTheme!==undefined) &&
    (!data.covers || (data.covers.every(item=>data.grid?.includes(item.postId)) &&
      new Set(data.covers.map(item=>item.postId)).size===data.covers.length)));
export const portraitBatch = z.object({items:z.array(z.object({handle,avatar:portrait}))});
export const profileContact = profile.pick({handle:true,displayName:true});
export const onboarding = profile.strict().refine(({ tastes }) => (
  new Set(tastes).size === tastes.length
), { path: ['tastes'], message: 'Choose up to 5 distinct interests.' });
export const profileSetup = z.union([onboarding, z.object({ automatic: z.literal(true) }).strict()]);
export const account = z.object({ profileMap:z.literal(true).optional(), profile: profile.nullable(), canChooseHandle: z.boolean().optional(), email: z.string().nullable() });

export const visitLengths = ['under30m', '30mTo1h', '1to2h', '2to4h', 'over4h'] as const;
export const placeReviewInput = z.object({
  visitLength: z.enum(visitLengths).nullable().optional(),
  stars: z.number().int().min(1).max(5), text: z.string().trim().min(1).max(1500) }).strict();
export const feedDismissal = z.discriminatedUnion('hidden',[
  z.object({hidden:z.literal(true),operationId}).strict(),
  z.object({hidden:z.literal(false),operationId,previous:operationId}).strict(),
]);
export const hiddenPost = z.object({
  id:entityId,version:operationId,since:z.number().int().positive(),handle:handle.optional(),
});
export const reportInput = z.object({
  operationId, type: z.enum(['post', 'profile', 'guide', 'review']), targetId: entityId, placeId:entityId.optional(),
  reason: z.string().trim().min(10).max(1000),
}).strict().refine(input=>(input.type==='review')===!!input.placeId);
// Sensitive targets are addressed from their viewer, never by an author's UID.
const reportDetails={operationId,targetId:entityId,reason:z.string().trim().min(10).max(1000)};
export const sensitiveReport = z.discriminatedUnion('type',[
  z.object({...reportDetails,type:z.literal('story')}).strict(),
  z.object({...reportDetails,type:z.literal('message'),threadId:entityId}).strict(),
  z.object({...reportDetails,type:z.literal('postcard'),handle:handle.optional()}).strict(),
]);
export const contentReport=z.union([reportInput,sensitiveReport]);
export const deletionState = z.object({ status: z.enum(['none', 'requested', 'processing', 'completed','cancelled']), requestCode:entityId.optional() });
export const discoveryTopics=['Ẩm thực','Cà phê','Văn hóa','Thiên nhiên','Đi bộ','Biển đảo','Lưu trú','Đi tự túc','Nhiếp ảnh','Đi nhóm'] as const;
const topicList=z.array(z.enum(discoveryTopics)).max(discoveryTopics.length);
export const discoveryPreferences=z.object({
  version:z.number().int().nonnegative(),personalized:z.boolean(),adaptive:z.boolean().optional(),
  dismissed:z.array(z.string().regex(/^(place|guide):[A-Za-z0-9_-]{1,128}$/)).max(80)
    .refine(keys=>new Set(keys).size===keys.length).optional(),
  prefer:topicList,less:topicList,hidden:topicList,authors:z.array(handle).max(80),
}).strict().refine(input=>{
  const topics=[...input.prefer,...input.less,...input.hidden];
  return new Set(topics).size===topics.length && new Set(input.authors).size===input.authors.length;
});
export const discoveryDisplay=z.string().max(1400).regex(/^(?:[a-f0-9]{36}|[A-Za-z0-9_-]{80,1400})$/);
export const discoveryFeedback=z.object({events:z.array(z.object({
  display:discoveryDisplay,action:z.enum(['seen','open','bookmark','map']),
}).strict()).min(1).max(16)}).strict();
export const discoveryUpdate=discoveryPreferences.safeExtend({operationId});
const topicTune=z.object({topic:z.enum(discoveryTopics),choice:z.enum(['more','less','auto'])}).strict();
export const communityPreferences=z.object({
  version:z.number().int().nonnegative(),enabled:z.boolean(),more:topicList,less:topicList,tuned:z.array(topicTune).max(discoveryTopics.length).optional(),
}).strict();
export const communityUpdate=communityPreferences.pick({version:true,enabled:true}).extend({operationId,tune:topicTune.optional()}).strict();
export const communityFeedback=z.object({
  operationId,version:z.number().int().positive(),
  events:z.array(z.object({postId:entityId,action:z.enum(['read','skip','place'])}).strict()).min(1).max(8),
}).strict();
export const exportGroups = [
  'profile', 'posts', 'comments', 'reviews', 'saved', 'ideas', 'collections', 'guides', 'trips', 'privateTrips',
  'expenses', 'memories', 'following', 'blocks', 'messages', 'hiddenPosts', 'discovery', 'watchedQuestions',
  'stories', 'checkIns', 'postcards', 'community',
] as const;
export const author = profile.pick({ handle: true, displayName: true });
export const ownReview = placeReviewInput.extend({ updatedAt: z.number().int() });
export const visitorEvidence=z.object({
  link:z.url().optional(),editorial:z.literal(true).optional(),checkedAt:z.iso.date().nullable(),
  disputed:z.literal(true).optional(),
});
// Only the approved visitor URL and the editorial check date are public.
// A second source does not expose the reviewer's reference or case record.
const hoursSource=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('catalog'),link:z.url({protocol:/^https$/}),checkedAt:z.iso.date()}),
  z.strictObject({kind:z.literal('editorial'),checkedAt:z.iso.date()}),
]);
export const placeEvidence=z.object({
  hours:visitorEvidence.extend({sources:z.array(hoursSource).length(2).optional()}),
  admission:visitorEvidence,coordinates:visitorEvidence,entrance:visitorEvidence.optional(),
});
export const reviewChange = placeReviewInput.extend({ baseUpdatedAt: z.number().int().nonnegative().nullable().optional() });
export const placeReview = placeReviewInput.extend({ mine:z.literal(true).optional(), author, id: entityId, updatedAt: z.number().int() });
export const audience = z.enum(['public', 'members']);
export const postVisibility = z.enum(['public', 'followers', 'private']);
export const travelMonth = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/);
export const guideCostRange = z.object({ currency: z.literal('VND'), min: z.number().int().nonnegative(), max: z.number().int().positive() });
export const heartState = z.object({ hearted: z.boolean(), heartCount: z.number().int().nonnegative() });
const photoDescriptions = z.array(z.string().trim().max(500)).max(5).optional();
const postPurpose = z.enum(['question','review']);
// Older photo posts store a final, separate license paragraph in the caption.
export function postCaption(item: {mediaIds:string[];body:string}) {
  // Preserve the entire attribution on edit. Only the optional final
  // technical description belongs outside the readable credit.
  const credit = item.mediaIds.length && /\r?\n\r?\n📷 ([^\r\n]+ · CC(?:0(?: 1\.0)?| BY(?:-SA)? \d\.\d)(?:(?: · |\r?\n)(?:Ảnh đại diện cắt vuông|avatar) 128[×x]128\.?)?)$/iu.exec(item.body);
  return credit ? { text: item.body.slice(0, credit.index), credit: credit[1] } : { text: item.body };
}
export const sequenceDraft=z.object({
  kind:z.enum(['list','diary','itinerary']),
  stops:z.array(z.object({placeId:entityId,note:z.string().max(240),day:z.number().int().min(1).max(maxTripDays).optional()}).strict()).max(8),
}).strict();
export const postSequence=sequenceDraft.refine(({kind,stops})=>stops.length>=2 &&
  new Set(stops.map(stop=>stop.placeId)).size===stops.length &&
  stops.every(({day},index)=>kind==='itinerary'?!!day && day>=(stops[index-1]?.day??1):day===undefined));
export const experienceDraft=z.object({
  kind:z.enum(['tip','caution','review']),month:z.string().max(7),recheckOn:z.string().max(10).optional(),
}).strict();
export const postExperience=experienceDraft.extend({month:travelMonth,recheckOn:z.iso.date().optional()})
  .refine(value=>!value.recheckOn || value.recheckOn.slice(0,7)>=value.month)
  // Allow all active local months, including UTC+14, without storing a precise visit date.
  .refine(value=>value.month<=new Date(Date.now()+14*3600000).toISOString().slice(0,7));
// Voluntary author estimate only. Never include ledger/participant references.
const estimateAmount=z.number().nonnegative().max(1_000_000_000);
export const postEstimate=z.object({
  min:estimateAmount,max:estimateAmount.positive(),currency:currencyCode,scope:z.enum(['trip','person']),
  people:z.number().int().min(1).max(10000),days:z.number().int().min(1).max(maxTripDays),
}).strict().refine(value=>value.min<=value.max && currencyCode.safeParse(value.currency).success &&
  fitsCurrency(value.min,value.currency) && fitsCurrency(value.max,value.currency));
export const postEdit = z.object({
  distribute:z.boolean().optional(),lockCover:z.boolean().optional(),
  sequence:postSequence.nullable().optional(),
  experience:postExperience.nullable().optional(),
  estimate:postEstimate.nullable().optional(),
  operationId,baseRevision:z.number().int().nonnegative(),body:z.string().trim().max(4000),
  visibility:postVisibility,confirmWiderAudience:z.literal(true).optional(),
}).strict();
export function widensAudience(previous:z.infer<typeof postVisibility>,next:z.infer<typeof postVisibility>){
  return previous!==next && (previous==='private'||next==='public');
}
export const postBody = z.object({
  distribute:z.boolean().optional(),lockCover:z.boolean().optional(),
  // Author's own statement on this post. Never a lookup into a private check-in.
  sequence:postSequence.optional(),
  experience:postExperience.optional(),
  estimate:postEstimate.optional(),
  sharedVisit:entityId.optional(),
  purpose: postPurpose.optional(),
  albumTripId: entityId.optional(),
  groupId: entityId.optional(),
  operationId,
  kind: z.enum(['status', 'photo', 'trip']),
  body: z.string().trim().max(4000),
  location: z.string().trim().min(1).max(120).optional(),
  visibility: postVisibility,
  placeIds: z.array(entityId).max(8),
  mediaIds: z.array(entityId).max(5), photoDescriptions,
  guideId: entityId.nullable(),
  guideVersion:z.number().int().positive().optional(),
}).strict().refine(post => (
  (post.guideVersion===undefined || post.kind==='trip') &&
  (!post.sequence || (post.kind!=='trip' && !post.purpose && post.sequence.stops.length===post.placeIds.length &&
    post.sequence.stops.every((stop,i)=>stop.placeId===post.placeIds[i]))) &&
  (!post.experience || (post.kind!=='trip' && post.body.length>0 &&
    (post.experience.kind==='review'?post.purpose==='review':!post.purpose))) &&
  (!post.estimate || post.kind!=='trip') &&
  (!post.sharedVisit || (post.placeIds.length===1 && post.placeIds[0]===post.sharedVisit && !post.groupId && post.kind!=='trip' && post.purpose!=='question')) &&
  (!post.purpose || (post.kind!=='trip' && post.body.length > 0)) &&
  (post.purpose!=='review' || post.placeIds.length===1) &&
  (!post.albumTripId || post.kind==='photo') &&
  (!post.groupId || post.visibility === 'private') &&
  (post.kind !== 'status' || post.body.length > 0) &&
  new Set(post.placeIds).size === post.placeIds.length &&
  (!post.photoDescriptions || (post.kind === 'photo' && post.photoDescriptions.length === post.mediaIds.length)) &&
  new Set(post.mediaIds).size === post.mediaIds.length &&
  (post.kind === 'photo' ? post.mediaIds.length > 0 : post.mediaIds.length === 0) &&
  (post.kind === 'trip' ? post.guideId !== null : post.guideId === null)
));
export const guideCard = z.object({
  timezone: timezone.optional(),
  id: entityId, title: z.string(), destination: z.string(), version: z.number().int().positive(),
  days: z.number().int().nonnegative(), placeCount: z.number().int().nonnegative(),
  cover: z.string().nullable(),
  travelMonth: travelMonth.optional(), costRange: guideCostRange.optional(),
});
export const placeHint = z.object({
  id: entityId, name: z.string(), destination: z.string(), region: z.string(), aliases: z.array(z.string()).optional(),
});
export const post = heartState.extend({
  distribute:z.boolean().optional(),lockCover:z.boolean().optional(),
  sequence:postSequence.optional(),
  experience:postExperience.optional(),
  estimate:postEstimate.optional(),
  sharedVisit:entityId.optional(),
  editorial:z.literal(true).optional(),
  editionAt:z.number().int().optional(),
  feedHint:z.enum(['saved','variety','experience','recent','following','interest']).optional(),
  viewerSaved:z.boolean().optional(),
  recommendations:z.literal(true).optional(),
  revision:z.number().int().positive().optional(),editedAt:z.number().int().optional(),
  purpose: postPurpose.optional(),
  placeHints: z.array(placeHint).optional(),
  id: entityId, groupId: entityId.optional(), author, canDelete: z.boolean(), kind: z.enum(['status', 'photo', 'trip']),
  location: z.string().optional(), body: z.string(), createdAt: z.number().int(), visibility: postVisibility,
  placeIds: z.array(entityId), mediaIds: z.array(entityId), photoDescriptions,
  photoSize: z.object({ width: z.number().int().min(1).max(1600), height: z.number().int().min(1).max(1600) }).optional(),
  trip: guideCard.nullable(),
});
// A typed meeting point belongs only to its conversation, never to the public catalog.
export const meetingPoint = z.string().trim().min(1).max(120).regex(/^[^\r\n]+$/);
const commentPlaces = z.array(meetingPoint).max(4).optional();
export const commentBody = z.object({
  parentId: entityId.optional(),
  operationId, body: z.string().trim().max(1500), placeIds: z.array(entityId).max(4),
  placeNames: commentPlaces,
}).strict().refine(({body, placeIds, placeNames = []}) => Boolean(body || placeIds.length || placeNames.length) &&
  placeIds.length + placeNames.length <= 4 && new Set(placeIds).size === placeIds.length &&
  new Set(placeNames.map(name => name.normalize('NFC').toLowerCase())).size === placeNames.length);
export const recommendation=z.object({
  id:entityId,proposer:entityId,places:z.array(entityId),
  feedback:z.array(z.object({placeId:entityId,useful:z.number().int().nonnegative(),mine:z.boolean()})),
});
const suggestionRef=z.object({commentId:entityId,placeId:entityId}).strict();
export const recommendationWrite=z.discriminatedUnion('action',[
  suggestionRef.extend({action:z.literal('vote'),operationId,enabled:z.boolean()}).strict(),
  z.object({action:z.literal('save'),operationId,items:z.array(suggestionRef).min(1).max(12)
    .refine(items=>new Set(items.map(row=>row.placeId)).size===items.length)}).strict(),
  z.object({action:z.literal('withdraw'),operationId,commentId:entityId}).strict(),
]);
export const comment = z.object({
  replyTo: entityId.optional(),
  canRemove:z.literal(true).optional(),
  id: entityId, author, body: z.string(), createdAt: z.number().int(), placeIds: z.array(entityId), placeNames: commentPlaces,
});
export const watchChange=z.discriminatedUnion('enabled',[
  z.object({enabled:z.literal(true),operationId}).strict(),
  z.object({enabled:z.literal(false),operationId,previous:entityId}).strict(),
]);
export const watchState=z.object({enabled:z.boolean(),version:entityId.nullable()});
export const watchedQuestion=z.object({
  id:entityId,version:entityId, question:post.pick({author:true,body:true,createdAt:true}).optional(),reply:comment.optional(),
});
export const collectionId = entityId;
export const savedPlace = z.object({ kind: z.literal('place'), id: entityId, collectionId });
export const bookmarkRepresentation = 'application/vnd.tripmate.bookmark+json';
export const ideaWrite=z.object({
  operationId, sources:z.array(editorialOrigin).min(1).max(8), personalNote:z.string().trim().max(500),
}).strict();
export const ideaEdit=ideaWrite.pick({operationId:true,personalNote:true}).extend({version:operationId}).strict();
export const personalIdea=z.object({
  id:entityId,version:operationId,personalNote:z.string(),
  source:editorialOrigin.optional(),title:z.string().optional(),destination:z.string().optional(),
});
export const savedKind = z.enum(['place', 'guide', 'post']);
const savedEntry = z.object({ kind: savedKind, id: entityId, collectionId });
export const savedItem = z.discriminatedUnion('available', [
  savedEntry.extend({ available: z.literal(false) }),
  savedEntry.extend({
    available: z.literal(true), title: z.string(),
    guidePreview: z.object({ handle, version: z.number().int().positive(), cover: z.string().nullable() }).optional(),
    postPreview: z.object({
      author, placeId: entityId.optional(), cover: z.string().nullable(),
      photo: z.object({ id: entityId, count: z.number().int().positive(), description: z.string().optional(),
        location: z.string().optional(), publicPost: z.boolean() }).optional(),
    }).optional(),
  }),
]);
export const savedCollection = z.object({ id: collectionId, title: z.string().trim().min(1).max(80) });
export const savedCollectionInput = z.object({ operationId, title: savedCollection.shape.title }).strict();
export const created = z.object({ id: entityId });
export const toggle = z.object({ enabled: z.boolean() }).strict();
export const pageOf = <S extends z.ZodType>(schema: S) => z.object({
  items: z.array(schema), nextCursor: entityId.nullable(),
});

export const restorablePageOf = <S extends z.ZodType>(schema: S) => pageOf(schema).extend({
  restoredPages: z.number().int().min(0).max(4).optional(),
});

export const guideDay = z.object({
  label: z.string().trim().min(1).max(80),
  placeIds: z.array(entityId).min(1).max(12),
}).strict();
// A trip owner can publish only the reviewed fields below. No dates, member IDs or notes.
export const publishedDay = guideDay.extend({
  placeIds: z.array(entityId).max(250),
  parallelTimes: z.array(z.iso.time({precision:-1})).max(6).optional(),
  stops: z.array(z.object({ title: z.string().min(1).max(120), placeId: entityId.nullable(), time: z.iso.time({ precision: -1 }).nullable() }).strict()).max(250).optional(),
});
export const guideDescription = z.object({
  distribute:z.boolean().optional(),
  title: z.string().trim().min(1).max(120),
  destination: z.string().trim().min(1).max(100),
  summary: z.string().trim().max(1200),
  tips: z.string().trim().max(1200),
  itinerary: z.array(guideDay).min(1).max(14),
  visibility: audience,
  travelMonth: travelMonth.optional(),
});
// Only new guide submissions use this constraint. Existing guides are readable,
// including old editions and itineraries imported from a shared trip.
export function guideTiming(stops:readonly {time:string|null}[],confirmed:readonly string[]=[]){
  let previous='',reversed=false;
  const conflicts=new Set<string>();
  for(const {time} of stops){
    if(!time)continue;
    if(time<previous)reversed=true;
    if(time===previous)conflicts.add(time);
    previous=time;
  }
  const duplicates=[...conflicts];
  const valid=!reversed && duplicates.length===confirmed.length && duplicates.every(time=>confirmed.includes(time));
  return {valid,reversed,duplicates};
}
const submittedDay = guideDay.extend({
  placeIds: z.array(entityId).max(12),
  parallelTimes:publishedDay.shape.parallelTimes,
  stops: publishedDay.shape.stops.unwrap().min(1).max(12)
    .refine(stops => stops.every(stop => !!stop.title.trim())).optional(),
}).refine(day => day.stops ? JSON.stringify(day.stops.flatMap(stop => stop.placeId ? [stop.placeId] : [])) === JSON.stringify(day.placeIds) : day.placeIds.length > 0);
// Older interrupted publications can have unsorted stops. Their exact
// payload may check a receipt, never authorize a new publication.
export const guideReceiptInput = guideDescription.extend({ itinerary:z.array(submittedDay).min(1).max(14), operationId, guideId: entityId.optional(),expectedVersion:z.number().int().positive().optional() }).strict().refine(row=>!row.expectedVersion || !!row.guideId);
export const guideInput = guideReceiptInput.refine(input=>input.itinerary.every(day=>guideTiming(day.stops??[],day.parallelTimes).valid),{message:'Check the order and confirm simultaneous stops.'});
export const publishedGuide = guideDescription.extend({ itinerary: z.array(publishedDay).min(1).max(maxTripDays) });
export const guideDetail = publishedGuide.extend({
  timezone: timezone.optional(),
  coverAlt:z.string().max(180).optional(),illustration:z.boolean().optional(),
  publishedAt: z.number().int().positive().optional(),
  id: entityId, version: z.number().int().positive(), author, cover: z.string().nullable(),
  criteria: z.array(z.object({ name: z.string(), met: z.boolean() })).length(4),
  tier: z.enum(['personal', 'explore']),
  costRange: guideCostRange.optional(),
});
// Covers are derived only from the stops selected for publication. A pin
// illustration is a fallback, even when its stop comes first in the day.
export function guideCover(placeIds: readonly string[], catalog: ReadonlyMap<string, {photo?: string}>) {
  let fallback: string | null = null;
  for (const id of placeIds) {
    const photo=catalog.get(id)?.photo;
    if (!photo) continue;
    if (photo.startsWith('/assets/catalog/')) return photo;
    fallback ??= photo;
  }
  return fallback;
}

// The server makes the final decision. The editor uses the same rules on
// its unsubmitted payload, without storing the checklist in the draft.
export function assessGuide(value: Pick<z.infer<typeof publishedGuide>, 'destination'|'summary'|'tips'|'itinerary'>,
  catalog: ReadonlyMap<string, {name:string; aliases?:string[]}>) {
  const names = new Set<string>();
  const aliases = new Set<string>();
  const key = (name:string) => searchText(name).replaceAll(' ','');
  for (const day of value.itinerary) {
    for (const id of day.placeIds) {
      const place = catalog.get(id);
      if (!place) continue;
      names.add(key(place.name));
      for (const alias of place.aliases ?? []) aliases.add(key(alias));
    }
  }
  for (const day of value.itinerary) {
    for (const stop of day.stops ?? []) {
      if (stop.placeId) continue;
      const name = key(stop.title);
      if (/[\p{L}\p{N}]/u.test(name) && !aliases.has(name)) names.add(name);
    }
  }
  const criteria = [
    { name: 'Có điểm đến và tóm tắt', met: !!value.destination.trim() && !!value.summary.trim() },
    { name: 'Lịch trình phân theo ngày', met: value.itinerary.length > 0 && value.itinerary.every(day =>
      day.stops ? day.stops.length > 0 && day.stops.every(stop => !!stop.title.trim()) : day.placeIds.length > 0) },
    { name: 'Ít nhất 3 điểm dừng khác nhau', met: names.size >= 3 },
    { name: 'Có kinh nghiệm chia sẻ', met: !!value.tips.trim() },
  ];
  return { criteria, distinct: names.size };
}

export const shelfRepresentation = 'application/vnd.tripmate.guide-shelf+json';
export const feedPlacesRepresentation = 'application/vnd.tripmate.feed-places+json';
export const guideShelf = z.object({
  items: z.array(guideDetail.pick({ id: true, title: true, cover: true }).extend({
    days: z.number().int().positive(), handle,
  })).max(4),
});
export const copyPreview = guideDetail.extend({
  facts:z.array(z.object({id:entityId,name:z.string(),located:z.boolean(),hours:z.string().nullable(),
    admission:z.string().nullable(),checkedAt:z.string().nullable(),visitorSource:z.url().optional()})).max(250).optional(),
});
export const remixInput = z.object({
  positions:z.array(z.number().int().min(0).max(249)).min(1).max(250)
    .refine(values=>values.every((n,i)=>!i || values[i-1]<n)).optional(),
  preferences:copyPreferences.optional(),
}).strict();

// Only an edition and ordinal positions cross the write boundary. Resolve
// titles, times and public place references from that edition on both sides.
export function guideStops(days:z.infer<typeof publishedDay>[],name:(id:string)=>string){
  return days.flatMap(({stops,placeIds},day)=> (stops ??
    placeIds.map(placeId=>({placeId,title:name(placeId),time:null})))
    .map(({title,time,placeId})=>({day,title,time,placeId})))
    .map((stop,position)=>({...stop,position}));
}
export function selectGuideStops(all:ReturnType<typeof guideStops>,days:number,positions?:number[]){
  const selected=positions ? all.filter(stop=>positions.includes(stop.position)) : all;
  if(positions && (!selected.length || selected.length!==positions.length))return null;
  const first=positions ? selected[0].day : 0;
  return {days:positions ? selected[selected.length-1].day-first+1 : days,
    stops:selected.map(({day,position,...stop})=>({...stop,position,dayIndex:day-first+1}))};
}
const copyIdentity = z.object({
  timezone: timezone.optional(),
  operationId, guideId: entityId, version: z.number().int().positive(), startDate: z.iso.date().nullable(),
}).strict();
export const guideCopy = copyIdentity.extend({remix:remixInput.optional()});
export const guideCopyStatus = copyIdentity.extend({remix:z.literal(true).optional()});
export const mediaIntent = z.object({
  scope: z.enum(['post', 'trip', 'booking']),
  bookingIntent:operationId.optional(),
  targetId: entityId,
  index: z.number().int().min(0).max(19),
  mime: z.literal('image/webp'),
  bytes: z.number().int().min(12).max(1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
}).strict().refine(v=>v.scope==='booking'?!!v.bookingIntent && v.index===0:!v.bookingIntent);
export const mediaTicket = z.object({ id: entityId, uploadUrl: z.url().nullable(), expiresInSeconds: z.number().int() });

export const postRepresentation = 'application/vnd.tripmate.post+json';

export const tilePhotoRepresentation = 'image/webp;variant=tile';
export const feedPhotoRepresentation = 'image/webp;variant=feed';
export const leadFeedRepresentation = 'application/vnd.tripmate.feed-photo';
export const firstAlbumAccept = leadFeedRepresentation + ';album=first';
export const photoCheckRepresentation = 'application/vnd.tripmate.photo-check+json';
export const photoCheck = z.object({
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

export const openingRepresentation = 'application/vnd.tripmate.photo-opening+json';
export const photoOpening = z.object({ post, mediaId: entityId, photo: photoCheck });
