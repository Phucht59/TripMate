// Select only public venue names. Do not serialize dates, IDs, notes or people.
export function visitList(info:{
  places:readonly {id:string;name:string}[];
  timeline?:readonly {placeId:string|null}[];
}){
  const names=new Map(info.places.map(item=>[item.id,item.name]));
  return (info.timeline??[]).flatMap(visit=>{
    const name=visit.placeId && names.get(visit.placeId);
    return name?[name.replace(/[\r\n]+/g,' ')]:[];
  }).map((name,index)=>String(index+1)+'. '+name).join('\r\n');
}
