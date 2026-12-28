import {useSession} from './session';

export type RoadStop={title:string;date:string;time?:string;location?:string;note?:string};
export type PendingCost={amount:number;category:string;operationId:string;revision:number};
export type Pack={
  trip:string;title:string;zone:string;grant:string;revision:number;login:string;
  stops:RoadStop[];contact?:string;downloaded:number;until:number;
  costs:PendingCost[];
};
export type LocalPack={stamp:string;pack:Pack};
type RecordData={stamp:string;key:CryptoKey;iv:Uint8Array<ArrayBuffer>;value:ArrayBuffer};

const storeName='packs';
const encoder=new TextEncoder();
export const dataSize=(data:unknown)=>encoder.encode(JSON.stringify(data)).byteLength;
const review=import.meta.env.MODE==='device-review' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation';
export const roadEnabled=review || (import.meta.env.MODE==='production' && import.meta.env.VITE_TRIPMATE_DISC==='smart' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6' && !import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL);
export const roadPath=review?'/road.html':'/road';
const database=review?'tripmate-road-demo':'tripmate-road';
export const roadEvent='tripmate-road-change';
export const storeFailure='Không thể lưu trên trình duyệt này. Kiểm tra dung lượng và quyền lưu dữ liệu.';
export const race='Bản tải đã đổi ở tab khác. Mở lại để tiếp tục.';

// Once expiry has been observed, changing a device clock back must not
// restore the itinerary. Keep only the metadata and private expenses needed
// for the traveller to review them manually after a fresh permission check.
export function currentPack(pack:Pack,now=Date.now()){
  return !!pack.stops.length && pack.downloaded<=now+60_000 && now<pack.until;
}
export function redactExpired(pack:Pack,now=Date.now()):Pack{
  if(currentPack(pack,now) || !(pack.title || pack.stops.length || pack.contact))return pack;
  return {...pack,stops:[],title:'',contact:undefined};
}

function requireActor(uid:string){
  const state=useSession.getState();
  if(!roadEnabled || !uid || state.user?.uid!==uid || !state.verified)throw Error('account');
}

function connect(create:true):Promise<IDBDatabase>;
function connect(create:false):Promise<IDBDatabase|undefined>;
function connect(create:boolean){
  return new Promise<IDBDatabase|undefined>((resolve,reject)=>{
    const open=indexedDB.open(database,1);
    open.onupgradeneeded=()=>{
      if(create)open.result.createObjectStore(storeName);
      else {open.transaction?.abort();resolve(undefined)}
    };
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>resolve(open.result);
  });
}

export async function getPack(uid:string):Promise<LocalPack|undefined>{
  requireActor(uid);
  // A regular trip read or an unsolicited visit to /road never opts the
  // person into local storage, including on browsers without databases().
  if(indexedDB.databases && !(await indexedDB.databases()).some(db=>db.name===database))return;
  const db=await connect(false);
  if(!db)return;
  try{
    const row=await new Promise<RecordData|undefined>((resolve,reject)=>{
      const get=db.transaction(storeName).objectStore(storeName).get(uid);
      get.onsuccess=()=>resolve(get.result);
      get.onerror=()=>reject(get.error);
    });
    if(!row)return;
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:encoder.encode(uid)},row.key,row.value);
    requireActor(uid);
    const saved:Pack=JSON.parse(new TextDecoder().decode(bytes));
    const pack=redactExpired(saved);
    const stamp=pack===saved?row.stamp:await setPack(uid,row.stamp,pack);
    return {stamp,pack};
  }finally{db.close()}
}

// Check the version inside the write transaction. Even two isolated tabs
// cannot silently overwrite a pending expense or restore a deleted snapshot.
export async function setPack(uid:string,expected:string|undefined,pack?:Pack){
  requireActor(uid);
  let row:RecordData|undefined;
  const stamp=crypto.randomUUID();
  if(pack){
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const value=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(uid)},key,encoder.encode(JSON.stringify(pack)));
    row={stamp,key,iv,value};
  }
  const db=await connect(true);
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(storeName,'readwrite');
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error??Error(race));
      const store=tx.objectStore(storeName);
      const current=store.get(uid);
      current.onsuccess=()=>{
        const actor=useSession.getState();
        if(current.result?.stamp!==expected || actor.user?.uid!==uid || !actor.verified){tx.abort();return}
        try{
          if(row)store.put(row,uid);
          else store.delete(uid);
        }catch(error){reject(error);tx.abort()}
      };
    });
    if('BroadcastChannel' in window){
      const channel=new BroadcastChannel(roadEvent);
      channel.postMessage('refresh');channel.close();
    }
    return stamp;
  }finally{db.close()}
}

export async function prepareShell(){
  if(!roadEnabled || !isSecureContext || !crypto.subtle || !navigator.serviceWorker || !window.indexedDB || !window.caches)throw Error('unsupported');
  const worker=await navigator.serviceWorker.register('/road-worker.js',{scope:roadPath,updateViaCache:'none'});
  const deadline=Date.now()+15000;
  while(!worker.active || worker.active.state!=='activated' || worker.installing){
    if(Date.now()>deadline)throw Error('timeout');
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  if(!await caches.match(roadPath))throw Error('unavailable');
}

// Any privileged trip read can invalidate a previous offline authorization,
// even when the traveller is looking at the planner in a different tab.
export async function checkRoadGrant(uid:string,trip:string,grant?:string){
  if(!roadEnabled || !window.indexedDB)return;
  const local=await getPack(uid);
  if(!local || local.pack.trip!==trip || local.pack.grant===grant || !local.pack.login)return;
  const pack={...local.pack,login:'',stops:[],title:'',contact:undefined,until:0};
  await setPack(uid,local.stamp,pack);
}
