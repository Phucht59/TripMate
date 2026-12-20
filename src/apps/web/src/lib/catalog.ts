import type { Page } from './api';

// Only the public facts used by pickers, guide stops and the map need all pages.
// Search results stay paged and keep their own cursor.
export async function collectCatalog<T>(first: Page<T>, next: (cursor: string) => Promise<Page<T>>) {
  const items = [...first.items];
  const seen = new Set<string>();
  let page = first;
  while (page.nextCursor !== null) {
    const cursor = page.nextCursor;
    if (!cursor || seen.has(cursor)) throw new Error('Không thể tải hết danh mục địa điểm.');
    seen.add(cursor);
    page = await next(cursor);
    items.push(...page.items);
  }
  return { items, nextCursor: null };
}

// Only the two anonymous endpoints in community.ts return identical place
// facts. Never retain queries, reviews, member data, or authenticated reads.
export function publicPlacePath(path: string) {
  return /^\/v1\/places(?:\?cursor=[\w-]{1,128}|\/[\w-]{1,128})?$/.test(path);
}

export function createPlaceCache() {
  type Entry = { value: unknown; expires: number };
  const entries = new Map<string, Entry>();
  const active = new Map<string, Promise<unknown>>();
  function put(path: string, entry: Entry) {
    entries.delete(path);
    entries.set(path, entry);
    if (entries.size > 512) entries.delete(entries.keys().next().value!);
  }
  return async function read<T>(path: string, generation: number, fetchPublic: () => Promise<T>): Promise<T> {
    if (!publicPlacePath(path)) throw new Error('Expected a public place URL');
    const hit = entries.get(path);
    if (hit && hit.expires > performance.now()) return hit.value as T;
    const key = generation + ':' + path;
    const pending = active.get(key);
    if (pending) return pending as Promise<T>;
    const request = fetchPublic().then(value => {
      const expires = performance.now() + 300_000;
      if (path.startsWith('/v1/places/')) {
        if (value && typeof value === 'object' && 'id' in value && path === '/v1/places/' + value.id) put(path, { value, expires });
      } else if (value && typeof value === 'object' && 'items' in value && Array.isArray(value.items) && value.items.length) {
        put(path, { value, expires });
        for (const place of value.items) {
          if (typeof place?.id === 'string' && /^[\w-]{1,128}$/.test(place.id) && place.photoCredit) {
            put('/v1/places/' + place.id, { value: place, expires });
          }
        }
      }
      return value;
    }).finally(() => active.delete(key));
    active.set(key, request);
    return request;
  };
}
