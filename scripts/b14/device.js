const database = 'tripmate-b14';
const store = 'pilot';
const key = 'demo-trip';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function access(update) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(store, update ? 'readwrite' : 'readonly');
      const records = transaction.objectStore(store);
      const request = records.get(key);
      let value = null;
      transaction.oncomplete = () => resolve(value);
      transaction.onabort = () => reject(transaction.error ?? new Error('Local transaction aborted'));
      request.onsuccess = () => {
        value = request.result ?? null;
        if (!update) return;
        try {
          const next = update(value);
          if (next !== null) records.put(next, key);
        } catch (error) {
          transaction.abort();
          reject(error);
        }
      };
    });
  } finally {
    db.close();
  }
}

async function readyForOffline() {
  try {
    if (!window.isSecureContext || !navigator.serviceWorker) return false;
    const registration = await navigator.serviceWorker.getRegistration('/');
    const worker = registration?.active;
    if (!worker) {
      await navigator.serviceWorker.register('/b14-worker.js', {scope: '/'});
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Offline preparation timed out')), 45000)),
      ]);
    }
    const active = (await navigator.serviceWorker.getRegistration('/'))?.active;
    if (!active) return false;
    const ready = await new Promise(resolve => {
      const channel = new MessageChannel();
      const timer = setTimeout(() => {
        channel.port1.close();
        resolve(false);
      }, 5000);
      channel.port1.onmessage = ({data}) => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(data === true);
      };
      active.postMessage('b14-offline-ready', [channel.port2]);
    });
    if (ready) navigator.storage?.persist?.().catch(() => {});
    return ready;
  } catch {
    return false;
  }
}

let planner;
async function loadPlanner() {
  planner ??= import('/plan-edits.mjs').catch(error => {
    planner = null;
    throw error;
  });
  await planner;
}

window.tripMateB14 = Object.freeze({
  read: () => access(null),
  change: update => access(update),
  readyForOffline,
  travelContext: () => {
    try { return localStorage.getItem('tripmate-today'); } catch { return null; }
  },
  rememberTravelContext: value => {
    try { localStorage.setItem('tripmate-today', value); } catch {}
  },
  catalog: async () => {
    const response = await fetch('/catalog.json');
    if (!response.ok) throw new Error('Local catalog unavailable');
    return response.text();
  },
  async applyEditsReady() {
    await loadPlanner();
    const {applyEdits, EditRejected} = await planner;
    return (id, input) => {
      const {meta, plan, changes, places, notes, originCurrent} = JSON.parse(input);
      try {
        return JSON.stringify(applyEdits(id, meta, plan, changes, new Map(places), notes ?? [], originCurrent));
      } catch (error) {
        if (!(error instanceof EditRejected)) throw error;
        return JSON.stringify({error: error.code});
      }
    };
  },
});

if (window.isSecureContext && navigator.serviceWorker && navigator.onLine) {
  navigator.serviceWorker.register('/b14-worker.js', {scope: '/'}).then(readyForOffline).catch(() => {});
}
