import type { DocumentReference, DocumentSnapshot } from 'firebase-admin/firestore';
import {workload} from './workload.ts';
import type { Byline } from './list-proofs.ts';

export type BatchReader = {
  getAll(...refs: DocumentReference[]): Promise<DocumentSnapshot[]>;
  // Only read-only list handlers opt into these narrower lookups.
  checks?: {
    byline?(account:DocumentReference): Promise<Byline|null>;
    suggest?(account:DocumentReference, name:Byline):void;
    active(member: DocumentReference): Promise<boolean>;
    optional(ref: DocumentReference): Promise<DocumentSnapshot | undefined>;
  };
};
export type PageReader = BatchReader & {
  get(ref: DocumentReference): Promise<DocumentSnapshot>;
  pending?(ref: DocumentReference): boolean;
};

// One reader, one visitor, one page. Coalesce independent
// lookups at each step of the existing access checks, never across requests.
export function pageReader(tx: BatchReader, snapshot: readonly DocumentSnapshot[] = []): PageReader {
  const reads = new Map<string, Promise<DocumentSnapshot>>();
  for (const doc of snapshot) reads.set(doc.ref.path, Promise.resolve(doc));
  const queue: { ref: DocumentReference; resolve: (doc: DocumentSnapshot) => void; reject: (cause: unknown) => void }[] = [];
  async function flush() {
    const batch = queue.splice(0);
    try {
      const docs = await tx.getAll(...batch.map(item => item.ref));
      const found = new Map(docs.map(doc => [doc.ref.path, doc]));
      // A missing document has its own snapshot with exists=false. A missing
      // response is a failed read, never evidence that a block is absent.
      if (batch.some(item => !found.has(item.ref.path))) throw new Error('Incomplete Firestore batch');
      workload?.page(batch.length,true);
      for (const item of batch) item.resolve(found.get(item.ref.path)!);
    } catch (error) {
      workload?.page(batch.length,false);
      for (const item of batch) item.reject(error);
    }
  }
  function get(ref: DocumentReference) {
    const prior = reads.get(ref.path);
    if (prior) { workload?.reuse(); return prior; }
    const read = new Promise<DocumentSnapshot>((resolve, reject) => {
      queue.push({ ref, resolve, reject });
      if (queue.length === 1) queueMicrotask(flush);
    });
    reads.set(ref.path, read);
    return read;
  }
  return { get, getAll: (...refs) => Promise.all(refs.map(get)), pending: ref => reads.has(ref.path) };
}
