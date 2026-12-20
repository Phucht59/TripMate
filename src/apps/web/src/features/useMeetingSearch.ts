import { addressValue } from './useAddressField';
import { useDestinationDirectory } from '@/lib/useDestinationDirectory';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';
import type { useCatalog } from '@/lib/api';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { searchText } from '@tripmate/api-contract/search';

const addressWords = (value: string) => searchText(value).replace(/\s*,\s*/g, ' ').trim();

// Keep a selected locality only while its complete name is still visible.
// Never drop arbitrary address components or change what will be attached.
function venueWords(words: string, area: string) {
  if (!area) return;
  if (words === area) return '';
  if (words.startsWith(area + ' ')) return words.slice(area.length + 1);
  if (words.endsWith(' ' + area)) return words.slice(0, -area.length - 1);
}

export type NearbyArea = {lat:number;lon:number};

// The rounded grid centre can be about 800 m from the fix. Allow another
// 200 m for GPS uncertainty before describing a catalog point as nearby.
function proximity(centre:NearbyArea | null | undefined, places:readonly CatalogPlace[]) {
  const distances=new Map<string,number>();
  if(centre){
    const scale=111.32*Math.cos(centre.lat*Math.PI/180);
    for(const place of places){
      if(!place.coordinates)continue;
      const [lat,lon]=place.coordinates;
      const km=Math.hypot((lat-centre.lat)*111.32,(lon-centre.lon)*scale);
      if(km<=1)distances.set(place.id,km);
    }
  }
  return distances;
}

export function useMeetingSearch(initial = '') {
  const search = useRef<HTMLInputElement>(null);
  const [{ query, area, centre }, update] = useState<{query:string; area:string; centre?:NearbyArea | null}>({ query: initial, area: '' });
  // Validate the complete label, including the end of a pasted address.
  const { label, excess } = addressValue(query);
  const lookup = useDestinationDirectory(label);
  function setQuery(query: string) {
    update(previous => ({
      query, area: venueWords(addressWords(query), addressWords(previous.area)) === undefined ? '' : previous.area,
    }));
  }

  // A coarse fix has a label but no usable centre. Manual suggestions omit both GPS states.
  function suggest(query: string, centre?: NearbyArea | null) {
    update({ query, area: query, centre });
    search.current?.focus();
  }

  return { lookup, search, query, excess, setQuery, suggest, label, term: lookup.term, area, centre };
}

// Either the local town index or the public catalog may arrive first.
// Keep both stable through the click hit test, even after touchend.
export function useHeldDirectory(state: ReturnType<typeof useMeetingSearch>, open: boolean, incoming: ReturnType<typeof useCatalog<CatalogPlace>>) {
  const { search, label, area } = state;
  const [snapshot, setSnapshot] = useState<{ catalog: typeof incoming; directory: typeof state.lookup.directory }>();
  const pause = useEffectEvent(() => setSnapshot({ catalog: incoming, directory: state.lookup.directory }));
  useLayoutEffect(() => {
    const panel = search.current?.closest<HTMLElement>('.tm-action-menu-panel, .tm-attachment-sheet .tm-dialog-body');
    if (!panel || !open) return;
    return holdAddress(panel, pause, () => setSnapshot(undefined));
  }, [open, search]);
  const lookup = snapshot ? { ...state.lookup, directory: snapshot.directory } : state.lookup;
  const { term } = lookup;
  const words = addressWords(label);
  const locality = lookup.directory?.typedLocality(label);
  const venue = locality?.venue ?? venueWords(words, addressWords(area));
  const town = locality?.town ?? searchText(area.split(', ')[0] ?? '');

  const alias = venue === undefined && lookup.directory?.venueNearAlias(words);
  function matchesPlace(place: { name: string; destination?: string }) {
    if (!term) return true;
    const destination = searchText(place.destination ?? '');
    const name = searchText(place.name);
    if (venue !== undefined) return destination === town && name.includes(venue);
    if (alias && destination === alias.town && name.includes(alias.venue)) return true;
    // A typed town should work like a selected town even when only part
    // of the venue is known, e.g. “Đà Lạt, Xuân Hương”. Keep literal matches.
    const fragment = venueWords(words, destination);
    if (fragment !== undefined && name.includes(fragment)) return true;
    return !!words && ((name + ' ' + destination).includes(words) ||
      (destination + ' ' + name).includes(words));
  }

  const catalog = snapshot?.catalog ?? incoming;
  const nearby = proximity(open ? state.centre : undefined, catalog.data?.items ?? []);
  // Local labels can be landmarks or aliases, not the catalog's town.
  // Preserve literal results while promoting genuinely close places.
  function matchingVenues(places: CatalogPlace[]) {
    const matches = places.filter(place => nearby.has(place.id) || matchesPlace(place));
    return nearby.size ? matches.sort((a,b) => (nearby.get(a.id) ?? 2) - (nearby.get(b.id) ?? 2)) : matches;
  }
  return { lookup, matchingVenues, nearby, catalog };
}

// Resolving a restored catalog pin can move the next chip's remove
// button under a finger. Freeze only the displayed names until release.
export function useHeldPinLabels(items: CatalogPlace[] | undefined, visible: boolean) {
  const strip = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<CatalogPlace[]>();
  const pause = useEffectEvent(() => setHeld(items ?? []));
  useLayoutEffect(() => {
    if (!visible || !strip.current) return;
    return holdAddress(strip.current, pause, () => setHeld(undefined));
  }, [visible]);
  return { strip, labels: held ?? items ?? [] };
}

function holdAddress(panel: HTMLElement, pause: () => void, resume: () => void) {
  // Only the comment popover grows upward while typing. The chat sheet
  // already caps its size and must stay responsive to the keyboard.
  const anchor = panel.matches('.tm-action-menu-panel');
  let held: number | undefined;
  let fallback: number | undefined;
  function release() {
    if (held === undefined) return;
    held = undefined;
    resume();
    window.clearTimeout(fallback);
    if (anchor) panel.style.removeProperty('height');
    window.removeEventListener('pointerup', end, true);
    window.removeEventListener('pointercancel', end, true);
    window.removeEventListener('click', finishClick, true);
    window.removeEventListener('blur', release);
  }
  function finishClick() {
    // Capture runs before React's button handler. Updating the results here
    // can unmount the intended button before its own click is dispatched.
    window.clearTimeout(fallback);
    fallback = window.setTimeout(release, 0);
  }
  function end(event: PointerEvent) {
    if (event.pointerId !== held) return;
    // A drag may end without a click. Do not synthesize a selection.
    if (event.type === 'pointercancel') release();
    else fallback = window.setTimeout(release, event.pointerType === 'mouse' ? 0 : 500);
  }
  function hold(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element) ||
        !event.target.closest('.tm-comment-custom, .tm-comment-address, .tm-meeting-add, .tm-area-matches button, [data-meeting-venue], .tm-custom-address button, [data-post-pin]')) return;
    window.clearTimeout(fallback);
    held = event.pointerId;
    pause();
    if (anchor) panel.style.height = getComputedStyle(panel).height;
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('click', finishClick, true);
    window.addEventListener('blur', release);
  }
  panel.addEventListener('pointerdown', hold);
  return () => {
    panel.removeEventListener('pointerdown', hold);
    release();
  };
}
