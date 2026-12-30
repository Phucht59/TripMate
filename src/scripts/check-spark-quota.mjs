import { readFile } from 'node:fs/promises';

const limits = {
  firestoreReadsToday: 50000,
  firestoreWritesToday: 20000,
  firestoreDeletesToday: 20000,
  firestoreStorageBytes: 1024 ** 3,
  hostingTransferBytesThisMonth: 10 * 1000 ** 3,
  resendSentToday: 100,
  resendSentThisMonth: 3000,
};

// Pacific dates are not UTC dates. Resolve midnight on both daylight
// saving transition days without assuming a fixed UTC offset.
function pacificStart(now) {
  const formatter = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles'});
  const day = formatter.format(now);
  const utc = Date.parse(day+'T00:00:00Z');
  for (const offset of [7,8]) {
    const start = utc+offset*3600000;
    if (formatter.format(start)===day && formatter.format(start-1)!==day) return new Date(start);
  }
  throw Error('Cannot resolve Pacific midnight');
}

// Read only aggregate Google Cloud Monitoring data. Never use production
// Firestore documents to probe the remaining quota. Metric delivery can lag.
async function liveFirestore() {
  const {createRequire}=await import('node:module');
  const tools=createRequire(new URL('../firebase/package.json',import.meta.url));
  const project='tripmate-518b6';
  const auth=tools('firebase-tools/lib/auth.js');
  await tools('firebase-tools/lib/requireAuth.js').requireAuth({...auth.getGlobalDefaultAccount(),project});
  const {Client}=tools('firebase-tools/lib/apiv2.js');
  const client=new Client({urlPrefix:'https://monitoring.googleapis.com'});
  const path='/v3/projects/'+project+'/timeSeries';
  const end=new Date(),start=pacificStart(end);
  console.log('Monitoring estimates',project,start.toISOString(),end.toISOString());
  const estimates={};
  // These counters are DELTA samples. A one-hour ALIGN_SUM ending now can
  // reach behind Pacific midnight and count part of yesterday's usage.
  for (const [key,metric] of [['firestoreReadsToday','read'],['firestoreWritesToday','write'],['firestoreDeletesToday','delete']]) {
    const {body}=await client.request({path,method:'GET',queryParams:{
      filter:'metric.type="firestore.googleapis.com/document/'+metric+'_count"',
      'interval.startTime':start.toISOString(),'interval.endTime':end.toISOString()
    },skipLog:{resBody:true}});
    if(body.nextPageToken || body.executionErrors?.length)throw Error('Incomplete Monitoring series');
    const points=body.timeSeries?.flatMap(row=>{
      if(row.metricKind!=='DELTA')throw Error('Expected a delta counter');
      return row.points;
    })??[];
    if(!points.length){
      if(metric==='read')throw Error('Read estimates are not available yet.');
      console.log(key,'no points');
      continue;
    }
    estimates[key]=points.reduce((n,p)=>{
      const count=Number(p.value.int64Value);
      if(!(Date.parse(p.interval.startTime)>=start.getTime() && Date.parse(p.interval.endTime)<=end.getTime()) ||
          !Number.isSafeInteger(count) || count<0)throw Error('Unexpected daily counter sample');
      return n+count;
    },0);
    console.log(key,estimates[key]);
    if(metric==='read'){
      // Only fixed metric labels. A missing lookup is already included in
      // the total, never add it to the quota counter a second time.
      const types={LOOKUP:0,NOT_FOUND:0,QUERY:0,OTHER:0};
      for(const row of body.timeSeries){
        const type=row.metric?.labels?.type;
        const label=Object.hasOwn(types,type)?type:'OTHER';
        for(const point of row.points)types[label]+=Number(point.value.int64Value);
      }
      console.log('Read breakdown',JSON.stringify(types));
      console.log('Estimated reads remaining',Math.max(0,limits.firestoreReadsToday-estimates[key]));
    }
  }
  return estimates;
}

const file = process.argv[2];
if (!file) throw new Error('Provide a JSON file with the current provider usage counters.');
const live=file==='--live-firestore';
const sample = live?await liveFirestore():JSON.parse(await readFile(file, 'utf8'));
let warn = false;
for (const [metric, limit] of Object.entries(limits)) {
  if(live && !(metric in sample))continue;
  const usage = sample[metric];
  if (typeof usage !== 'number' || !Number.isFinite(usage) || usage < 0) {
    throw new Error(`Provide a non-negative counter for ${metric}.`);
  }
  if (usage / limit >= 0.7) {
    warn = true;
    console.warn(`${metric} is at ${(100 * usage / limit).toFixed(1)}% of the free quota.`);
  }
}
process.exitCode = warn ? 2 : 0;
