import {FieldPath,FieldValue,type Firestore,type Transaction} from 'firebase-admin/firestore';
import {pageReader,type PageReader} from './page-reader.ts';
import {activeTripGrants,resolveTripAccess,scheduleThroughDay} from './trip-access.ts';

type Window={startDate?:string|null;endDate?:string|null};
type Stop={date?:string|null};

export function todayIndex(){
  return process.env.TRIPMATE_TODAY_INDEX!=='off';
}

// This private directory is never returned to the browser. The hints only
// nominate IDs. Neither a date match nor an account pointer confers access.
export function tripPointer(id:string,trip?:Window,stops:Stop[]=[]){
  if(!todayIndex() || !trip?.startDate)return {id};
  const fromDay=trip.startDate;
  const throughDay=trip.endDate ?? stops.reduce((day,item)=>item.date && item.date>day?item.date:day,fromDay);
  return {id,fromDay,throughDay};
}

export async function pointerForMember(db:Firestore,reader:Pick<PageReader,'get'>,id:string,trip?:Window){
  if(!todayIndex() || !trip?.startDate || trip.endDate)return tripPointer(id,trip);
  const throughDay=scheduleThroughDay(trip);
  if(throughDay)return {id,fromDay:trip.startDate,throughDay};
  const plan=await reader.get(db.doc('beta2Trips/'+id+'/plans/current'));
  return tripPointer(id,trip,plan.get('activities')??[]);
}

export function directoryReaders(owner:string,active:Awaited<ReturnType<typeof activeTripGrants>>){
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
    if(error && typeof error==='object' && 'code' in error && error.code===9){
      const rows=await directory.orderBy('throughDay').startAt(offset(-1)).limit(24).get();
      return rows.docs.filter(d=>d.get('fromDay')<=offset(1)).slice(0,8).map(d=>d.id);
    }
    throw error;
  }
}

// Only accounts with more than one page need to repair pre-index entries.
// Advance a private cursor atomically with the repaired hints. Concurrent
// requests cannot restore old dates after a schedule or membership change.
export async function indexLegacyCalendar(db:Firestore,uid:string){
  const account=db.doc('beta2Accounts/'+uid);
  const progress=account.collection('maintenance').doc('trip-calendar-v1');
  const batch=36;
  return db.runTransaction(async tx=>{
    const state=await tx.get(progress);
    if(state.get('complete'))return false;
    const cursor=state.get('after');
    const directory=account.collection('trips').orderBy(FieldPath.documentId());
    const rows=await tx.get((cursor?directory.startAfter(cursor):directory).limit(batch));
    const reader=pageReader(tx);
    const updates=await Promise.all(rows.docs.map(async row=>{
      if(row.get('fromDay') && row.get('throughDay'))return;
      // An undated trip cannot contribute a hint. Reuse this snapshot in
      // resolveTripAccess before ever writing a pointer for a dated trip.
      if(!(await reader.get(db.doc('beta2Trips/'+row.id))).get('startDate'))return;
      const access=await resolveTripAccess(db,reader,uid,row.id);
      if(!access || access.role==='VIEWER'||!access.trip.startDate)return;
      return pointerForMember(db,reader,row.id,access.trip);
    }));
    for(const hint of updates)if(hint)writePointer(db,tx,hint.id,uid,hint);
    const more=rows.size===batch;
    tx.set(progress,more?{after:rows.docs.at(-1)!.id}:{complete:true});
    return updates.some(Boolean);
  });
}
