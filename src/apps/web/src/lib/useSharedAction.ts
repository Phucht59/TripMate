import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { api, TripMateError, writePost } from './api';
import { notifySavedTabs, useSavedSignal } from './savedSignal';
import { useSession } from './session';
import {recordReturn} from './returnSignals';
import {readBookmark} from './bookmarkQueue';

type State<T> = { value?: T; pending?: boolean; error?: Error };
type Entry<T> = { state: State<T>; listeners: Set<() => void> };

// Keep only action results while a surface is mounted or its request is
// pending. No post, media, author or access decision lives in this store.
function createAction<T>() {
  const entries = new Map<string, Entry<T>>();
  function useAction(path: string) {
    const generation = useSession(s => s.generation);
    const key = generation + ':' + path;
    const subscribe = useCallback((notify: () => void) => {
      const entry: Entry<T> = entries.get(key) ?? { state: {}, listeners: new Set() };
      entries.set(key, entry);
      entry.listeners.add(notify);
      return () => {
        entry.listeners.delete(notify);
        if (!entry.listeners.size && !entry.state.pending) entries.delete(key);
      };
    }, [key]);
    const state = useSyncExternalStore(subscribe, () => entries.get(key)?.state);
    const run = useCallback(async (request: (generation: number) => Promise<T>, optimistic?: T) => {
      const entry = entries.get(key);
      if (!entry || entry.state.pending) return;
      const previous = entry.state.value;
      const publish = (next: State<T>) => {
        entry.state = next;
        entry.listeners.forEach(notify => notify());
      };
      publish({ value: optimistic ?? previous, pending: true });
      try {
        publish({ value: await request(generation) });
      } catch (error) {
        publish({ value: previous, error: error as Error });
      } finally {
        if (!entry.listeners.size && entries.get(key) === entry) entries.delete(key);
      }
    }, [key, generation]);
    return { ...state, run };
  }
  return Object.assign(useAction,{confirmed(generation:number,path:string){
    const state=entries.get(generation+':'+path)?.state;
    return state && !state.pending && !state.error ? state.value : undefined;
  }});
}

type Reaction = { hearted: boolean; heartCount: number };
export const useReaction = createAction<Reaction>();
const useBookmark = createAction<boolean>();
export const confirmedPlace=(generation:number,id:string)=>useBookmark.confirmed(generation,'/v1/saved/place/'+id)===true;

type SaveChange = { path: string; generation: number; destination?: string; status: 'pending' | 'removed' | 'saved' | 'uncertain' };
const listeners = new Set<(change: SaveChange) => void>();
export function observeSaveChanges(listener: (change: SaveChange) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// A batch committed in one server transaction. Do not replay individual PUTs.
export function savedPlaces(ids:string[],generation:number){
  if(generation!==useSession.getState().generation)return;
  for(const id of ids){
    const path='/v1/saved/place/'+id;
    recordReturn('save-place',id);
    listeners.forEach(fn=>fn({path,generation,status:'saved'}));
    notifySavedTabs(generation,path);
    window.dispatchEvent(new CustomEvent('tripmate:places-saved',{detail:path}));
  }
}

export async function writeBookmark(path: string, generation: number, enabled: boolean, destination?: string, restoreOnly?:true, display?:string) {
  const notify = (status: SaveChange['status']) => {
    listeners.forEach(fn => fn({ path, generation, status, destination }));
    if(status==='saved' && useSession.getState().generation===generation){
      const place=/^\/v1\/saved\/place\/([^/?]+)$/.exec(path)?.[1];
      if(place)recordReturn('save-place',place);
    }
    if (status === 'saved' || status === 'removed') notifySavedTabs(generation, path);
  };
  notify('pending');
  try {
    const options = { generation, method: 'PUT' as const, body: { enabled, collectionId: destination, ...(display && enabled && {display}), ...(restoreOnly && {restoreOnly}) } };
    const postId = enabled && /^\/v1\/saved\/post\/([^/]+)$/.exec(path)?.[1];
    if (postId) await writePost(postId, path, options);
    else await api(path, options);
  } catch (failure) {
    // A lost acknowledgement must not replay a write or drop a paged
    // library. Check only this item, and accept only the requested result.
    if (failure instanceof TripMateError && failure.status >= 500) {
      const current = await api<{ collectionId: string; available: boolean } | null>(path, { generation }).catch(() => undefined);
      if ((!enabled && current === null) ||
          (enabled && current?.available && (!destination || current.collectionId === destination))) {
        destination = current?.collectionId;
        notify(enabled ? 'saved' : 'removed');
        return;
      }
    }
    notify('uncertain');
    throw failure;
  }
  notify(enabled ? 'saved' : 'removed');
}

// Only a fresh ranked-feed object can supply the initial marker. Consuming
// it once prevents a detail return or filtered remount replaying old state.
const seeded=new WeakSet<object>();
export function useSavedAction(path: string, active: boolean, marker?:{id:string;viewerSaved?:boolean},grouped=false) {
  const { value, pending, error, run } = useBookmark(path);
  const fromFeed=typeof marker?.viewerSaved==='boolean' && path==='/v1/saved/post/'+marker.id;
  // Both the marker and legacy item/null responses reflect the actor's own save.
  const refresh = useCallback(() => run(generation=>readBookmark(path,generation,grouped)), [path,run,grouped]);
  const recheck = useRef<string | null>(null);
  useEffect(()=>{
    if(!active)return;
    function saved(event:Event){
      if((event as CustomEvent).detail!==path)return;
      if(pending)recheck.current=path;
      else void refresh();
    }
    window.addEventListener('tripmate:places-saved',saved);
    return ()=>window.removeEventListener('tripmate:places-saved',saved);
  },[path,active,pending,refresh]);
  useSavedSignal(active || fromFeed, changed => {
    if (changed !== path) return;
    if (pending) recheck.current = path;
    else void refresh();
  });
  useEffect(() => {
    if(fromFeed && marker && !seeded.has(marker)){
      seeded.add(marker);
      if(value===undefined && !error && !pending && recheck.current!==path){
        const saved=marker.viewerSaved!;
        void run(async()=>saved,saved);
        return;
      }
    }
    if (!active || pending) return;
    const stale = recheck.current === path;
    recheck.current = null;
    if (stale || (value === undefined && !error)) void refresh();
  }, [active, value, pending, error, refresh, path,fromFeed,marker,run]);
  function toggle(display?:string) {
    if (!active || value === undefined || pending || error) return;
    void run(async generation => {
      await writeBookmark(path, generation, !value,undefined,undefined,display);
      return !value;
    });
  }
  return { value, pending, error, refresh, toggle };
}
