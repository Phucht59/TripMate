import type {PostcardView} from '@tripmate/api-contract/journey';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {Message} from '@/components/tripmate/Controls';
import {useLanguage} from '@/lib/language';
import {useResource} from '@/lib/api';
import {PostcardStudio} from '../PostcardStudio';
import {initialCard} from '../postcardScene';

export default function VisitCard({id,place,date,close}:{id:string;place:CatalogPlace;date:string;close:()=>void}){
  const en=useLanguage(s=>s.language==='en');
  const path='/v1/postcards/visit/'+id;
  const {data,error,loading,refresh}=useResource<PostcardView>(path);
  if(loading)return <Message loading/>;
  if(!data || error || !data.editable || data.placeId!==place.id)return <>
    {error?<Message error={error} retry={refresh}/>:<p>{en?'This check-in has changed.':'Thông tin check-in đã thay đổi.'}</p>}
    <button type="button" onClick={close}>{en?'Close':'Đóng'}</button>
  </>;
  const source={...place,placeId:place.id,day:date};
  return <PostcardStudio place={source} path={path} initial={data.design??initialCard(source,undefined,undefined,en)} view={data} close={close}/>;
}
