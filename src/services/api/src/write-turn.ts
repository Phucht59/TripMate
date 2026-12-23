// Each caller gets its own transaction, including a fresh authorization check.
// Only the turn signal is shared, never the caller, grant, response or exception.
// Other workers (and requests beyond the local bound) still rely on Firestore.
export function createWriteTurn() {
  const stores = new WeakMap<object, Map<string, { tail: Promise<void>; depth: number }>>();
  return async function run<T>(store: object, id: string, write: (waited: boolean) => Promise<T>): Promise<T> {
    const turns = stores.get(store) ?? new Map<string, { tail: Promise<void>; depth: number }>();
    stores.set(store, turns);
    const line = turns.get(id);
    if (line && line.depth >= 32) return write(false);
    let release!: () => void;
    const next = new Promise<void>(resolve => { release = resolve; });
    const previous = line?.tail;
    const entry = line ?? { tail: next, depth: 0 };
    entry.tail = next;
    entry.depth++;
    turns.set(id, entry);
    try {
      if (previous) await previous;
      return await write(!!previous);
    } finally {
      entry.depth--;
      if (entry.depth === 0) turns.delete(id);
      release();
    }
  };
}
