import {FieldPath,Filter,type Query,type Firestore,type QueryDocumentSnapshot} from 'firebase-admin/firestore';
import {useListQueries} from './list-reader.ts';

type Ref = {key:string;kind:string;id:string;collectionId?:string};
type Window = {rows:Ref[];until:number};
const windows=new WeakMap<Firestore,Map<string,Window>>();
type Page={rows:QueryDocumentSnapshot[];nextCursor:string|null};

// Only addresses scoped to this actor and collection, never card data,
// titles or permission. Recheck the original range AND each complete tuple.
// The target still goes through resolveSave, including every access check.
export async function savedWindow(db:Firestore,scope:string,query:Query,cursor:string|undefined,
  size:number,load:()=>Promise<Page>){
  const fast=useListQueries(db) && process.env.TRIPMATE_SCROLL_READS!=='off' && size>=6 && size<=30;
  const entries=windows.get(db)??new Map<string,Window>();
  const key=scope+'/'+(cursor??'');
  const now=Date.now();
  const prior=entries.get(key);
  const head=cursor && entries.get(scope+'/');
  // A previous full page can cover a shorter first viewport or a suffix
  // beginning at an actual cursor. Never assume an unobserved tail is empty.
  const at=head && head.until>now ? head.rows.findIndex(r=>r.key===cursor) : -1;
  const candidate=prior && prior.until>now ? prior : head && at>=0 ?
    {rows:head.rows.slice(at+1),until:head.until} : undefined;
  if(fast && candidate){
    const rows=candidate.rows.slice(0,size);
    if(rows.length>=6){
      const last=rows.at(-1)!.key;
      const ordered=query.orderBy(FieldPath.documentId());
      const range=cursor?ordered.startAfter(cursor):ordered;
      const exact=query.where(Filter.or(...rows.map(row=>Filter.and(
        Filter.where(FieldPath.documentId(),'==',row.key),
        Filter.where('kind','==',row.kind),Filter.where('id','==',row.id),
        ...(row.collectionId===undefined?[]:[Filter.where('collectionId','==',row.collectionId)])
      ))));
      try{
        const valid=await db.runTransaction(async tx=>{
          const [count,found,present]=await Promise.all([
            tx.get((rows.length===size?range.endAt(last):range).limit(rows.length+1).count()),
            tx.get(exact.count()),
            // Older libraries can predate collections. Absence of a field
            // must be proven too, not inferred from the previous response.
            rows[0].collectionId===undefined ? tx.get(query.orderBy('collectionId').limit(1).count()) : undefined
          ]);
          return count.data().count===rows.length && found.data().count===rows.length &&
            (!present || present.data().count===0);
        },{readOnly:true});
        if(valid)return {rows,nextCursor:rows.length===size?last:null};
      }catch(error){
        if(!error || typeof error!=='object' || !('code' in error) || ![3,9,12].includes(Number(error.code)))throw error;
      }
    }
  }
  const page=await load();
  const rows=page.rows.map(doc=>{
    const row=doc.data();
    return {key:doc.id,kind:row.kind,id:row.id??doc.id,collectionId:row.collectionId};
  });
  if(fast && rows.length>=6 && rows.every(r=>typeof r.id==='string' && typeof r.kind==='string' &&
     (rows[0].collectionId===undefined?r.collectionId===undefined:typeof r.collectionId==='string'))){
    // A six-row refresh must not replace a verified larger prefix.
    if(!prior || prior.until<=now || rows.length>=prior.rows.length || !page.nextCursor){
      entries.delete(key);
      entries.set(key,{rows,until:now+90_000});
      if(entries.size>96)entries.delete(entries.keys().next().value!);
      windows.set(db,entries);
    }
  }
  return {rows,nextCursor:page.nextCursor};
}
