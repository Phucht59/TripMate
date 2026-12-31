import { FieldPath, Firestore, type DocumentReference, type DocumentSnapshot, type Transaction } from 'firebase-admin/firestore';
import { pageReader, type PageReader } from './page-reader.ts';
import {bylineLoader, type Byline} from './list-proofs.ts';

// Each queue belongs to ONE page and its transaction, never a worker or user.
// Simultaneous calls (e.g. one per thread) share the same bounded query.
function queue<T>(load: (refs: DocumentReference[]) => Promise<T[]>) {
  const memo = new Map<string, Promise<T>>();
  type Entry = { ref: DocumentReference; resolve(value: T): void; reject(error: unknown): void };
  const pending = new Map<string, Entry[]>();
  function flush(key: string) {
    const entries = pending.get(key)!;
    pending.delete(key);
    for (let start = 0; start < entries.length; start += 30) {
      const batch = entries.slice(start, start + 30);
      void load(batch.map(item => item.ref)).then(values => {
        if (values.length !== batch.length) throw Error('Incomplete list lookup');
        batch.forEach((entry, i) => entry.resolve(values[i]));
      }).catch(error => batch.forEach(entry => entry.reject(error)));
    }
  }
  return (ref: DocumentReference) => {
    const prior = memo.get(ref.path);
    if (prior) return prior;
    const key = ref.parent.id;
    const result = new Promise<T>((resolve, reject) => {
      const group = pending.get(key) ?? [];
      group.push({ ref, resolve, reject });
      pending.set(key, group);
      if (group.length === 1) queueMicrotask(() => flush(key));
    });
    memo.set(ref.path, result);
    return result;
  };
}

export function useListQueries(db: Firestore) {
  return db instanceof Firestore && process.env.TRIPMATE_LIST_READS !== 'off';
}

// Keep the point-read contract for mutations, media rechecks, middleware,
// and any consumer that needs a missing snapshot or the full membership.
export function listReader(db: Firestore, tx?: Transaction, initial: readonly DocumentSnapshot[] = [],
  reader: PageReader = pageReader(tx ?? db, initial)): PageReader {
  if (reader.checks || !useListQueries(db)) return reader;

  async function admitted(refs: DocumentReference[], split = true): Promise<boolean[]> {
    // Exact, distinct top-level member paths. If every one matches the
    // strict subset, all pass the original enabled && !disabling predicate.
    // A legacy status, deletion or suspension falls back to the original
    // individual decisions. A failed count must never authorize anyone.
    if (refs.length >= (process.env.TRIPMATE_SCROLL_READS==='off'?3:2) && refs.every(ref => ref.parent.path === 'members')) {
      const query = db.collection('members').where(FieldPath.documentId(), 'in', refs)
        .where('enabled', '==', true).where('status', '==', 'active').count();
      const result = tx ? await tx.get(query) : await query.get();
      const count = result.data().count;
      if (count === refs.length) return refs.map(() => true);
      // One closed account should not force point reads for a whole
      // timeline. Recheck every subgroup independently, at most once.
      if (split && refs.length >= 12 && count >= refs.length - 2) {
        const groups = Array.from({ length: Math.ceil(refs.length / 6) },
          (_, i) => admitted(refs.slice(i * 6, i * 6 + 6), false));
        return (await Promise.all(groups)).flat();
      }
    }
    return (await reader.getAll(...refs)).map(isActive);
  }
  const active = queue(admitted);

  const optional = queue<DocumentSnapshot | undefined>(async refs => {
    if (refs.length === 1) {
      const doc = await reader.get(refs[0]);
      return [doc.exists ? doc : undefined];
    }
    const parent = refs[0].parent;
    const collection = refs.every(ref => ref.parent.path === parent.path) ? parent : db.collectionGroup(parent.id);
    const query = collection.where(FieldPath.documentId(), 'in', refs);
    const result = tx ? await tx.get(query) : await query.get();
    // A reverse block and every trip's financial/current can have the
    // same document ID. Only the complete reference identifies a match.
    const found = new Map(result.docs.map(doc => [doc.ref.path, doc]));
    return refs.map(ref => found.get(ref.path));
  });

  const suggestions = new Map<string,Byline>();
  const byline = queue(bylineLoader(db,tx,reader,suggestions));
  return { ...reader, checks: {
    ...(process.env.TRIPMATE_LIST_PROOFS!=='off' && {
      byline,
      suggest: (ref:DocumentReference,value:Byline)=>{suggestions.set(ref.path,value)},
    }),
    active: ref => reader.pending?.(ref) ? reader.get(ref).then(isActive) : active(ref),
    optional: async ref => {
      if (!reader.pending?.(ref)) return optional(ref);
      const doc = await reader.get(ref);
      return doc.exists ? doc : undefined;
    },
  }};
}

function isActive(doc: DocumentSnapshot) {
  return doc.get('enabled') === true && doc.get('status') !== 'disabling';
}

export async function optionalDoc(reader: PageReader, ref: DocumentReference) {
  if (reader.checks) return reader.checks.optional(ref);
  const doc = await reader.get(ref);
  return doc.exists ? doc : undefined;
}
