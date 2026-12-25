// Explicit maintenance of the isolated preview. Never load any production credentials.
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {backfill} from '../../services/api/src/disc/worker.ts';
import {isolated} from '../../services/api/src/disc/outbox.ts';
import {retire} from '../../services/api/src/disc/reconcile.ts';
import {sweep} from '../../services/api/src/disc/feedback.ts';

if(!isolated() || process.env.VERCEL || process.env.TRIPMATE_ENV)throw new Error('Local preview only');
const args=process.argv.slice(2),[pool,epoch]=args;
const expiry=pool==='expiry';
const windows=Number(epoch??1);
if(expiry && (args.length>2 || !Number.isSafeInteger(windows) || windows<1 || windows>32))
  throw new RangeError('Use expiry [1..32]');
if(!expiry && (args.length!==2 || !['items','jobs','post','guide'].includes(pool) || !/^\d+$/.test(epoch)))
  throw new Error('Use expiry [windows] or items|jobs|post|guide <epoch>');
const {db}=getFirebaseAdmin();
try{
  if(expiry){
    const now=Date.now();
    for(let i=0;i<windows;i++){
      const result=await sweep(db,now);
      console.log(JSON.stringify(result));
      if(!result.more)break;
    }
  }else{
    const result=['post','guide'].includes(pool)?await backfill(db,pool,10,Number(epoch)):await retire(db,pool,Number(epoch));
    console.log(JSON.stringify(result));
  }
}finally{await db.terminate()}
