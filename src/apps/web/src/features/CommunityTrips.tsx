import {useWorkspace} from '@/state/workspace';
import {SampleCollection} from './TripSamples';
import {useDiscoveryChoices} from './DiscoveryChoices';

export function CommunityTrips({signedIn}:{signedIn:boolean}){
  const {value,query}=useDiscoveryChoices(signedIn);
  const selected=useWorkspace(state=>state.communitySample);
  const update=useWorkspace(state=>state.update);
  if(signedIn && (!value || query.error))return null;
  return <SampleCollection community={{selected,select:key=>update('communitySample',key)}}
    allow={s=>!value?.hidden.some(topic=>s.topics.includes(topic)) &&
      !value?.dismissed?.some(key=>key.startsWith('place:') && key.slice(6).split('__').some(id=>s.places.includes(id)))}/>;
}
