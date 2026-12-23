import {FieldValue,type Firestore,type Transaction} from 'firebase-admin/firestore';

type Window={startDate?:string|null;endDate?:string|null};
type Stop={date?:string|null};

export function todayIndex(){
  return process.env.TRIPMATE_TODAY_INDEX==='on' && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation' &&
    !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
}

// This private directory is never returned to the browser. The hints only
// nominate IDs. Neither a date match nor an account pointer confers access.
export function tripPointer(id:string,trip?:Window,stops:Stop[]=[]){
  if(!todayIndex() || !trip?.startDate)return {id};
  const fromDay=trip.startDate;
  const throughDay=trip.endDate ?? stops.reduce((day,item)=>item.date && item.date>day?item.date:day,fromDay);
  return {id,fromDay,throughDay};
}

export async function pointerForMember(db:Firestore,tx:Transaction,id:string,trip?:Window){
  if(!todayIndex() || !trip?.startDate || trip.endDate)return tripPointer(id,trip);
  const plan=await tx.get(db.doc('beta2Trips/'+id+'/plans/current'));
  return tripPointer(id,trip,plan.get('activities')??[]);
}

export async function directoryReaders(db:Firestore,tx:Transaction,id:string,owner:string){
  if(!todayIndex())return [];
  const active=await tx.get(db.collection('beta2Trips/'+id+'/grants').where('state','==','ACTIVE').limit(20));
  return [owner,...active.docs.filter(doc=>['EDITOR','COMPANION'].includes(doc.get('role'))).map(doc=>doc.id)];
}

export function refreshPointers(db:Firestore,tx:Transaction,id:string,people:string[],trip?:Window,stops?:Stop[]){
  if(!todayIndex())return;
  const pointer=tripPointer(id,trip,stops);
  for(const uid of new Set(people))writePointer(db,tx,id,uid,pointer);
}

export function writePointer(db:Firestore,tx:Transaction,id:string,uid:string,pointer:ReturnType<typeof tripPointer>){
  const ref=db.doc('beta2Accounts/'+uid+'/trips/'+id);
  if(!todayIndex())return tx.set(ref,{id});
  return tx.set(ref,{id,fromDay:pointer.fromDay??FieldValue.delete(),throughDay:pointer.throughDay??FieldValue.delete()},{merge:true});
}

export async function todayCandidates(db:Firestore,uid:string,day:string){
  // A UTC date can intersect three calendar dates across trip time zones.
  // The web client computes the actual phase in the trip's IANA zone.
  const offset=(days:number)=>new Date(Date.parse(day+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
  const directory=db.collection('beta2Accounts/'+uid+'/trips');
  try{
    // Bound the ordered scans as well as filtering them. Keep ties at the
    // near boundary and skip the full last near day in the next window.
    const first=offset(-1),last=offset(1);
    const bounded=todayIndex() && process.env.TRIPMATE_TODAY_CURSORS!=='off';
    const active=directory.where('throughDay','>=',first).where('fromDay','<=',last)
      .orderBy('throughDay').orderBy('fromDay');
    const upcoming=directory.where('fromDay','>',last).orderBy('fromDay');
    const [near,next]=await Promise.all([
      (bounded?active.startAt(first):active).limit(8).get(),
      (bounded?upcoming.startAfter(last):upcoming).limit(2).get(),
    ]);
    return [...near.docs,...next.docs].map(doc=>doc.id);
  }catch(error){
    // Keep ordinary paging available while a composite index is being built.
    if(error && typeof error==='object' && 'code' in error && error.code===9)return [];
    throw error;
  }
}
