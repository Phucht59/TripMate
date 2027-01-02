import {takeExploreReload} from './exploreRecovery';
import {resetPlans} from './postPlanDraft';
import {experienceDraft,sequenceDraft} from '@tripmate/api-contract/social';
import {restoreCost,type CostDraft} from '@/lib/postEstimate';
import { restoreReviews, saveReviews, type ReviewDraft } from './reviewRecovery';
import { restoreComments, saveComments, type CommentDrafts } from './commentRecovery';
import { restoreChat, saveChat, type Deliveries } from './chatRecovery';
import { restoreForwards, storeForwards, type Forwards } from './forwardRecovery';
import { restoreCreation, saveCreation, type Creation } from './createRecovery';
import { restoreStops, storeStops, type PendingStops } from './stopRecovery';
import { restoreGuide, saveGuide, restorePublications, savePublications, type PublicationDraft } from './guideRecovery';
import { restoreExpenses, shareExpenses, storeExpenses, type PendingExpenses } from './expenseRecovery';
import type { GuideDraft } from '@/lib/guideDraft';
import { clearDrafts, readDrafts } from './postDrafts';
import { rememberPhoto } from '@/lib/photoCodec';
import { create } from 'zustand';
import type { z } from 'zod';
import type { postVisibility } from '@tripmate/api-contract/social';
import type { messageInput } from '@tripmate/api-contract/connection';

export type PostKind = 'status' | 'photo' | 'trip';
export type Theme = 'dark' | 'light' | 'system';

export type PostDraft = ReturnType<typeof blankPost>;
export const blankPost = () => ({ ...({} as {distribute?:boolean;lockCover?:boolean;sharedVisit?:string;reconfirmExtras?:boolean;costDraft?:CostDraft;sequence?:z.infer<typeof sequenceDraft>;experience?:z.infer<typeof experienceDraft>}), purpose: undefined as 'question'|'review'|undefined, baseKey:'', photoKey:'', albumTripId: undefined as string | undefined, groupId: '', kind: 'status' as PostKind, body: '', location: '', placeIds: [] as string[], tripId: '', files: [] as File[], photoDescriptions: [] as string[],
    visibility: 'followers' as z.infer<typeof postVisibility>, operationId: '' });
export type PhotoJob = {
  queuedAt?: number;
  post: PostDraft;
  state: 'queued' | 'checking' | 'uploading' | 'publishing' | 'failed' | 'paused' | 'sent';
  done: number;
  stages?: ('prepare'|'send'|'done'|'wait')[];
  saved?: boolean;
  slotsUnsaved?: boolean;
  draftScope?: string;
  reserved?: string[];
  partial?: ReadonlyMap<number,string>;
  mediaIds?: string[];
  id?: string;
  reason?: string;
};
export type ChatDraft = z.infer<typeof messageInput>;

export type PlannerFields = {
    occurrence?:number;
    priority?:boolean;
    visit?:import('@tripmate/api-contract').VisitPlan;
    title: string; time: string; date: string; dayIndex: string; placeId: string; location?: string; coordinates?: [number,number];
    privateNote: string; sharedNote: string;
};
export type PlannerDraft = PlannerFields & {
    tripId: string; activityId: string; operationId: string; baseRevision: number; suggestedPlaceId?:string;
    editLocation?:boolean;
    customTitle?:boolean;
    replacedTitle?:string;
    suggestedTitle?:string;
    priorHours?:import('@tripmate/api-contract').VisitPlan['windows'];
    replacement?:{name:string;placeId:string;location:string;coordinates?:[number,number]};
    base?: PlannerFields;
    personal?: boolean;
};
type PlannerView = { day?: string; ideasOpen?: boolean; inspector?: PlannerDraft };

export type TripDraft = {
  privateReasons?: Record<string,string>;
  savedClocks?:Record<number,import('../features/savedClock').DayClock>;
  transfers?:Record<string,import('@tripmate/api-contract/journey').Transfer>;
  agenda?:import('../features/ManualAgenda').Agenda;
  selection: string[]; choice: string; includeFirst: boolean; asIdea?:boolean; undated: boolean; inviteAfter?: boolean; roundAfter?:boolean;
  title?: string; destination?: string; start: string; end: string; timezone: string;
  planning: boolean; duration?: number; moves: Record<string, number>;
  mergeDays: Record<string, number>;
};

const drafts = () => ({
  outbox: [] as PhotoJob[],
  composer: blankPost(),
  creatingTrip: null as Creation | null,
  pendingStops: {} as PendingStops,
  pendingExpenses: {} as PendingExpenses,
  // One in-memory edit, scoped to the current actor. Never persist another copy of a post.
  captionDraft:null as {id:string;body:string;revision:number}|null,
  scopedPosts: {} as Record<string,PostDraft>,
  restoringPosts: false,
  reminderDrafts: new Map<string, { text: string; operationId?: string }>(),
  ideaDrafts: new Map<string, {location: string; slots: Record<string, {day: string; time: string; start: string | null}>}>(),
  readSchedules: new Map<string,number>(),
  lastChat: '',
  inboxList: { box: 'main' as 'main' | 'waiting', query: '', depth: 0, top: 0 },
  inboxSelection: { key: '', thread: '' },
  chatViews: [] as { thread: string; atEnd: boolean; id: string; top: number; latest: string; depth: number }[],
  todayTrip: '',
  profileTab: '',
  profileViews: [] as { focus?: never; key: string; id: string; nextId?: string; previousId?: string; offset: number; depth: number; atEnd: boolean }[],
  tripList: { depth: 0, top: 0 },
  savedRoot: { query: '', kind: '' as '' | 'place' | 'guide' | 'post', depth: 0, scrollTop: 0 },
  feedViews: [] as { key: string; atEnd: boolean; id: string; nextId?: string; previousId?: string; offset: number; depth: number; focus?: { group:string; ordinal:number; top:number; index:number } }[],
  communitySample: '',
  sampleInterest: {city:'',places:[] as string[]},
  feedSort: 'suggested' as 'suggested'|'recent'|'unread',
  feedRead: [] as string[],
  feedOrder: [] as string[],
  dayIdeas: {} as Record<string,string>,
  storyLayout: null as 'row' | 'create' | 'hidden' | null,
  publications: new Map<string,PublicationDraft>(), publicationsSaved: true,
  guideDraft: null as GuideDraft | null,
  guideUncertain: false, guideSaved: false,
  checkingPosts: [] as string[],
  pausedPosts: [] as string[],
  withdrawnPosts: [] as string[],
  placeView: {key:''},
  discoveryRounds:new Map<string,{index:number;shown:string[]}>(),
  readingReturns:new Map<string,{href:string;ordinal:number;top:number;panel?:boolean;shelfLeft?:number}>(),
  placeHistory: new Map<string,{key:string;scrollTop:number;guideDepth:number;postDepth:number;reviewDepth:number;
    reviewTopic?:string;questionTopic?:string;expandedReviews?:boolean;expandedQuestions?:boolean;questionDepth?:number;
    allStories:boolean;allGuides:boolean;allTips?:boolean;detailMap:boolean;panel?:PlacePanel}>(),
  reviewDrafts: new Map<string, ReviewDraft>(),
  savedView: { key: '', query: '', kind: '', depth: 0, scrollTop: 0 } as { key:string; selecting?: boolean; stopQuery?:string; query:string; kind:''|'place'|'guide'|'post'; depth:number; scrollTop:number },
  savedSelection: [] as string[],
  // History only carries a random key. Sign-out or reload discards the suggestion.
  savedPlans: new Map<string,string[]>(),
  skippedPlans: [] as string[],
  postPhotos: {} as Record<string, string>,
  // One return from a feed photo to a place. The session reset clears it.
  placePhotoReturn: null as {entry:string;post:string;media:string} | null,
  resumingSlide: null as { postId: string; mediaId: string } | null,
  comments: {} as CommentDrafts,
  messages: {} as Record<string, ChatDraft>,
  forwards: new Map() as Forwards,
  deliveries: new Map() as Deliveries,
  exploreDepth: { key: '', places: 0, guides: 0, posts: 0 },
  explorePin: null as {entry:string;id:string;open:boolean;listTop:number;zoom:number;offset?:{viewKey:string;x:number;y:number};compactMap?:boolean;area?:{west:number;east:number;south:number;north:number}} | null,
  exploreReading:null as {entry:string;query:string}|null,
  resultAnchor: null as {id:string;top:number}|null,
  comparison:{query:'',ids:[] as string[]},
  explore: { query: '', destination: '', filter: '', interest:'', guideBudget:0, filtersLeft: 0, placesLeft: 0, scrollTop: 0 },
  weekends: new Map<string, import('@/features/weekendPlan').WeekendDraft>(),
  weekendQuery: null as {key:string;query:import('@/features/weekendPlan').WeekendInput}|null,
  tripDrafts: new Map<string, TripDraft>(),
  recapNotes: new Map<string, {
    version:string;moment:string;title:string;places:string[];favorite:string;
    photos:{id:string;version:string}[];showVisits:boolean;showDistance:boolean;includeCost:boolean;
  }>(),
  // History holds only a random reference to a manual first stop.
  manualStarts: new Map<string, { secondEditorial?:{source:{place:string;note:string;choice:string};title:string};idea?:true;editorial?:{place:string;note:string;choice:string};name: string; destination: string; manualPoint?:[number,number] }>(),
  // A conflict has no receipt ID. Keep only the last lookup in this actor's tab.
  proposalLookup: null as { key: string; tripId: string; placeId?: string; label?: string } | null,
  plannerViews: new Map<string, PlannerView>(),
});

type Drafts = ReturnType<typeof drafts>;
type Workspace = Drafts & {
  setPlanner: (tripId: string, patch: Partial<PlannerView> | null, expectedOperation?: string) => void;
  setPublication: (tripId:string, draft:PublicationDraft|null) => void;
  setGuide: (draft: GuideDraft | null, uncertain?: boolean) => void;
  actor: string | null;
  setActor: (actor: string | null) => void;
  update: <K extends keyof Drafts>(key: K, value: Drafts[K]) => void;
};

const todayKey = (uid:string) => 'tripmate.today.v1.'+uid;
function restoreToday(uid:string|null) {
  try { return uid && localStorage.getItem(todayKey(uid)) || ''; }
  catch { return ''; }
}
const draftKey = (uid: string) => 'tripmate.post.v1.' + uid;
// Compare the local autosave with the value this tab last read or wrote.
// The explicit photo snapshot has its own transaction in postDrafts.
let observedDraft: string | null = null;
export function composerChanged(uid:string) {
  try { return localStorage.getItem(draftKey(uid)) !== observedDraft; }
  catch { return false; }
}
function restore(uid: string | null) {
  const empty = drafts().composer;
  if (!uid) return empty;
  try {
    observedDraft = localStorage.getItem(draftKey(uid));
    const saved = JSON.parse(observedDraft ?? 'null');
    if (!saved) return empty;
    if (!(saved.until > Date.now())) { localStorage.removeItem(draftKey(uid)); observedDraft = null; return empty; }
    if (!['status','photo','trip'].includes(saved.kind) || !['public','followers','private'].includes(saved.visibility)
      || typeof saved.body !== 'string' || !Array.isArray(saved.placeIds) || typeof saved.tripId !== 'string') return empty;
    return { ...empty, distribute:typeof saved.distribute==='boolean'?saved.distribute:undefined,
      lockCover:typeof saved.lockCover==='boolean'?saved.lockCover:undefined, sequence:sequenceDraft.safeParse(saved.sequence).data, reconfirmExtras:saved.reconfirmExtras===true?true:undefined, experience:experienceDraft.safeParse(saved.experience).data, costDraft:restoreCost(saved.costDraft), sharedVisit:typeof saved.sharedVisit==='string'?saved.sharedVisit:undefined, purpose:saved.purpose==='question'||saved.purpose==='review'?saved.purpose:undefined, albumTripId:typeof saved.albumTripId==='string'?saved.albumTripId:undefined,
      baseKey:typeof saved.baseKey==='string'?saved.baseKey:typeof saved.photoKey==='string'?saved.photoKey:'',
      photoKey:typeof saved.photoKey==='string'?saved.photoKey:'', groupId: typeof saved.groupId==='string'?saved.groupId:'', kind: saved.kind, visibility: saved.visibility, body: saved.body, location: typeof saved.location === 'string' ? saved.location : '', placeIds: saved.placeIds,
      tripId: saved.tripId, operationId: saved.kind === 'photo' && !saved.photoKey ? '' : saved.operationId ?? '' } as Drafts['composer'];
  } catch { return empty; }
}

let expensePeers:ReturnType<typeof shareExpenses>;
export type PlacePanel={surface:'before'|'related';session:string};
export const useWorkspace = create<Workspace>(set => ({
  actor: null,
  ...drafts(),
  setActor: actor => set(state => {
    if(!actor||state.actor!==actor)resetPlans(actor);
    if (state.actor === actor) {
      if (!actor) { saveReviews(null,new Map()); savePublications(null,new Map()); saveComments(null, {}); saveChat(null, {}, new Map()); saveCreation(null, null); storeStops(null, {}); storeExpenses(null, {}); storeForwards(null, new Map()); saveGuide(null,null,false); return takeExploreReload(null); }
      return state;
    }
    if (state.actor) {
      void clearDrafts(state.actor).catch(()=>{});
      try { localStorage.removeItem(draftKey(state.actor)); } catch { /* storage disabled */ }
    }
    return { ...drafts(), ...takeExploreReload(actor), todayTrip: restoreToday(actor), reviewDrafts: restoreReviews(actor), ...restoreGuide(actor), publications: restorePublications(actor), ...restoreChat(actor), comments: restoreComments(actor), actor, creatingTrip: restoreCreation(actor), pendingStops: restoreStops(actor), pendingExpenses: restoreExpenses(actor), forwards: restoreForwards(actor), restoringPosts: Boolean(actor && typeof indexedDB !== 'undefined'), composer: restore(actor) };
  }),
  setPublication: (id,draft) => set(state => {
    if (!draft && !state.publications.has(id)) return state;
    const publications = new Map(state.publications);
    if (draft) publications.set(id,draft);
    else publications.delete(id);
    return { publications, publicationsSaved: savePublications(state.actor,publications) };
  }),
  setGuide: (draft, uncertain = false) => set(state => ({
    guideDraft:draft, guideUncertain:uncertain, guideSaved:saveGuide(state.actor,draft,uncertain),
  })),
  setPlanner: (tripId, patch, expectedOperation) => set(state => {
    const previous = state.plannerViews.get(tripId);
    if (expectedOperation && previous?.inspector?.operationId !== expectedOperation) return state;
    if (!patch && !previous) return state;
    const plannerViews = new Map(state.plannerViews);
    plannerViews.delete(tripId);
    if (patch) plannerViews.set(tripId, { ...previous, ...patch });
    // Evict navigation history only. Unsaved work lives until dismissal or sign-out.
    if (plannerViews.size > 24) {
      for (const [id, view] of plannerViews) {
        if (!view.inspector && id !== tripId) plannerViews.delete(id);
        if (plannerViews.size <= 24) break;
      }
    }
    return { plannerViews };
  }),
  update: (key, value) => set(state => {
    if (key === 'todayTrip' && state.actor && typeof value === 'string') {
      try {
        if (value) localStorage.setItem(todayKey(state.actor),value);
        else localStorage.removeItem(todayKey(state.actor));
      } catch { /* The session selection still works with storage disabled. */ }
    }
    return { [key]: value };
  }),
}));

let session = 0;
useWorkspace.subscribe((state, previous) => {
  if (previous.actor !== state.actor) {
    expensePeers?.close();
    const actor=state.actor;
    expensePeers=actor?shareExpenses(actor,()=>useWorkspace.getState().pendingExpenses,next=>{
      if(useWorkspace.getState().actor===actor)useWorkspace.getState().update('pendingExpenses',next);
    }):undefined;
    const token = ++session;
    if (!state.actor || !state.restoringPosts) return;
    void readDrafts(state.actor).then(rows => {
      const live = useWorkspace.getState();
      if (session !== token) return;
      const scopedPosts = {...live.scopedPosts};
      let composer = live.composer;
      const outbox = [...live.outbox];
      for (const {scope,post,mediaIds,reserved,queuedAt} of rows) {
        post.files.forEach(rememberPhoto);
        if (scope.startsWith('outbox:')) {
          outbox.push({post,mediaIds,reserved,queuedAt,state:'paused',done:mediaIds?.length ?? 0,saved:true});
        } else if (scope !== 'main') scopedPosts[scope] ??= post;
        else if (live.composer === state.composer) {
          if (composer.photoKey && composer.photoKey === post.photoKey) composer = {...composer,files:post.files,photoDescriptions:post.photoDescriptions ?? []};
          else if (!composer.body && !composer.location && !composer.tripId && !composer.placeIds.length && composer.kind !== 'photo') composer = post;
        }
      }
      useWorkspace.setState({outbox,scopedPosts,composer,restoringPosts:false});
    }).catch(()=>{ if (session === token) useWorkspace.setState({restoringPosts:false}); });
    return;
  }
  if (state.actor && previous.reviewDrafts !== state.reviewDrafts) saveReviews(state.actor, state.reviewDrafts);
  if (state.actor && previous.comments !== state.comments) saveComments(state.actor, state.comments);
  if (state.actor && (previous.messages !== state.messages || previous.deliveries !== state.deliveries))
    saveChat(state.actor, state.messages, state.deliveries);
  if (state.actor && previous.creatingTrip !== state.creatingTrip) saveCreation(state.actor, state.creatingTrip);
  if (state.actor && previous.pendingStops !== state.pendingStops) storeStops(state.actor, state.pendingStops);
  if (state.actor && previous.forwards !== state.forwards) storeForwards(state.actor, state.forwards);
  if (state.actor && previous.pendingExpenses !== state.pendingExpenses) {
    storeExpenses(state.actor, state.pendingExpenses);
    expensePeers?.publish(previous.pendingExpenses,state.pendingExpenses);
  }
  if (!state.actor || previous.composer === state.composer || previous.restoringPosts) return;
  if (composerChanged(state.actor)) return;
  const { baseKey, photoKey, albumTripId, groupId, body, location, tripId, placeIds, visibility, kind, purpose, sharedVisit, reconfirmExtras, sequence, experience, costDraft, operationId, distribute, lockCover } = state.composer;
  try {
    const key = draftKey(state.actor);
    if (!experience && !costDraft && !photoKey && !body && !location && !tripId && !placeIds.length) {
      localStorage.removeItem(key);
      observedDraft = null;
    } else {
      const fields = { baseKey, photoKey, albumTripId, groupId, body, location, tripId, placeIds, visibility, kind, purpose, sharedVisit, reconfirmExtras, sequence, experience, costDraft, operationId, distribute, lockCover };
      // Opening a draft without editing it should not invalidate other tabs.
      const until = observedDraft && JSON.parse(observedDraft).until;
      if (until && observedDraft === JSON.stringify({...fields,until})) return;
      const next = JSON.stringify({...fields,until:Date.now()+7*86400000});
      localStorage.setItem(key,next);
      observedDraft = next;
    }
  } catch { /* in-memory draft remains available */ }
});

function initialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = localStorage.getItem('tripmate.theme');
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch { return 'system'; }
}

export const usePreferences = create<{ theme: Theme; setTheme: (theme: Theme) => void }>(set => ({
  theme: initialTheme(),
  setTheme: theme => {
    try { localStorage.setItem('tripmate.theme', theme); } catch { /* Keep this session usable. */ }
    set({ theme });
  },
}));
