import {useTranslate} from '@/lib/language';
import {SampleCollection} from './TripSamples';
import {useDiscoveryChoices} from './DiscoveryChoices';

export function CommunityTrips({signedIn}:{signedIn:boolean}){
  const t=useTranslate();
  const {value,query}=useDiscoveryChoices(signedIn);
  if(signedIn && (!value || query.error))return null;
  return <>
    <strong>{t('Gợi ý từ TripMate')}</strong>
    <SampleCollection explore allow={s=>!value?.hidden.some(topic=>s.topics.includes(topic)) &&
      !value?.dismissed?.some(key=>key.startsWith('place:') && key.slice(6).split('__').some(id=>s.places.includes(id)))}/>
  </>;
}
