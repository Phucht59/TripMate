import {useEffect,useRef,useState} from 'react';
import {discoveryTopics} from '@tripmate/api-contract/social';
import {Compass,ChevronDown,RotateCcw,Undo2} from 'lucide-react';
import type {z} from 'zod';
import type {communityPreferences,communityFeedback} from '@tripmate/api-contract/social';
import {Message} from '@/components/tripmate/Controls';
import {api,operationKey,useResource,useMutation} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';
import {useSession} from '@/lib/session';
import {useWorkspace} from '@/state/workspace';
import type {Post} from './PostCard';

type Profile=z.infer<typeof communityPreferences>;
type Action=z.infer<typeof communityFeedback>['events'][number]['action'];
const settings='/v1/account/community';
const channelName='tripmate.community.learning.v1';

// Notify other tabs without transmitting account data, topics, or consent.
// Only a fresh authenticated read can enable the observer.
function useConsentChanges(active:boolean,refresh:()=>void){
  const suspendedRef=useRef(false);
  const channel=useRef<BroadcastChannel|null>(null);
  useEffect(()=>{
    if(!active)return;
    let source:BroadcastChannel;
    try{source=new BroadcastChannel(channelName)}catch{return}
    channel.current=source;
    source.onmessage=event=>{
      if(event.data!=='changed')return;
      suspendedRef.current=true;
      refresh();
    };
    return ()=>{source.close();channel.current=null};
  },[active,refresh]);
  return {suspendedRef,notify:()=>channel.current?.postMessage('changed')};
}

type Tune=NonNullable<Profile['tuned']>[number];
export function CommunityLearning({compact=false}:{compact?:boolean}={}){
  const [selected,select]=useState<Tune['topic']>();
  const [undo,remember]=useState<{version:number;previous:Tune}>();
  const en=useLanguage(state=>state.language==='en');
  const t=useTranslate();
  const state=useResource<Profile>(settings);
  const {notify}=useConsentChanges(true,state.refresh);
  const change=useMutation(({enabled,tune}:{enabled:boolean;tune?:Tune})=>api<Profile>(settings,{
    method:'PUT',body:{operationId:operationKey(),enabled,tune,version:state.data!.version},
  }),state.data);
  const save=async(enabled:boolean,tune?:Tune,reverting=false)=>{
    if(!state.data || state.refreshing || change.pending)return;
    const previous=state.data.tuned?.find(row=>row.topic===tune?.topic);
    const next=await change.run({enabled,tune});
    if(next){
      remember(!reverting && tune?{version:next.version,previous:previous??{topic:tune.topic,choice:'auto'}}:undefined);
      state.adopt(next);
    }
    else state.refresh();
    notify();
  };
  const current=state.data;
  const topic=selected??current?.more[0]??current?.less[0]??discoveryTopics[0];
  const choice=current?.tuned?.find(row=>row.topic===topic)?.choice??'auto';
  return <section className="tm-stack" id="community-learning">
    {!compact && <h2><Compass size={19} aria-hidden/>{en?'Community recommendations':'Gợi ý trong Cộng đồng'}</h2>}
    <Message loading={state.loading} error={state.error} retry={state.refresh}/>
    {current && <div className="tm-card tm-stack">
      <label className="tm-check">
        <input type="checkbox" role="switch" checked={current.enabled}
          disabled={change.pending || state.refreshing} onChange={e=>void save(e.target.checked)}/>
        <strong>{en?'Learn my travel interests':'Học sở thích du lịch của tôi'}</strong>
      </label>
      <small className="tm-muted">{en?
        'Uses topics from public posts you read, skip, save or use to open places or plan trips in the last 30 days.':
        'Gợi ý theo chủ đề bài công khai bạn đọc, lướt qua, lưu, mở địa điểm hoặc lên lịch trong 30 ngày qua.'}
        {' '}<strong>{en?'Switching off clears your interests.':'Tắt để xóa sở thích.'}</strong></small>
      {current.enabled && <>
        <div className="tm-topic-tune">
          <div className="tm-tune-picker">
          <select aria-label={en?'Travel topic':'Chủ đề du lịch'} value={topic} disabled={change.pending}
            onChange={e=>select(e.target.value as Tune['topic'])}>
            {discoveryTopics.map(name=><option value={name} key={name}>{t(name)}</option>)}
          </select>
          <ChevronDown size={17} aria-hidden/>
          </div>
          <div role="group" aria-label={t(topic)}>
            {(['less','auto','more'] as const).map(key=><button type="button" key={key} disabled={change.pending || state.refreshing}
              aria-pressed={key===choice} onClick={()=>{if(key!==choice){select(topic);void save(true,{topic,choice:key})}}}>
              {key==='auto'?(en?'Auto':'Tự động'):key==='less'?(en?'Less':'Ít hơn'):(en?'More':'Nhiều hơn')}
            </button>)}
          </div>
          <div className="tm-tune-receipt">
            <div role="status">
              {!!current.more.length && <small>{en?'More':'Nhiều hơn'} · <b>{current.more.map(name=>t(name)).join(', ')}</b></small>}
              {!!current.less.length && <small>{en?'Less':'Ít hơn'} · <b>{current.less.map(name=>t(name)).join(', ')}</b></small>}
            </div>
            {undo && undo.version===current.version && <button type="button" disabled={change.pending || state.refreshing}
              aria-label={t('Hoàn tác')+' · '+t(undo.previous.topic)}
              className="tm-inline-action" onClick={()=>{select(undo.previous.topic);void save(true,undo.previous,true)}}>
              <Undo2 size={16} aria-hidden/>{t('Hoàn tác')}
            </button>}
          </div>
        </div>
        {!compact && <button type="button" className="tm-text-button" disabled={change.pending||state.refreshing}
          onClick={()=>void save(true)}><RotateCcw size={15} aria-hidden/>{en?'Clear interests and start over':'Xóa sở thích và học lại'}</button>}
      </>}
      <Message error={change.error} retry={state.refresh}/>
    </div>}
  </section>;
}

// Never infer reading from a background tab, group, private post, modal,
// initial render or tiny scroll. Keep deduplication in this visit only.
export function useCommunityLearning(active:boolean,items:readonly Post[]){
  const generation=useSession(state=>state.generation);
  const recent=useWorkspace(state=>state.feedSort==='recent');
  const ids=active&&!recent?items.filter(item=>!item.canDelete && item.visibility==='public' && !item.groupId)
    .map(item=>item.id).join(','):'';
  const state=useResource<Profile>(ids?settings:null);
  const {suspendedRef}=useConsentChanges(!!ids,state.refresh);
  const version=state.data?.enabled?state.data.version:undefined;
  const visit=useRef({generation,version,events:new Set<string>()});
  useEffect(()=>{
    if(!ids || !version || typeof IntersectionObserver==='undefined')return;
    suspendedRef.current=false;
    if(visit.current.generation!==generation || visit.current.version!==version)
      visit.current={generation,version,events:new Set()};
    const permitted=new Set(ids.split(','));
    const sent=visit.current.events;
    const entered=new Map<HTMLElement,{at:number;timer:number}>();
    const batch=new Map<string,Action>();
    let timer:number|undefined;
    const visible=()=>!suspendedRef.current && !document.hidden && !document.querySelector('dialog[open]') &&
      useSession.getState().generation===generation;
    const flush=()=>{
      window.clearTimeout(timer);
      timer=undefined;
      if(suspendedRef.current || !batch.size || useSession.getState().generation!==generation)return;
      const events=Array.from(batch,([postId,action])=>({postId,action}));
      batch.clear();
      void api('/v1/community/feedback',{method:'POST',priority:'low',generation,
        body:{version,operationId:operationKey(),events}}).catch(()=>undefined);
    };
    const enqueue=(postId:string,action:Action)=>{
      const key=postId+(action==='place'?':place':':view');
      if(!permitted.has(postId) || sent.has(key) || !visible())return;
      sent.add(key);
      if(action==='place')sent.add(postId+':view');
      batch.set(postId,action);
      if(action==='place'||batch.size===8)flush();
      else timer??=window.setTimeout(flush,1800);
    };
    const leave=(node:HTMLElement)=>{
      const prior=entered.get(node);
      if(prior)window.clearTimeout(prior.timer);
      entered.delete(node);
      return prior;
    };
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const node=entry.target as HTMLElement,id=node.dataset.feedId;
        if(!id||!permitted.has(id)||sent.has(id+':view'))continue;
        if(entry.intersectionRatio>=.35 && visible()){
          if(!entered.has(node))entered.set(node,{at:entry.time,timer:window.setTimeout(()=>{
            if(node.isConnected && entered.has(node) && visible())enqueue(id,'read');
            leave(node);
          },2500)});
        }else{
          const prior=leave(node);
          if(!prior || entry.boundingClientRect.top>=0 || !node.isConnected || !visible())continue;
          const elapsed=entry.time-prior.at;
          if(elapsed>=350 && elapsed<1100)enqueue(id,'skip');
        }
      }
    },{threshold:.35});
    const place=(event:MouseEvent)=>{
      const link=event.target instanceof Element && event.target.closest('a[href^="/places/"]');
      if(!link)return;
      const id=link.closest<HTMLElement>('.tm-feed .tm-post[data-feed-id]')?.dataset.feedId;
      if(id)enqueue(id,'place');
    };
    document.querySelectorAll('.tm-feed .tm-post[data-feed-id]').forEach(node=>observer.observe(node));
    document.addEventListener('click',place,true);
    return ()=>{
      observer.disconnect();
      document.removeEventListener('click',place,true);
      for(const node of entered.keys())leave(node);
      flush();
    };
  },[generation,version,ids,suspendedRef]);
}
