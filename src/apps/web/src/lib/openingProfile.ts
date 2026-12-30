import { createContext, useContext, useState } from 'react';
import type { account, profile } from '@tripmate/api-contract/social';
import type { z } from 'zod';
import { useResource } from './api';

export type DisplayProfile = Pick<z.infer<typeof profile>, 'handle' | 'displayName' | 'tastes'>;
// The profile's location stays on the grid while a detail dialog is open.
export const ProfilePostOverlay = createContext<string | undefined>(undefined);
export const OpeningProfile = createContext<(DisplayProfile & {firstVisit?: boolean}) | null>(null);

export type EntryAccount = Pick<z.infer<typeof account>, 'profile' | 'canChooseHandle' | 'profileMap'>;
export const FirstAccount = createContext<EntryAccount | null>(null);

// Only the first profile/guide associated with a successful gate read can
// skip its duplicate read. Explicit refresh permanently switches to live data.
export function useEntryAccount(enabled: boolean) {
  const entry = useContext(FirstAccount);
  const [edited, setEdited] = useState(false);
  const opening = enabled && !edited && entry;
  const current = useResource<EntryAccount>(enabled && !opening ? '/v1/account' : null);
  if (!opening) return current;
  return { data: opening, error: undefined, loading: false, refresh: () => setEdited(true) };
}

// Only the initial community visit can use the gate's display fields.
// Other visits and standalone renders still perform their own current read.
export function useCommunityProfile(enabled: boolean) {
  const opening = useContext(OpeningProfile);
  const account = useResource<{ profile: DisplayProfile | null }>(enabled && !opening ? '/v1/account' : null);
  return { ...account, data: enabled && opening ? { profile: opening } : account.data };
}
