import { createContext, useContext } from 'react';
import type { profile } from '@tripmate/api-contract/social';
import type { z } from 'zod';
import { useResource } from './api';

export type DisplayProfile = Pick<z.infer<typeof profile>, 'handle' | 'displayName' | 'tastes'>;
// The profile's location stays on the grid while a detail dialog is open.
export const ProfilePostOverlay = createContext<string | undefined>(undefined);
export const OpeningProfile = createContext<(DisplayProfile & {firstVisit?: boolean}) | null>(null);

// Only the initial community visit can use the gate's display fields.
// Other visits and standalone renders still perform their own current read.
export function useCommunityProfile(enabled: boolean) {
  const opening = useContext(OpeningProfile);
  const account = useResource<{ profile: DisplayProfile | null }>(enabled && !opening ? '/v1/account' : null);
  return { ...account, data: enabled && opening ? { profile: opening } : account.data };
}
