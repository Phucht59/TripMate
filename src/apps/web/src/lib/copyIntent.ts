type Guide = { id: string; version: number };
type CopyIntent = {
  guideId: string; version: number; startDate: string; operationId: string; until: number; remix?: true; timezone?:string;
};
const storageKey = 'tripmate.pending-guide-copies.v1';
const ttl = 24 * 60 * 60 * 1000;

// No guide content, authentication data or trip details are stored here.
export function copyQueue(storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  let owner: string | null = null;
  let items: CopyIntent[] = [];
  function persist() {
    try {
      if (items.length && owner) storage().setItem(storageKey, JSON.stringify({ owner, items }));
      else storage().removeItem(storageKey);
    } catch { /* Keep in memory in browsers that disallow storage. */ }
  }
  function select(uid: string | null) {
    if (owner === uid && uid) return;
    owner = uid;
    items = [];
    if (uid) {
      try {
        const data = JSON.parse(storage().getItem(storageKey) ?? 'null');
        if (data?.owner === uid && Array.isArray(data.items)) {
          items = data.items.filter((v: CopyIntent) => v && typeof v.guideId === 'string' &&
            Number.isInteger(v.version) && typeof v.startDate === 'string' &&
            (v.timezone===undefined || (typeof v.timezone==='string' && v.timezone.length<=80)) &&
            /^(?:\d{4}-\d{2}-\d{2})?$/.test(v.startDate) && typeof v.operationId === 'string' &&
            /^[a-f0-9]{20}$/.test(v.operationId) && v.until > Date.now()).slice(0, 50);
        }
      } catch { /* Ignore unavailable or malformed tab state. */ }
    }
    persist();
  }
  function find(guide: Guide, date?: string, remix?: boolean, timezone?:string) {
    return items.find(i => i.guideId === guide.id && i.version === guide.version &&
      (remix === undefined || !!i.remix === remix) &&
      (date === undefined || (i.startDate === date && i.timezone===timezone)) && i.until > Date.now());
  }
  function begin(guide: Guide, startDate: string, newKey: () => string, remix = false, timezone?:string) {
    const item = find(guide, startDate, remix, timezone) ?? {
      ...(timezone && {timezone}),
      ...(remix && {remix:true as const}),
      guideId: guide.id, version: guide.version, startDate, operationId: newKey(), until: Date.now() + ttl,
    };
    items = [item, ...items.filter(i => i !== item && i.until > Date.now())].slice(0, 50);
    persist();
    return item.operationId;
  }
  function finish(operationId: string) {
    items = items.filter(i => i.operationId !== operationId);
    persist();
  }
  function previous(id: string, currentVersion?: number) {
    return items.find(item => item.guideId === id && (item.remix || item.version !== currentVersion) && item.until > Date.now());
  }
  return { select, find, previous, begin, finish };
}
export const pendingCopies = copyQueue(() => sessionStorage);
