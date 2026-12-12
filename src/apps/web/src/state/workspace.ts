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

export const useWorkspace = create<Workspace>(set => ({
  actor: null,
  ...drafts(),
  setActor: actor => set(state => state.actor === actor ? state : { ...drafts(), actor }),
  update: (key, value) => set(() => ({ [key]: value })),
}));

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
