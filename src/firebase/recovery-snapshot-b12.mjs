import { checkPublishingEnvironment } from './publish-b09.mjs';

export const environment = 'demo-tripmate-foundation';
const root = `/v1/projects/${environment}/databases/(default)/documents`;
const cap = 240;
const groups = ['members','tripMeta','tripPlans','posts','profiles','catalog','places','destinations',
  'guides','versions','bookmarks','tripOperations','retiredOperations','tripGrants','recipients','catalogEligibility'];

function plain(value) {
  const [kind, item] = Object.entries(value)[0] ?? [];
  switch (kind) {
    case 'nullValue': return null;
    case 'integerValue': {
      const n = Number(item);
      if (!Number.isSafeInteger(n)) throw new Error('Out-of-range fixture integer');
      return n;
    }
    case 'doubleValue': case 'stringValue': case 'timestampValue': case 'booleanValue': return item;
    case 'arrayValue': return (item.values ?? []).map(plain);
    case 'mapValue': return fields(item.fields);
    default: throw new Error('Unsupported application field type');
  }
}
const fields = (row = {}) => Object.fromEntries(Object.entries(row).map(([key,value]) => [key,plain(value)]));

async function request(endpoint, body) {
  const response = await fetch('http://127.0.0.1:8080' + root + endpoint, {
    method:'POST', body:JSON.stringify(body), redirect:'error',
    headers:{'Content-Type':'application/json', Authorization:'Bearer owner'},
    signal:AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Emulator snapshot request rejected (${response.status})`);
  let length = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    length += chunk.byteLength;
    if (length > 2 * 1024 * 1024) throw new Error('Snapshot query exceeds byte cap');
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks,length).toString('utf8'));
}

export async function readSnapshot(clock = Date.now) {
  checkPublishingEnvironment();
  const {transaction} = await request(':beginTransaction',{options:{readOnly:{}}});
  if (typeof transaction !== 'string' || transaction.length === 0) throw new Error('No consistent snapshot token');
  const rows = new Map();
  try {
    let at;
    for (const collectionId of groups) {
      const queried = await request(':runQuery',{transaction,structuredQuery:{
        from:[{collectionId,allDescendants:true}],limit:cap+1,
      }});
      if (!Array.isArray(queried) || queried.some(row => row.error)) throw new Error('Malformed snapshot collection');
      const documents = queried.filter(row => row.document);
      if (documents.length > cap) throw new Error(`Snapshot collection exceeds cap (${collectionId})`);
      at ??= queried.find(row => row.readTime)?.readTime;
      for (const {document} of documents) {
        const prefix = `projects/${environment}/databases/(default)/documents/`;
        if (!document.name.startsWith(prefix)) throw new Error('Snapshot project mismatch');
        rows.set(document.name.slice(prefix.length),fields(document.fields));
      }
    }
    if (!at || !Number.isFinite(Date.parse(at))) throw new Error('Snapshot timestamp unavailable');
    return {capturedAt: new Date(clock()).toISOString(), readTime:at, rows};
  } finally {
    await request(':rollback',{transaction});
  }
}
