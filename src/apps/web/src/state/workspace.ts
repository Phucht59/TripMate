import { create } from 'zustand';
import type { z } from 'zod';
import type { postVisibility } from '@tripmate/api-contract/social';
import type { attachment } from '@tripmate/api-contract/connection';

export type PostKind = 'status' | 'photo' | 'trip';
export type Theme = 'dark' | 'light' | 'system';

const drafts = () => ({
  composer: { kind: 'status' as PostKind, body: '', placeIds: [] as string[], tripId: '', files: [] as File[],
    visibility: 'followers' as z.infer<typeof postVisibility>, operationId: '' },
  withdrawnPosts: [] as string[],
  savedSelection: [] as string[],
  messages: {} as Record<string, { text: string; attachment: z.infer<typeof attachment> | null; operationId: string; messageId: string }>,
  explore: { query: '', destination: '', filter: '', scrollTop: 0 },
  inspector: null as {
    tripId: string; activityId: string; title: string; time: string; date: string; dayIndex: string; placeId: string;
    privateNote: string; sharedNote: string; operationId: string; baseRevision: number;
  } | null,
});

type Drafts = ReturnType<typeof drafts>;
type Workspace = Drafts & {
  actor: string | null;
  setActor: (actor: string | null) => void;
  update: <K extends keyof Drafts>(key: K, value: Drafts[K]) => void;
};

const draftKey = (uid: string) => 'tripmate.post.v1.' + uid;
function restore(uid: string | null) {
  const empty = drafts().composer;
  if (!uid) return empty;
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(uid)) ?? 'null');
    if (!saved) return empty;
    if (!(saved.until > Date.now())) { localStorage.removeItem(draftKey(uid)); return empty; }
    if (!['status','photo','trip'].includes(saved.kind) || !['public','followers','private'].includes(saved.visibility)
      || typeof saved.body !== 'string' || !Array.isArray(saved.placeIds) || typeof saved.tripId !== 'string') return empty;
    return { ...empty, kind: saved.kind, visibility: saved.visibility, body: saved.body, placeIds: saved.placeIds,
      tripId: saved.tripId, operationId: saved.kind === 'photo' ? '' : saved.operationId ?? '' } as Drafts['composer'];
  } catch { return empty; }
}

export const useWorkspace = create<Workspace>(set => ({
  actor: null,
  ...drafts(),
  setActor: actor => set(state => {
    if (state.actor === actor) return state;
    if (state.actor) {
      try { localStorage.removeItem(draftKey(state.actor)); } catch { /* storage disabled */ }
    }
    return { ...drafts(), actor, composer: restore(actor) };
  }),
  update: (key, value) => set(() => ({ [key]: value })),
}));

useWorkspace.subscribe((state, previous) => {
  if (!state.actor || previous.actor !== state.actor || previous.composer === state.composer) return;
  const { body, tripId, placeIds, visibility, kind, operationId } = state.composer;
  try {
    if (!body && !tripId && !placeIds.length) localStorage.removeItem(draftKey(state.actor));
    else localStorage.setItem(draftKey(state.actor), JSON.stringify({ body, tripId, placeIds, visibility, kind, operationId,
      until: Date.now() + 7 * 86400000 }));
  } catch { /* in-memory draft remains available */ }
});

function initialTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  const stored = localStorage.getItem('tripmate.theme');
  return stored === 'light' || stored === 'system' ? stored : 'dark';
}

export const usePreferences = create<{ theme: Theme; setTheme: (theme: Theme) => void }>(set => ({
  theme: initialTheme(),
  setTheme: theme => {
    localStorage.setItem('tripmate.theme', theme);
    set({ theme });
  },
}));
