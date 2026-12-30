import { FieldPath, type Firestore, type Query, type QueryDocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
import { pageSize } from '@tripmate/api-contract';
import { createHash } from 'node:crypto';
import { useListQueries } from '../list-reader.ts';

type Page = { rows: QueryDocumentSnapshot[]; nextCursor: string | null };
type Hint = { excluded: string[]; other: string[]; end: string; until: number };
// Public IDs only. Never retain text, search terms, profiles or grants.
const hints = new WeakMap<Firestore, Map<string, Hint>>();

// The search filter is applied AFTER a raw page. Simply adding a filter to
// the query would move the cursor, drop legacy posts and change the ranking.
// Instead prove the exact same page in the current read-only transaction.
export async function searchWindow(db: Firestore, tx: Transaction, query: Query,
  after: string | undefined, member: boolean, read: () => Promise<Page>): Promise<Page> {
  if (!useListQueries(db) || pageSize > 30) return read();
  const key = (member ? 'member/' : 'public/') + createHash('sha256').update(after ?? '').digest('hex');
  const windows = hints.get(db) ?? new Map<string, Hint>();
  const hint = windows.get(key);
  if (hint && hint.until > Date.now()) {
    const range = query.orderBy(FieldPath.documentId()).endAt(hint.end).limit(pageSize + 1);
    const keys = (ids: string[]) => query.where(FieldPath.documentId(), 'in', ids);
    const [size, excluded, other] = await Promise.all([
      tx.get((after ? range.startAfter(after) : range).count()),
      tx.get(keys(hint.excluded).where('distribute', '==', false).count()),
      hint.other.length ? tx.get(keys(hint.other).orderBy(FieldPath.documentId())) : undefined,
    ]);
    // All hinted IDs are distinct and in (after, end]. They still fill
    // this entire range and every omitted row explicitly opts out now.
    // Remaining snapshots still go through screen(), including moderation.
    if (size.data().count === pageSize && excluded.data().count === hint.excluded.length &&
      (other?.size ?? 0) === hint.other.length) {
      return { rows: other?.docs ?? [], nextCursor: hint.end };
    }
  }
  const page = await read();
  windows.delete(key);
  if (page.nextCursor && page.rows.length === pageSize &&
    page.rows.every(d => d.get('visibility') === 'public' && !d.get('groupId'))) {
    const excluded = page.rows.filter(d => d.get('distribute') === false).map(d => d.id);
    if (excluded.length >= 6) {
      const other = page.rows.filter(d => d.get('distribute') !== false).map(d => d.id);
      windows.set(key, { excluded, other, end: page.nextCursor, until: Date.now() + 120_000 });
      if (windows.size > 12) windows.delete(windows.keys().next().value!);
      hints.set(db, windows);
    }
  }
  return page;
}
