import { useEffect, useEffectEvent } from 'react';
import { api, endpoint, TripMateError } from './api';
import { useSession } from './session';

export type Receipt = { id: string; version?: string };
const channelName = 'tripmate.notice-read.v1';

export async function readNotice({ id, version, seenMessage }: Receipt & {seenMessage?:string}) {
  const generation = useSession.getState().generation;
  try {
    await api(endpoint(`/v1/notifications/${id}/read`, { version,seenMessage }), { method: 'PUT' });
  } catch (error) {
    if (error instanceof TripMateError && error.status === 409 && error.code === 'notice-changed') return 'changed';
    throw error;
  }
  if (version && generation === useSession.getState().generation) {
    try {
      // Send only the opaque receipt. No chat body, account or local storage.
      const channel = new BroadcastChannel(channelName);
      channel.postMessage({ id, version });
      channel.close();
    } catch { /* Restricted contexts reconcile on the next server read. */ }
  }
  return 'read';
}

export function useReadSignal(receive: (receipt: Required<Receipt>) => void) {
  const notify = useEffectEvent(receive);
  useEffect(() => {
    let channel: BroadcastChannel;
    try { channel = new BroadcastChannel(channelName); } catch { return; }
    channel.onmessage = ({ data }) => {
      if (typeof data?.id === 'string' && typeof data.version === 'string') notify(data);
    };
    return () => channel.close();
  }, []);
}
