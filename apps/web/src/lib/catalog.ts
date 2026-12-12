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
