import type { Page } from './api';

// Only the public facts used by pickers, guide stops and the map need all pages.
// Search results stay paged and keep their own cursor.
export type Selection<T> = { ids: string[]; identify: (row:T)=>string };
export async function collectCatalog<T>(first: Page<T>, next: (cursor: string) => Promise<Page<T>>, selection?:Selection<T>) {
  const missing = new Set(selection?.ids);
  const take = (page:Page<T>) => selection ? page.items.filter(row=>missing.delete(selection.identify(row))) : [...page.items];
  const items = take(first);
  const seen = new Set<string>();
  let page = first;
  while (page.nextCursor !== null && (!selection || missing.size)) {
    // A draft only needs the selected destinations. If the bounded lookup
    // is inconclusive, disable submission rather than reporting an unsave.
    if(selection && seen.size>=2)throw new Error('Chưa kiểm tra được các điểm đã lưu.');
    const cursor = page.nextCursor;
    if (!cursor || seen.has(cursor)) throw new Error('Không thể tải hết danh mục địa điểm.');
    seen.add(cursor);
    page = await next(cursor);
    items.push(...take(page));
  }
  return { items, nextCursor: null };
}

// Anonymous catalog pages and details have different contracts. A list row
// omits notes, nearby places and offer capability. Cache each URL separately.
export function publicPlacePath(path: string) {
  return /^\/v1\/places(?:\?cursor=[\w-]{1,128}|\/[\w-]{1,128})?$/.test(path);
}

export function createPlaceCache(ttl=300_000) {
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
      const expires = performance.now() + ttl;
      if (path.startsWith('/v1/places/')) {
        if (value && typeof value === 'object' && 'id' in value && path === '/v1/places/' + value.id) put(path, { value, expires });
      } else if (value && typeof value === 'object' && 'items' in value && Array.isArray(value.items) && value.items.length) {
        put(path, { value, expires });
      }
      return value;
    }).finally(() => active.delete(key));
    active.set(key, request);
    return request;
  };
}
