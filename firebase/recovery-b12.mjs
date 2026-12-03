import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';
import { dirname, join } from 'node:path';
import { link, mkdir, mkdtemp, open, rmdir, statfs, unlink } from 'node:fs/promises';
import { editDigest } from './plan-b06.mjs';
import { environment } from './recovery-snapshot-b12.mjs';

const schema = 1;
const hour = 3600000;
const maxBytes = 2 * 1024 * 1024;
const admitted = ['members','profiles','trips','posts','places','operations','suppression'];
const uid = /^[a-zA-Z0-9_-]{1,128}$/;
const key = /^[a-zA-Z0-9]{20}$/;
const slug = /^[a-z0-9][a-z0-9-]{0,47}$/;
const digestPattern = /^[0-9a-f]{64}$/;
const keep = (row, keys) => Object.fromEntries(keys.filter(key => Object.hasOwn(row,key)).map(key => [key,row[key]]));
const alive = row => ['OPEN','CLOSED'].includes(row?.state);
const age = (now, value) => now - Date.parse(value);
const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const emptyInventory = () => Object.fromEntries(admitted.map(group => [group,Object.create(null)]));

// Live source documents may include fields useful in Explore that have no
// independent backup permission. Only these portable reference fields enter.
function backupPlace(row, catalog) {
  if (!catalog.sources?.[row.sourceId] || typeof row.name !== 'string') return null;
  const result = keep(row,['name','category','destinationId','observedOn','freshness','sourceId']);
  if (catalog.synthetic === true && catalog.sources[row.sourceId].preparedPlaceFields?.includes('address') &&
      typeof row.address === 'string') result.address = row.address;
  return result;
}

function cleanPlan(row, id) {
  if (row?.tripId !== id || ![1,2].includes(row.schema) || !Array.isArray(row.days) ||
      row.days.length < 1 || row.days.length > 7 || row.days.some(day =>
        typeof day.label !== 'string' || !Array.isArray(day.stops) || day.stops.length > 24) ||
      (row.unscheduled && (!Array.isArray(row.unscheduled) || row.unscheduled.length > 48))) {
    throw new Error('Invalid plan or revision');
  }
  const item = value => keep(value,['id','title','placeId','mode','minute','duration','anchorDay',
    'anchorZone','instant','displayMinute','checkStart']);
  return {
    ...keep(row,['schema','tripId','revision','used']),
    days:row.days.map(day => ({...keep(day,['id','label']),stops:day.stops.map(item)})),
    ...(row.unscheduled ? {unscheduled:row.unscheduled.map(item)} : {}),
  };
}

export function scanSensitive(value) {
  if (Array.isArray(value)) return value.forEach(scanSensitive);
  if (typeof value === 'string') {
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.|\b(?:[\w.+-]+)@(?:[\w-]+\.)+[a-z]{2,}\b|TripMateFixtureOnly-|\b(?:password|secret|token)\s*[:=]/i.test(value)) {
      throw new Error('Credential or personal payload marker');
    }
  } else if (value && typeof value === 'object') {
    for (const [name, data] of Object.entries(value)) {
      if (/^(email|password|refreshToken|accessToken|privateKey|deviceKey|privateNotes?|imagePath)$/i.test(name)) {
        throw new Error('Non-admitted private field');
      }
      scanSensitive(data);
    }
  }
}

function inventory(rows) {
  return Object.fromEntries(admitted.map(group => [group, Object.keys(rows[group]).length]));
}

function packet(kind, capturedAt, payload) {
  const body = {schema,environment,kind,capturedAt,payload};
  return {...body,digest:editDigest(body)};
}

export function projectBackup(snapshot, clock = Date.now) {
  const {rows,capturedAt,readTime} = snapshot;
  const catalog = rows.get('catalog/current');
  if (!catalog || !slug.test(catalog.releaseId) || !digestPattern.test(catalog.digest) || !catalog.sources) {
    throw new Error('Current catalog policy is unavailable');
  }
  const out = emptyInventory();
  for (const [path,row] of rows) {
    const [root,id,group,leaf] = path.split('/');
    if (root === 'members' && uid.test(id)) {
      out.members[id] = {enabled:row.enabled === true && !['disabled','disabling'].includes(row.status), profileId:row.profileId};
    } else if (root === 'tripMeta' && key.test(id)) {
      if (!alive(row)) out.suppression[`trip:${id}`] = true;
    } else if (root === 'posts' && slug.test(id) && !group && row.status !== 'published') {
      out.suppression[`post:${id}`] = true;
    } else if (root === 'tripGrants' && key.test(id) && group === 'recipients' && uid.test(leaf)) {
      if (row.state !== 'ACTIVE' || (row.expiresAt && Date.parse(row.expiresAt) <= clock())) {
        out.suppression[`grant:${id}:${leaf}`] = true;
      }
    } else if (root === 'users' && uid.test(id) && group === 'retiredOperations' && key.test(leaf) && row.retired === true) {
      out.suppression[`op:${id}:${leaf}`] = true;
    }
  }
  for (const [path,row] of rows) {
    const [root,id,group,leaf] = path.split('/');
    if (root === 'profiles' && slug.test(id) && row.status === 'active' && row.releaseId === catalog.releaseId) {
      out.profiles[id] = keep(row,['name','bio']);
    } else if (root === 'tripMeta' && key.test(id) && alive(row) && out.members[row.ownerId]?.enabled) {
      const plan = cleanPlan(rows.get(`tripPlans/${id}`),id);
      if (plan.revision !== row.planRevision) throw new Error('Mixed plan revisions');
      out.trips[id] = {meta:keep(row,['ownerId','title','description','state','revision','planRevision','destinationId',
        'destinationName','zone','startDay','createdAt','updatedAt']),plan};
    } else if (root === 'posts' && slug.test(id) && !group && row.status === 'published' &&
      row.audience === 'members' && row.releaseId === catalog.releaseId && rows.get(`profiles/${row.authorId}`)?.status === 'active') {
      const content = rows.get(`posts/${id}/versions/${row.version}`);
      if (!content) throw new Error('Published post version missing');
      out.posts[id] = {header:keep(row,['authorId','title','version','releaseId','publishedAt','synthetic']),
        content:keep(content,['title','body'])};
    } else if (root === 'catalogReleases' && id === catalog.releaseId && group === 'places' && slug.test(leaf)) {
      const reference = backupPlace(row,catalog);
      if (reference) out.places[leaf] = reference;
    }
  }
  for (const [path,row] of rows) {
    const [root,actor,group,id] = path.split('/');
    const committed = Date.parse(row.committedAt);
    if (root === 'users' && uid.test(actor) && group === 'tripOperations' && key.test(id) &&
      out.trips[row.targetId]?.meta.ownerId === actor && Number.isFinite(committed) && clock()-committed < 24*hour) {
      out.operations[`${actor}/${id}`] = keep(row,['targetId','kind','revision','digest','committedAt']);
    }
  }
  scanSensitive(out);
  const manifest = {counts:inventory(out),readTime,referenceDigest:editDigest(Object.entries(out.trips).sort()),
    catalog:keep(catalog,['releaseId','digest','synthetic']),scope:'fixture-only'};
  return packet('backup',capturedAt,{manifest,rows:out});
}

export function currentPolicy(snapshot, clock = Date.now) {
  const {capturedAt,payload:{manifest,rows}} = projectBackup(snapshot,clock);
  return packet('policy',capturedAt,{
    catalog:manifest.catalog,
    members:Object.fromEntries(Object.entries(rows.members).filter(([,row]) => row.enabled)
      .map(([id,row]) => [id,row.profileId])),
    profiles:Object.fromEntries(Object.entries(rows.profiles).map(([id,row]) => [id,editDigest(row)])),
    trips:Object.fromEntries(Object.entries(rows.trips).map(([id,{meta}]) =>
      [id,keep(meta,['ownerId','state','revision'])])),
    posts:Object.fromEntries(Object.entries(rows.posts).map(([id,post]) => [id,editDigest(post)])),
    places:Object.fromEntries(Object.entries(rows.places).map(([id,row]) => [id,Object.fromEntries(
      Object.entries(row).map(([key,value]) => [key,editDigest(value)]))])),
    suppression:rows.suppression,
  });
}

function verifyPacket(value, kind) {
  const {digest,...body} = value ?? {};
  if (body.schema !== schema || body.environment !== environment || body.kind !== kind ||
      !validDate(body.capturedAt) || typeof digest !== 'string' || editDigest(body) !== digest) {
    throw new Error('Incompatible or corrupt recovery record');
  }
  return body.payload;
}

function validateInventory(backup) {
  const payload = verifyPacket(backup,'backup');
  const {manifest,rows} = payload;
  if (manifest.scope !== 'fixture-only' || editDigest(inventory(rows)) !== editDigest(manifest.counts) ||
      editDigest(Object.entries(rows.trips).sort()) !== manifest.referenceDigest ||
      Object.keys(rows).sort().join(',') !== admitted.toSorted().join(',')) throw new Error('Backup inventory mismatch');
  for (const [id,{meta,plan}] of Object.entries(rows.trips)) {
    const owner = rows.members[meta.ownerId];
    if (!key.test(id) || !owner?.enabled || !alive(meta) || !Number.isInteger(meta.revision) ||
        meta.revision < 1 || (meta.planRevision ?? 1) > meta.revision || plan.revision !== meta.planRevision) {
      throw new Error('Invalid owner or revision in backup');
    }
    cleanPlan(plan,id);
  }
  scanSensitive(rows);
  return payload;
}

export function reconcile(backup, policy, expectedPolicy, clock = Date.now) {
  if (!digestPattern.test(expectedPolicy ?? '') || policy?.digest !== expectedPolicy) {
    throw new Error('Current independent policy proof missing or mismatched');
  }
  const current = verifyPacket(policy,'policy');
  const {manifest,rows} = validateInventory(backup);
  const now = clock();
  if (!current.catalog || age(now,policy.capturedAt) < -60000 || age(now,policy.capturedAt) > hour ||
      Date.parse(policy.capturedAt) < Date.parse(backup.capturedAt) || age(now,backup.capturedAt) > 7*24*hour) {
    throw new Error('Policy cutoff or fixture backup retention rejected');
  }
  const filtered = emptyInventory();
  for (const [id,row] of Object.entries(rows.members)) {
    if (row.enabled && current.members[id] === row.profileId) filtered.members[id] = row;
  }
  for (const [id,row] of Object.entries(rows.profiles)) {
    if (current.profiles[id] === editDigest(row)) filtered.profiles[id] = row;
  }
  // Positive current authority gates every retained aggregate. Older requests,
  // prior grants, credentials and cached device scopes never enter a candidate.
  for (const [id,row] of Object.entries(rows.trips)) {
    const allowed = current.trips[id];
    if (filtered.members[row.meta.ownerId] && allowed?.ownerId === row.meta.ownerId &&
      allowed.state === row.meta.state && allowed.revision >= row.meta.revision && !current.suppression[`trip:${id}`]) {
      filtered.trips[id] = row;
    }
  }
  for (const [id,row] of Object.entries(rows.posts)) {
    if (current.posts[id] === editDigest(row) && !current.suppression[`post:${id}`]) filtered.posts[id] = row;
  }
  for (const [id,row] of Object.entries(rows.places)) {
    if (!current.places[id]) continue;
    const kept = Object.fromEntries(Object.entries(row).filter(([field,value]) =>
      current.places[id]?.[field] === editDigest(value)));
    if (kept.name && kept.sourceId) filtered.places[id] = kept;
  }
  filtered.suppression = {...rows.suppression,...current.suppression};
  const report = {before:manifest.counts,after:inventory(filtered),catalog:current.catalog,
    observedSnapshotGapMs:Date.parse(policy.capturedAt)-Date.parse(backup.capturedAt),
    survivorRevisionGap:Object.entries(filtered.trips).reduce((sum,[id,{meta}]) =>
      sum+current.trips[id].revision-meta.revision,0), policyDigest:expectedPolicy, serving:false};
  return packet('candidate',new Date(now).toISOString(),{report,rows:filtered});
}

export function requireFreshAuthority(pinned, fresh) {
  if (editDigest(verifyPacket(pinned,'policy')) !== editDigest(verifyPacket(fresh,'policy'))) {
    throw new Error('Pinned policy was rolled back or current authority changed');
  }
}

const aad = Buffer.from('TripMate B12 fixture archive v1');
export function seal(document, key) {
  if (key.length !== 32) throw new Error('Recovery key must be 256 bits');
  const plaintext = Buffer.from(JSON.stringify(document));
  if (plaintext.length > maxBytes) throw new Error('Fixture archive exceeds byte cap');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm',key,iv).setAAD(aad);
  return Buffer.concat([aad,iv,cipher.update(plaintext),cipher.final(),cipher.getAuthTag()]);
}

export function unseal(bytes,key) {
  if (key.length !== 32 || bytes.length < aad.length+29 || bytes.length > maxBytes+aad.length+28 ||
      !timingSafeEqual(bytes.subarray(0,aad.length),aad)) throw new Error('Incompatible fixture archive');
  const iv = bytes.subarray(aad.length,aad.length+12);
  const decipher = createDecipheriv('aes-256-gcm',key,iv).setAAD(aad).setAuthTag(bytes.subarray(-16));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(aad.length+12,-16)),decipher.final()]));
}

export async function writeArchive(path, bytes, {space = statfs, publish = link} = {}) {
  const folder = dirname(path);
  await mkdir(folder,{recursive:true,mode:0o700});
  const disk = await space(folder);
  const reserve = Math.max(10*1024**3,.15*disk.blocks*disk.bsize);
  if (disk.bavail*disk.bsize < reserve+2*bytes.length) throw new Error('Insufficient disk reserve');
  const temporaryFolder = await mkdtemp(join(folder,'.recovery-'));
  const temporary = join(temporaryFolder,'sealed');
  try {
    const handle = await open(temporary,'wx',0o600);
    try { await handle.writeFile(bytes); await handle.sync(); } finally { await handle.close(); }
    await publish(temporary,path);
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(temporaryFolder);
  }
}
