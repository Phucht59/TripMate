import {SavedPlan,useSavedPlan} from './SavedPlan';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {discoveryReason} from './discoveryReason';
import type {PlacePanel} from '@/state/workspace';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronDown,Ellipsis} from 'lucide-react';
import {Message} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {SaveButton} from '@/components/tripmate/SaveButton';
import {endpoint,useMutation,useResource} from '@/lib/api';
import {useTranslate} from '@/lib/language';
import {useFeedVisibilitySignal} from '@/lib/feedVisibility';
import {useDiscoveryChoices} from './DiscoveryChoices';
import {DiscoveryActions} from './DiscoveryActions';
import type {Suggestion} from './DiscoveryGrid';
import {discoveryLab,discoveryCloud} from './Distribution';
import {useDiscoveryFeedback} from './discoveryFeedback';
import {storyUrl} from './PlaceStory';
import {photoCaption} from './PostCard';

type Entry=Suggestion & {until?:number};
export function PlaceDiscovery({place,signedIn,panel,select}:{
  place:CatalogPlace;signedIn:boolean;panel?:PlacePanel;select:(next?:PlacePanel)=>void;
}){
  const placeId=place.id;
  const t=useTranslate();
  const surface=panel?.surface,session=panel?.session;
  const [denied,discard]=useState<string[]>([]);
  const [why,explain]=useState<string>();
  const [undo,setUndo]=useState<{run:()=>Promise<unknown>}>();
  const restore=useMutation(async()=>undo?.run(),undo);
  const choices=useDiscoveryChoices(signedIn && !!surface);
  const ready=!!surface && (!signedIn || !!choices.value);
  useDiscoveryFeedback((discoveryLab || (discoveryCloud && !!choices.value?.adaptive)) && ready && signedIn,'.tm-place-links');
  const page=useResource<{items:Entry[]}>(ready?endpoint('/v1/discovery',{surface,session,
    placeId,limit:surface==='before'?3:6}):null);
  const refresh=()=>{explain(undefined);if(surface)select({surface,session:crypto.randomUUID()})};
  useFeedVisibilitySignal(ready,refresh);
  const expiry=page.data?.items.reduce((n,x)=>Math.min(n,x.until??Infinity),Infinity);
  useEffect(()=>{
    if(!surface || !expiry || !Number.isFinite(expiry))return;
    const timer=setTimeout(()=>{explain(undefined);select({surface,session:crypto.randomUUID()})},
      Math.max(0,Math.min(3600000,expiry-Date.now()+20)));
    return ()=>clearTimeout(timer);
  },[expiry,session,select,surface]);
  const rows=page.data?.items.filter(x=>!denied.includes(x.display))??[];
  const anchorAllowed=!choices.value?.dismissed?.includes('place:'+placeId) && !choices.evaluate(place.name+' '+place.category).hidden;
  const offer=useSavedPlan([...(anchorAllowed?[place]:[]),...rows.flatMap(r=>r.kind==='place'?[r.value]:[])],
    ready && signedIn && surface==='related');
  const current=rows.find(item=>item.display===why);
  return <section className="tm-place-links" aria-label={t('Khám phá thêm')}>
    <div className="tm-actions">
      {(['related','before'] as const).filter(key=>discoveryLab || discoveryCloud || key==='related').map(key=><button key={key} type="button" className="tm-chip" aria-expanded={surface===key}
        onClick={()=>{explain(undefined);select(surface===key?undefined:{surface:key,session:crypto.randomUUID()});setUndo(undefined)}}>
        {t(key==='related'?'Trải nghiệm liên quan':'Lưu ý trước khi đi')}<ChevronDown size={16} aria-hidden/></button>)}
      {undo && <button type="button" className="tm-inline-action" disabled={restore.pending} onClick={async()=>{
        if(await restore.run(undefined)){setUndo(undefined);refresh()}
      }}>{t('Hoàn tác')}</button>}
    </div>
    {surface && <>
      <Message loading={page.loading || choices.query.loading} error={choices.query.error??page.error??restore.error}
        retry={()=>{if(choices.query.error)choices.query.refresh();else refresh()}}/>
      {page.data && !rows.length && <p role="status">{t(surface==='before'?'Chưa có lưu ý đã kiểm tra còn hiệu lực.':'Chưa có gợi ý phù hợp.')}</p>}
      <div className="tm-place-results">{rows.map(item=>{
        const title=item.kind==='place'?item.value.name:item.kind==='guide'?item.value.title:
          photoCaption(item.value).text || item.value.placeHints?.[0]?.name || t('Xem ảnh');
        const url=item.kind==='place'?'/places/'+item.id:item.kind==='guide'?endpoint('/guides/'+item.id,{version:item.version}):
          storyUrl(item.value,undefined,item.cover);
        return <article key={item.display} data-display={item.display}>
          <Link to={url}>
            {item.kind==='post' && item.cover && <PrivatePhoto path={'/v1/posts/'+item.id+'/media/'+item.cover} alt=""
              publicPost tile onDenied={()=>discard(ids=>[...ids.slice(-5),item.display])}/>}
            {item.kind==='place' && item.value.photo && <img src={item.value.photo.replace('.webp','-thumb.webp')} alt=""
              loading="lazy" onError={e=>{e.currentTarget.hidden=true}}/>}
            <span><strong>{title}</strong><small>{discoveryReason(item.reason,t)}</small>
              {item.kind!=='place' && <small>@{item.value.author.handle}</small>}
              {item.until && <small>{t('Hết hạn')} {new Date(item.until).toLocaleString('vi-VN')}</small>}
            </span>
          </Link>
          {signedIn && <SaveButton compact kind={item.kind} id={item.id}/>}
          <button type="button" className="tm-disc-options" aria-label={t('Vì sao thấy gợi ý này?')+' · '+title}
            onClick={()=>explain(item.display)}><Ellipsis size={18}/></button>
        </article>;
      })}</div>
      {offer && <SavedPlan group={offer} origin="place"/>}
      {current && <DiscoveryActions key={current.display} item={current} choices={choices} close={()=>explain(undefined)}
        changed={run=>{setUndo(run?{run}:undefined);refresh()}}/>}
    </>}
  </section>;
}
