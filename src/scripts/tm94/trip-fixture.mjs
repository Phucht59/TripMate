import {call} from '../m6-pilot.mjs';
export const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
export async function ownerOf(p){
 const incoming=p.waitForRequest(r=>r.url().includes('/v1/trips')&&!!r.headers().authorization);
 await p.goto('/trips');
 return {tab:p,headers:{authorization:(await incoming).headers().authorization}};
}
export async function newPlan(owner,options={}){
 const date=n=>new Date(Date.now()+7*3600000+n*86400000).toISOString().slice(0,10);
 const {id}=await call(owner,'/v1/trips',{operationId:key(),title:'Sương sớm Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:date(1),endDate:date(2),savedPlaceIds:[],...options});
 const trip='/v1/trips/'+id;
 const read=(actor=owner)=>call(actor,trip);
 const apply=async(change,status=200,actor=owner)=>call(actor,trip+'/apply',{operationId:key(),baseRevision:(await read()).trip.revision,...change},'POST',status);
 const add=(fields,privateNote='',stopId=key(),status)=>apply({action:'save-stop',stopId,privateNote,fields:{
  date:date(1),dayIndex:null,placeId:null,sharedNote:'',time:null,...fields}},status);
 return {id,date,trip,read,apply,add,path:'/trips/'+id+'/planner?day='+date(1)};
}

export async function joinPlan(owner,login,trip,which,role){
 const actor=await login(which);
 const handle=which===1?'demo-companion':which===2?'demo-viewer':'demo-ux'+(which+1);
 const invite=await call(owner,trip+'/invites',{operationId:key(),role,handle});
 await call(actor,'/v1/invites/'+invite.id+'/accept',{});
 return actor;
}
