import { FieldPath, Filter, type DocumentReference, type Firestore, type Transaction } from 'firebase-admin/firestore';
import type { PageReader } from './page-reader.ts';
import { author } from '@tripmate/api-contract/social';

export type Byline = { handle: string; displayName: string };
type Hint = { value: Byline; until: number };
// Only the two already-published byline fields. A hint cannot satisfy a read
// without an exact match in the calling request's Firestore snapshot.
const publicNames = new WeakMap<Firestore, Map<string, Hint>>();
export function rememberByline(db: Firestore, uid: string, value: Byline) {
  if (process.env.TRIPMATE_LIST_PROOFS === 'off') return;
  const names = publicNames.get(db) ?? new Map<string, Hint>();
  names.delete(uid);
  names.set(uid, { value: { handle: value.handle, displayName: value.displayName }, until: Date.now()+120_000 });
  if (names.size > 512) names.delete(names.keys().next().value!);
  publicNames.set(db, names);
}

function unsupported(error: unknown) {
  // A missing index or a backend without composite filters can still do
  // the original point reads. Do not retry a quota failure or timeout.
  return !!error && typeof error === 'object' && 'code' in error && [3,9,12].includes(Number(error.code));
}

// Each branch includes the full key. Counting a union of uncorrelated
// handles or post IDs would accept two swapped accounts or attachments.
function paired(ref: DocumentReference, fields: Record<string,string>) {
  return Filter.and(Filter.where(FieldPath.documentId(), '==', ref),
    ...Object.entries(fields).map(([field,value]) => Filter.where(field,'==',value)));
}

// A directory already knows each authorized peer's UID and public handle.
// Count exact ownership pairs and check the two optional restrictions in
// the same transaction. The global probes each stop after ONE index entry.
// Even one group or moderation field falls back to ordinary profile reads.
export async function unscopedProfiles(db: Firestore, tx: Transaction, peers: {uid:string;name:string}[]) {
  if (peers.length<6 || peers.length>30 || new Set(peers.map(p=>p.name)).size!==peers.length ||
    process.env.TRIPMATE_SCROLL_READS==='off')return false;
  const profiles=db.collection('beta2Profiles');
  try{
    const [owners,groups,moderation]=await Promise.all([
      tx.get(profiles.where(Filter.or(...peers.map(p=>paired(profiles.doc(p.name),{uid:p.uid})))).count()),
      tx.get(profiles.orderBy('groupId').limit(1).count()),
      tx.get(profiles.orderBy('moderationUntil').limit(1).count()),
    ]);
    return owners.data().count===peers.length && groups.data().count===0 && moderation.data().count===0;
  }catch(error){
    if(!unsupported(error))throw error;
    return false;
  }
}

export function bylineLoader(db: Firestore, tx: Transaction | undefined, reader: PageReader,
  suggestions: Map<string,Byline>) {
  return async (refs: DocumentReference[]): Promise<(Byline | null)[]> => {
    const names = publicNames.get(db);
    const hints = refs.flatMap(ref => {
      const hint = names?.get(ref.id);
      const value = suggestions.get(ref.path) ?? (hint && hint.until > Date.now() ? hint.value : undefined);
      return value && ref.parent.path === 'beta2Accounts' && !reader.pending?.(ref) ? [{ref,value}] : [];
    });
    const result = new Map<string,Byline|null>();
    if (hints.length >= (process.env.TRIPMATE_SCROLL_READS==='off'?3:2)) {
      const query = db.collection('beta2Accounts').where(Filter.or(...hints.map(({ref,value}) =>
        paired(ref,{handle:value.handle,displayName:value.displayName})))).count();
      try {
        const sample = tx ? await tx.get(query) : await query.get();
        if (sample.data().count === hints.length) for (const {ref,value} of hints) result.set(ref.path,{...value});
      } catch(error) { if (!unsupported(error)) throw error; }
    }
    const remaining = refs.filter(ref => !result.has(ref.path));
    if (remaining.length) for (const snap of await reader.getAll(...remaining)) {
      result.set(snap.ref.path,author.safeParse(snap.data()).data ?? null);
    }
    return refs.map(ref => result.get(ref.path) ?? null);
  };
}

type Pair = { ref: DocumentReference; postId: string };
// Only reuse a choice of query plan, never a retirement check. On a dense
// index the 30 document-ID branches could scan more than 1000 entries.
const retirementIndex = new WeakMap<Firestore,{ until: number; sparse: Promise<boolean> }>();
function useSparseIndex(db: Firestore) {
  const plan = retirementIndex.get(db);
  if (plan && plan.until > Date.now()) return plan.sparse;
  const media = db.collection('beta2Media');
  const sparse = Promise.all(['removedAt','retiring'].map(field =>
    media.orderBy(field).limit(33).count().get()
  )).then(results => results.every(result => result.data().count <= 32));
  retirementIndex.set(db, { until: Date.now()+60_000, sparse });
  void sparse.catch(() => {
    if (retirementIndex.get(db)?.sparse === sparse) retirementIndex.delete(db);
  });
  return sparse;
}
// Prove only what the ranker needs. The binary route and cover loader
// always read current metadata and perform their own authorization.
export async function attachedPairs(db: Firestore, reader: PageReader, pairs: Pair[]) {
  const unique = new Map(pairs.map(pair=>[pair.ref.path,pair]));
  const targets = [...unique.values()];
  const valid = new Map<string,string>();
  const read = async (rows: Pair[]) => {
    const docs = await reader.getAll(...rows.map(r=>r.ref));
    for (const doc of docs) {
      const record=doc.data();
      if (record && !record.removedAt && !record.retiring) valid.set(doc.ref.path,record.postId);
    }
  };
  const batches:Promise<void>[]=[];
  for (let offset=0;offset<targets.length;offset+=30) {
    const rows=targets.slice(offset,offset+30);
    if(rows.length<7){batches.push(read(rows));continue;}
    batches.push((async()=>{
      const media=db.collection('beta2Media');
      const exact=media.where(Filter.or(...rows.map(({ref,postId})=>paired(ref,{postId}))));
      const selection=media.where(FieldPath.documentId(),'in',rows.map(row=>row.ref));
      try {
        if (!await useSparseIndex(db)) return read(rows);
        // orderBy excludes documents without that field. Require both
        // retirement fields to be absent, even when one has a falsey
        // legacy value. All three proofs must use the SAME snapshot.
        const verified=await db.runTransaction(async tx=>{
          const [links,removed,retiring]=await Promise.all([
            tx.get(exact.count()),tx.get(selection.orderBy('removedAt').limit(1).count()),
            tx.get(selection.orderBy('retiring').limit(1).count()),
          ]);
          return links.data().count===rows.length && removed.data().count===0 && retiring.data().count===0;
        },{readOnly:true});
        if(verified){
          for(const {ref,postId} of rows)valid.set(ref.path,postId);
          return;
        }
      } catch(error) { if (!unsupported(error)) throw error; }
      await read(rows);
    })());
  }
  await Promise.all(batches);
  return valid;
}
