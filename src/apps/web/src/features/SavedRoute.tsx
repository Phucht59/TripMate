import { createContext, useContext, useState, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import type { z } from 'zod';
import type { savedCollection, savedItem } from '@tripmate/api-contract/social';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import { endpoint, readFeedPage, useCatalog, usePaged } from '@/lib/api';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useWorkspace } from '@/state/workspace';

type Item = z.infer<typeof savedItem>;

// Mounted inside the account and user gates. Start this visit's authorized
// reads while the Library module loads, never from hover or speculative code.
function useSavedVisit() {
  const location=useLocation();
  const entryKey=pageEntry(location),{pathname}=location;
  const { collectionId } = useParams();
  const [view] = useState(() => {
    const { savedView, savedRoot } = useWorkspace.getState();
    return savedView.key === entryKey ? savedView : pathname === '/saved' ? savedRoot : undefined;
  });
  const places = useCatalog<CatalogPlace>();
  // A saved ID belongs to the reader. Its title, author and media still
  // require fresh access when the page returns, including on later pages.
  const [visit, setVisit] = useState(() => ({
    hidden: globalThis.document?.hidden ?? false, depth: view?.depth ?? 0,
  }));
  const [head] = useState(()=>window.innerHeight<=920?6:window.innerHeight<=1150?9:12);
  const entries = usePaged<Item>(visit.hidden ? null : endpoint('/v1/saved', { collectionId, head }), false, visit.depth, readFeedPage<Item>);
  usePageVisibility(hidden => {
    setVisit({ hidden, depth: hidden && entries.data ? entries.depth : visit.depth });
  });
  const collections = usePaged<z.infer<typeof savedCollection>>('/v1/saved-collections');
  function recheck() {
    // Repeat the loaded depth with fresh permissions, never an old cursor.
    setVisit(previous => ({ ...previous, depth: entries.depth }));
    entries.refresh();
  }
  return { entryKey, collectionId, view, depth: visit.depth, places, entries, collections, recheck };
}

const Visit = createContext<ReturnType<typeof useSavedVisit> | null>(null);

function SavedVisit({ children }: { children: ReactNode }) {
  const value = useSavedVisit();
  return <Visit value={value}>{children}</Visit>;
}

import {pageEntry} from '@/lib/pageLayer';
export function SavedRoute({ children }: { children: ReactNode }) {
  const key=pageEntry(useLocation());
  return <SavedVisit key={key}>{children}</SavedVisit>;
}

export function useSavedData() {
  const visit = useContext(Visit);
  if (!visit) throw new Error('Saved page outside its route');
  return visit;
}
