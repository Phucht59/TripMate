import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {runtimeProject} from '../lib/federation.mjs';
import {hostedPlanning} from './trip-access.ts';

// Hosting and local QA use distinct flags. A browser build variable must
// never turn on a production write path or relax a trip permission check.
export function companionEnabled(){
  if(process.env.VERCEL || process.env.TRIPMATE_ENV==='production' || process.env.VERCEL_ENV){
    if(process.env.TRIPMATE_COMPANION!=='on' || !hostedPlanning() || process.env.VERCEL!=='1')return false;
    try{return runtimeProject()==='tripmate-518b6'}catch{return false}
  }
  return process.env.VITE_TRIPMATE_COMPANION==='on' &&
    process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' && usesFirebaseEmulators();
}
