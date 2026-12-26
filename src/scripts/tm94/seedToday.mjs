// Called only after seed-beta2-demo has verified both emulators.
export async function seedToday({owner,companion,operation,offset}){
  const date=offset(0);
  const {id}=await owner.call('/v1/trips',{operationId:operation('today-check'),title:'Hai điểm bên hồ',
    destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',startDate:date,endDate:offset(1),savedPlaceIds:[]});
  const path='/v1/trips/'+id;
  const invite=await owner.call(path+'/invites',{operationId:operation('today-grant'),handle:companion.handle,role:'COMPANION'});
  await companion.call('/v1/invites/'+invite.id+'/accept',{});
  const apply=async (actor,tag,action)=>actor.call(path+'/apply',{operationId:operation('tm94-'+tag),
    baseRevision:(await actor.call(path)).trip.revision,...action});
  for(const [stopId,title,time] of [['lake','Đi bộ ven hồ','07:30'],['cafe','Hẹn tại quán cà phê','08:15'],['cafe','Hẹn tại quán cà phê','09:15']]){
    await apply(owner,time,{action:'save-stop',stopId,fields:{title,placeId:stopId==='lake'?'da-lat':null,
      time,date,dayIndex:null,sharedNote:''},privateNote:''});
  }
  for(const actor of [owner,companion])await apply(actor,actor.handle,{action:'check-in',stopId:'lake'});
  return id;
}
