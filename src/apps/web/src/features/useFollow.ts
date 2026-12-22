import { updateSocialAccess } from '@/lib/socialAccess';
import { api, TripMateError, useMutation } from '@/lib/api';
import { useSession } from '@/lib/session';

// A response can arrive after navigating away from the initiating button.
// Invalidate other readers in the same session, including on a lost unfollow
// acknowledgement. Only an acknowledged follow can preserve restricted views.
export function useFollow(handle: string | undefined, following: boolean) {
  const generation = useSession(state => state.generation);
  return useMutation(async () => {
    if (!handle) return;
    const enabled = !following;
    const notify = (enabled: boolean) => {
      if (generation === useSession.getState().generation) {
        updateSocialAccess(enabled ? 'follow' : 'unfollow', handle);
      }
    };
    try {
      await api('/v1/profiles/' + handle + '/follow', { method: 'PUT', body: { enabled }, generation });
    } catch (error) {
      if (!enabled || (error instanceof TripMateError && [401,403,404,410].includes(error.status))) notify(false);
      throw error;
    }
    notify(enabled);
  });
}
