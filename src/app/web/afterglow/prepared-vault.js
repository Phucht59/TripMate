const databaseName = 'tripmate-afterglow-prepared';
const storeName = 'vaults';
const maxPackageBytes = 256 * 1024;
const maxDownloads = 6;
const iterations = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function fail(code) {
  throw new Error(code);
}

function installation() {
  return {
    id: crypto.randomUUID(),
    revision: crypto.randomUUID(),
    salt: crypto.getRandomValues(new Uint8Array(16)),
    grant: null,
    downloads: [],
  };
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

// A readwrite transaction applies a synchronous mutation after reading the slot.
// Network authority checks run before the compare-and-swap, outside IndexedDB.
function transaction(db, environment, mode, apply) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let value;
    let failure;
    tx.oncomplete = () => resolve(value);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('storage'));
    const read = store.get(environment);
    read.onsuccess = () => {
      try {
        value = apply(read.result, store);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

function isEnvelope(bytes, limit) {
  return bytes instanceof Uint8Array && bytes.length >= 28 && bytes.length <= limit;
}

function sameBytes(left, right) {
  return left instanceof Uint8Array && right instanceof Uint8Array &&
    left.length === right.length && left.every((byte, index) => byte === right[index]);
}

export async function openPreparedVault(environment) {
  if (!isSecureContext || typeof environment !== 'string' || !environment || environment.length > 120) {
    fail('unavailable');
  }
  const db = await openDatabase();
  const bus = new BroadcastChannel(databaseName);
  let current;
  try {
    current = await transaction(db, environment, 'readwrite', (existing, store) => {
      if (existing) return existing;
      const created = installation();
      store.add(created, environment);
      return created;
    });
  } catch (error) {
    bus.close();
    db.close();
    throw error;
  }
  let key;
  let generation = 0;
  let onInvalidation;

  function lock() {
    generation++;
    key = undefined;
  }

  bus.onmessage = ({ data }) => {
    if (data?.environment === environment && data?.previous === current.id) {
      lock();
      onInvalidation?.();
    }
  };

  function checkInstallation(stored) {
    if (stored?.id !== current.id || !sameBytes(stored.salt, current.salt)) {
      lock();
      fail('restricted');
    }
    if (!Array.isArray(stored.downloads) || typeof stored.revision !== 'string') fail('invalid');
    return stored;
  }

  function read() {
    return transaction(db, environment, 'readonly', checkInstallation);
  }

  function mutate(change) {
    return transaction(db, environment, 'readwrite', (record, store) => {
      const stored = checkInstallation(record);
      if (change(stored) === false) return;
      stored.revision = crypto.randomUUID();
      store.put(stored, environment);
    });
  }

  function cipher(purpose, iv) {
    if (typeof purpose !== 'string' || !purpose || purpose.length > 128) fail('invalid');
    return {
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(JSON.stringify([1, environment, current.id, purpose])),
    };
  }

  async function decrypt(purpose, payload, unlocked) {
    if (!isEnvelope(payload, maxPackageBytes + 64)) fail('invalid');
    const result = await crypto.subtle.decrypt(cipher(purpose, payload.subarray(0, 12)), unlocked, payload.subarray(12));
    return decoder.decode(result);
  }

  function requireKey() {
    if (!key) fail('locked');
    return key;
  }

  function requireGrant(stored, tag) {
    if (stored.grant?.tag !== tag) fail('restricted');
  }

  return {
    get id() { return current.id; },
    set onInvalidation(callback) { onInvalidation = callback; },

    async freeBytes() {
      const { quota = 0, usage = 0 } = await navigator.storage.estimate();
      return Math.max(0, Math.floor(quota - usage));
    },

    async snapshot() {
      const stored = await read();
      return { revision: stored.revision, grant: stored.grant, downloads: stored.downloads };
    },

    async unlock(passphrase) {
      lock();
      const attempt = generation;
      if (typeof passphrase !== 'string' || passphrase.length < 14 || passphrase.length > 256) fail('passphrase');
      const record = await read();
      const bytes = encoder.encode(passphrase);
      let material;
      try {
        material = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
      } finally {
        bytes.fill(0);
      }
      const derived = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: record.salt, iterations, hash: 'SHA-256' },
        material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
      );
      if (record.grant !== null) {
        try {
          await decrypt(`${record.grant.tag}/grant`, record.grant.bytes, derived);
        } catch (_) {
          fail('passphrase');
        }
      }
      const latest = await read();
      if (latest.revision !== record.revision || attempt !== generation) fail('changed');
      key = derived;
    },

    lock,

    async seal(purpose, plaintext) {
      const unlocked = requireKey();
      const bytes = encoder.encode(plaintext);
      if (bytes.length > maxPackageBytes) fail('limit');
      const iv = crypto.getRandomValues(new Uint8Array(12));
      let result;
      try {
        result = await crypto.subtle.encrypt(cipher(purpose, iv), unlocked, bytes);
      } finally {
        bytes.fill(0);
      }
      if (unlocked !== key) fail('locked');
      const payload = new Uint8Array(iv.length + result.byteLength);
      payload.set(iv);
      payload.set(new Uint8Array(result), iv.length);
      return payload;
    },

    async unseal(purpose, payload) {
      const unlocked = requireKey();
      const value = await decrypt(purpose, payload, unlocked);
      if (unlocked !== key) fail('locked');
      return value;
    },

    async promote(revision, id, tag, grant, sealed) {
      const unlocked = requireKey();
      if (!/^[A-Za-z0-9]{20}$/.test(id) || !/^[a-f0-9]{64}$/.test(tag) ||
          !isEnvelope(grant, 2048) || !isEnvelope(sealed, maxPackageBytes + 64)) fail('invalid');
      const currentSnapshot = await read();
      if (currentSnapshot.revision !== revision) fail('changed');
      if (currentSnapshot.grant !== null) {
        requireGrant(currentSnapshot, tag);
        try {
          await decrypt(`${tag}/grant`, currentSnapshot.grant.bytes, unlocked);
        } catch (_) {
          fail('changed');
        }
      }
      await mutate(stored => {
        if (unlocked !== key) fail('locked');
        if (stored.grant !== null) requireGrant(stored, tag);
        if (stored.revision !== revision) fail('changed');
        const downloads = stored.downloads.filter(row => row.id !== id);
        if (downloads.length >= maxDownloads) fail('limit');
        stored.grant = { tag, bytes: grant };
        stored.downloads = [...downloads, { id, status: 0, bytes: sealed }];
      });
    },

    mark(tag, id, expected, status) {
      if (![0, 1, 2].includes(status)) fail('invalid');
      return mutate(stored => {
        requireGrant(stored, tag);
        const entry = stored.downloads.find(row => row.id === id);
        if (!entry || !sameBytes(entry.bytes, expected)) return false;
        entry.status = status;
        if (status === 2) entry.bytes = null;
      });
    },

    remove(tag, id) {
      return mutate(stored => {
        requireGrant(stored, tag);
        stored.downloads = stored.downloads.filter(row => row.id !== id);
      });
    },

    async clear() {
      lock();
      const previous = current.id;
      current = await transaction(db, environment, 'readwrite', (record, store) => {
        checkInstallation(record);
        const next = installation();
        store.put(next, environment);
        return next;
      });
      bus.postMessage({ environment, previous });
    },

    close() {
      lock();
      bus.close();
      db.close();
    },
  };
}
