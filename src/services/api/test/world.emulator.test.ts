import {randomUUID} from 'node:crypto';
import {initializeApp,deleteApp,type FirebaseApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInWithEmailAndPassword} from 'firebase/auth';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';

import {createAuthority} from '../index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';

const operation=()=>randomUUID().replaceAll('-','').slice(0,20);
const clients:FirebaseApp[]=[];
async function member(){
  const {auth,db,projectId}=getFirebaseAdmin();
  const name='world'+operation(),email=name+'@example.test',password='local-world-fixture';
  const {uid}=await auth.createUser({email,password,emailVerified:true});
  await Promise.all([
    db.doc('members/'+uid).create({enabled:true,status:'active'}),
    db.doc('beta2Accounts/'+uid).create({handle:name,displayName:'An',tastes:[]}),
  ]);
  const client=initializeApp({projectId,apiKey:'emulators-only'},name);
  clients.push(client);
  const service=getAuth(client);
  connectAuthEmulator(service,'http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST,{disableWarnings:true});
  const {user}=await signInWithEmailAndPassword(service,email,password);
  await db.doc('beta2Profiles/'+name).set({handle:name,uid,displayName:'An'});
  return {uid,name,token:await user.getIdToken()};
}

type Member=Awaited<ReturnType<typeof member>>;

const marina={geometry:{type:'Point',coordinates:[103.8607226,1.2836965]},properties:{
  osm_type:'N',osm_id:4302905987,name:'Marina Bay Sands',city:'Singapore',country:'Singapore',countrycode:'SG',
}};
describe.skipIf(!usesFirebaseEmulators())('Worldwide lookup, check-ins and trips',()=>{
  const app=createAuthority({publicBrowsing:true});
  let viewer:Member;
  beforeAll(async()=>{
    vi.stubEnv('TRIPMATE_PROFILE_MAP','on');
    vi.stubEnv('TRIPMATE_SHARED_VISIT','on');
    viewer=await member();
  },30_000);
  afterAll(async()=>{
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await Promise.all(clients.map(client=>deleteApp(client)));
  });
  async function request(path:string,body?:object,expected=200){
    const response=await app.request('/v1/'+path,{
      method:body?'POST':'GET',
      headers:{authorization:'Bearer '+viewer.token,...(body && {'content-type':'application/json'})},
      ...(body && {body:JSON.stringify(body)}),
    });
    const value=await response.json();
    expect(response.status,path+' '+JSON.stringify(value)).toBe(expected);
    return value;
  }
  it('verifies provider results, caches repeated searches, then imports one immutable place',async()=>{
    const {db}=getFirebaseAdmin();
    const original=globalThis.fetch;
    const source=vi.fn(()=>Response.json({features:[marina,marina,{bogus:true}]}));
    vi.spyOn(globalThis,'fetch').mockImplementation(async(input,init)=>
      String(input).includes('photon.komoot.io')?source():original(input,init));
    const query={query:'Marina Bay Sands'},landmark='world-n4302905987';
    const unauthorized=await app.request('/v1/world/landmarks',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(query)});
    expect(unauthorized.status).toBe(401);
    const results=await request('world/landmarks',query);
    expect(results.items).toHaveLength(1);
    expect(results.items[0]).toMatchObject({id:landmark,name:'Marina Bay Sands',coordinates:[1.2836965,103.8607226]});
    await request('world/landmarks/world-n99999999999',query,404);
    await request('world/landmarks/'+landmark,{...query,name:'wrong'},422);
    await request('world/landmarks/'+landmark,query);
    expect(source).toHaveBeenCalledTimes(1);
    const doc=await db.doc('beta2WorldPlaces/'+landmark).get();
    expect(doc.data()?.id).toBe(landmark);
    expect(doc.data()).not.toHaveProperty('query');
    expect(doc.data()).not.toHaveProperty('uid');
    const batch=await request('world/places?ids=world-g1880252,'+landmark);
    expect(batch.items.map((row:{id:string})=>row.id)).toEqual(['world-g1880252',landmark]);
    for(const id of [landmark,'world-g1880252']){
      expect((await request('places/'+id)).id).toBe(id);
      expect(await request('check-ins/'+id,{})).toMatchObject({placeId:id,shared:false,editable:true});
      const trip=await request('trips',{operationId:operation(),title:'Singapore',destination:'Singapore',timezone:'Asia/Singapore',
        startDate:null,endDate:null,firstPlaceId:id,savedPlaceIds:[]});
      expect(trip.id).toBeTruthy();
      await db.doc('beta2Accounts/'+viewer.uid+'/memories/'+operation()).set({
        tripId:trip.id,placeId:id,visitedAt:Date.now(),stopId:operation(),checkInId:operation(),title:'Singapore',
      });
      const post=await request('community',{operationId:operation(),body:'Dọc bờ vịnh',kind:'status',visibility:'public',placeIds:[id],mediaIds:[],guideId:null});
      expect(post.id).toBeTruthy();
    }
    const pins=await request('footprints');
    const visits=await request('footprints/visits');
    expect(new Set(visits.items.map((row:{placeId:string})=>row.placeId))).toEqual(new Set([landmark,'world-g1880252']));
    await request('footprints',{action:'list',operationId:operation(),expected:pins.version,placeId:landmark,list:'want',enabled:true});
    expect((await request('footprints')).lists.want).toContain(landmark);
  },30_000);
});
