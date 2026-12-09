import {
  collection as webCollection,
  collectionGroup as webCollectionGroup,
  doc as webDoc,
  getDocFromServer as webGetDocFromServer,
  getDocsFromServer as webGetDocsFromServer,
  limit as webLimit,
  query as webQuery,
  runTransaction as webRunTransaction,
  serverTimestamp as webServerTimestamp,
  Timestamp as WebTimestamp,
  where as webWhere,
  writeBatch as webWriteBatch,
} from 'firebase/firestore';

const adminStores = new WeakMap();

export function registerAdminFirestore(db, {FieldValue, Timestamp}) {
  if (!db || typeof db !== 'object' || !FieldValue || !Timestamp) {
    throw new TypeError('Admin Firestore requires its timestamp primitives.');
  }
  adminStores.set(db, {FieldValue, Timestamp});
  return db;
}

export function isAdminFirestore(value) {
  if (!value || typeof value !== 'object') return false;
  if (adminStores.has(value)) return true;
  return Boolean(value.firestore && adminStores.has(value.firestore));
}

function adminStore(value) {
  if (!value || typeof value !== 'object') return null;
  if (adminStores.has(value)) return {db: value, primitives: adminStores.get(value)};
  const db = value.firestore;
  if (db && adminStores.has(db)) return {db, primitives: adminStores.get(db)};
  return null;
}

function pathFrom(base, parts) {
  const prefix = typeof base === 'string' ? base : base?.path;
  const values = [prefix, ...parts].filter(value => value !== undefined && value !== null)
    .map(value => String(value).replace(/^\/+|\/+$/g, '')).filter(Boolean);
  return values.join('/');
}

export function doc(base, ...parts) {
  const admin = adminStore(base);
  if (!admin) return webDoc(base, ...parts);
  return admin.db.doc(pathFrom(admin.db === base ? '' : base, parts));
}

export function collection(base, ...parts) {
  const admin = adminStore(base);
  if (!admin) return webCollection(base, ...parts);
  return admin.db.collection(pathFrom(admin.db === base ? '' : base, parts));
}

export function collectionGroup(db, name) {
  const admin = adminStore(db);
  return admin ? admin.db.collectionGroup(name) : webCollectionGroup(db, name);
}

const isAdminQuery = value => Boolean(adminStore(value));
const constraints = new WeakMap();

function constraint(web, apply) {
  const value = {};
  constraints.set(value, {web, apply});
  return value;
}

export function where(field, operator, value) {
  return constraint(webWhere(field, operator, value), query => query.where(field, operator, value));
}

export function limit(count) {
  return constraint(webLimit(count), query => query.limit(count));
}

export function query(base, ...parts) {
  if (!isAdminQuery(base)) return webQuery(base, ...parts.map(part => constraints.get(part)?.web ?? part));
  return parts.reduce((current, part) => constraints.get(part)?.apply(current) ?? current, base);
}

export function runTransaction(db, update, options) {
  const admin = adminStore(db);
  if (!admin) return webRunTransaction(db, update, options);
  return admin.db.runTransaction(transaction => update(adminTransaction(transaction)), options);
}

function adminTransaction(transaction) {
  const adapter = {
    async get(reference) {
      const snapshot = await transaction.get(reference);
      return {
        exists: () => snapshot.exists,
        data: () => snapshot.data(),
        get: field => snapshot.get(field),
        id: snapshot.id,
        ref: snapshot.ref,
      };
    },
    set(reference, ...values) {
      transaction.set(reference, ...values);
      return adapter;
    },
    update(reference, ...values) {
      transaction.update(reference, ...values);
      return adapter;
    },
    delete(reference) {
      transaction.delete(reference);
      return adapter;
    },
  };
  return adapter;
}

export function serverTimestamp(db) {
  const admin = adminStore(db);
  return admin ? admin.primitives.FieldValue.serverTimestamp() : webServerTimestamp();
}

export function timestampFromMillis(db, millis) {
  const admin = adminStore(db);
  return admin ? admin.primitives.Timestamp.fromMillis(millis) : WebTimestamp.fromMillis(millis);
}

export function getDocFromServer(reference) {
  return adminStore(reference) ? reference.get() : webGetDocFromServer(reference);
}

export function getDocsFromServer(reference) {
  return adminStore(reference) ? reference.get() : webGetDocsFromServer(reference);
}

export function writeBatch(db) {
  const admin = adminStore(db);
  return admin ? admin.db.batch() : webWriteBatch(db);
}
