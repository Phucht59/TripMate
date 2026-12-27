import {useState} from 'react';
import {useWorkspace} from '@/state/workspace';
import {SampleCollection,sampleByKey} from './TripSamples';
import {useDiscoveryChoices} from './DiscoveryChoices';

export function CommunityTrips({signedIn}:{signedIn:boolean}){
  const {value,query}=useDiscoveryChoices(signedIn);
  const selected=useWorkspace(state=>state.communitySample);
  const update=useWorkspace(state=>state.update);
  const city=useWorkspace(state=>state.explore.destination);
  const [day]=useState(()=>{
    const today=new Date();
    return Math.floor(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000);
  });
  if(signedIn && (!value || query.error))return null;
  return <SampleCollection community={{selected,city,day:signedIn?day:undefined,select:key=>{
    update('communitySample',key);
    const sample=sampleByKey(key);
    if(sample)update('sampleInterest',{city:sample.city,places:sample.places});
  }}}
    allow={s=>!value?.hidden.some(topic=>s.topics.includes(topic)) &&
      !value?.dismissed?.some(key=>key.startsWith('place:') && key.slice(6).split('__').some(id=>s.places.includes(id)))}/>;
}
