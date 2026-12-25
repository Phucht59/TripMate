import {useEffect,useEffectEvent,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Route,X} from 'lucide-react';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {useTranslate} from '@/lib/language';
import {operationKey} from '@/lib/api';
import {useSession} from '@/lib/session';
import {usePageVisibility} from '@/lib/pageVisibility';
import {useSavedSignal} from '@/lib/savedSignal';
import {confirmedPlace,observeSaveChanges} from '@/lib/useSharedAction';
import {savedGroups,type SavedGroup} from '@/lib/savedRoute';
import {useWorkspace} from '@/state/workspace';
import {discoveryEnabled} from './Distribution';
import './saved-plan.css';

type Offer=SavedGroup & {anchor:string;generation:number};
const groupKey=(g:SavedGroup)=>JSON.stringify([g.region,g.destination]);

// Only react to acknowledgements in this view. Other tiles are not a reason
// to fetch the library or trigger reads for markers below the viewport.
export function useSavedPlan(places:CatalogPlace[],active=true){
  const generation=useSession(s=>s.generation);
  const enabled=discoveryEnabled && active;
  const [offer,show]=useState<Offer>();
  const receive=useEffectEvent((path:string,saved:boolean)=>{
    const id=/^\/v1\/saved\/place\/([^/]+)$/.exec(path)?.[1];
    if(!id)return;
    if(!saved){
      show(old=>old?.ids.includes(id)?undefined:old);
      return;
    }
    const group=savedGroups(places.filter(p=>!p.match && (p.id===id || confirmedPlace(generation,p.id))),id)[0];
    show(group?{...group,anchor:id,generation}:undefined);
  });
  useEffect(()=>{
    if(!enabled)return;
    return observeSaveChanges(change=>{
      if(change.generation===generation)receive(change.path,change.status==='saved');
    });
  },[generation,enabled]);
  usePageVisibility(hidden=>{if(hidden)show(undefined)});
  useSavedSignal(enabled,path=>show(old=>old?.ids.some(id=>path==='/v1/saved/place/'+id)?undefined:old));
  if(!enabled || offer?.generation!==generation || !offer.ids.every(id=>places.some(p=>
    p.id===id && !p.match && p.destination===offer.destination && p.region===offer.region)))return;
  return offer;
}

export function SavedPlan({group,origin,onPreview}:{group:SavedGroup;origin:'explore'|'place'|'saved';onPreview?:()=>void}){
  const t=useTranslate();
  const navigate=useNavigate();
  const generation=useSession(s=>s.generation);
  const verified=useSession(s=>s.verified && !!s.user);
  const skipped=useWorkspace(s=>s.skippedPlans);
  const pending=useWorkspace(s=>s.creatingTrip);
  const key=groupKey(group);
  if(!discoveryEnabled || !verified || pending || skipped.includes(key))return null;
  const message=t('{count} điểm đã lưu ở {city}').replace('{count}',String(group.ids.length)).replace('{city}',group.destination);
  return <aside className="tm-saved-plan" aria-label={message}>
    <div>
      <strong role="status">{message}</strong>
      <button type="button" className="tm-inline-action" onClick={()=>{
        const session=useSession.getState();
        const {savedPlans,creatingTrip}=useWorkspace.getState();
        if(session.generation!==generation || !session.verified || creatingTrip)return;
        const savedPlan=operationKey();
        savedPlans.set(savedPlan,[...group.ids]);
        if(savedPlans.size>12)savedPlans.delete(savedPlans.keys().next().value!);
        onPreview?.();
        navigate('/trips/new?from=saved',{state:{savedPlan,tripOrigin:origin}});
      }}><Route size={17} aria-hidden="true"/>{t('Xếp thử')}</button>
      <button type="button" className="tm-icon-button" title={t('Bỏ qua')} aria-label={t('Bỏ qua')+' · '+group.destination}
        onClick={event=>{
          event.currentTarget.closest('article')?.querySelector<HTMLButtonElement>('[data-save-kind="place"]')?.focus({preventScroll:true});
          useWorkspace.getState().update('skippedPlans',[...skipped.slice(-19),key]);
        }}><X size={17}/></button>
    </div>
  </aside>;
}
