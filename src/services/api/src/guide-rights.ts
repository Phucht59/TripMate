import type {DocumentData} from 'firebase-admin/firestore';

// Editorial covers require an unexpired licence. A missing deadline never grants rights.
export function expiredGuideRights(row:DocumentData,now=Date.now()){
  return !!row.editorialCode && !(row.coverExpires>now);
}
