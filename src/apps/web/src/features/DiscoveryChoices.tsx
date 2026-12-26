import {Link} from 'react-router-dom';
import {discoveryCloud} from './Distribution';
import {useEffect,useRef,useState} from 'react';
import type {z} from 'zod';
import {discoveryTopics,discoveryPreferences} from '@tripmate/api-contract/social';
import {Message} from '@/components/tripmate/Controls';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useTranslate} from '@/lib/language';

type Preferences=z.infer<typeof discoveryPreferences>;
type Topic=typeof discoveryTopics[number];
type Signal='prefer'|'less'|'hidden'|'neutral';
const signals:Record<Signal,string>={neutral:'Bình thường',prefer:'Ưu tiên',less:'Xem ít hơn',hidden:'Ẩn'};
const words:Record<Topic,RegExp>={
  'Ẩm thực':/ăn sáng|ẩm thực|bữa ăn|quán ăn|món ăn|bánh căn|cao lầu|bánh cuốn|ăn uống/iu,
  'Cà phê':/cà phê|cafe|café/iu,
  'Văn hóa':/văn hóa|lịch sử|kiến trúc|bảo tàng|phố cổ|chùa/iu,
  'Thiên nhiên':/thiên nhiên|thác nước|săn mây|rừng|đồi chè|vườn quốc gia/iu,
  'Đi bộ':/đi bộ|leo núi|trekking/iu,
  'Biển đảo':/biển|hải đảo|vịnh|bãi tắm|kayak/iu,
  'Lưu trú':/lưu trú|khách sạn|homestay/iu,
  'Nhiếp ảnh':/nhiếp ảnh|chụp ảnh|góc chụp|bình minh|hoàng hôn/iu,
  'Đi nhóm':/đi nhóm|đi cùng nhóm|cả nhóm/iu,
  'Đi tự túc':/tự túc|tự lái/iu,
};
const endpoint='/v1/account/discovery';
const channelName='tripmate.discovery.preferences.v1';
const reset={personalized:false,adaptive:undefined,prefer:[],less:[],hidden:[],authors:[]};

async function readPreferences(path:string, signal:AbortSignal) {
  const parsed=discoveryPreferences.safeParse(await api(path,{signal}));
  if(!parsed.success)throw new TripMateError(503,'authority-unavailable');
  return parsed.data;
}

export function useDiscoveryChoices(enabled:boolean){
  const query=useResource<Preferences>(enabled?endpoint:null,readPreferences,true);
  // Only send an invalidation. Each tab must load its own authorized profile.
  const channel=useRef<BroadcastChannel|null>(null);
  const {refresh}=query;
  useEffect(()=>{
    if(!enabled || typeof BroadcastChannel==='undefined')return;
    let listener:BroadcastChannel;
    try{listener=new BroadcastChannel(channelName)}catch{return}
    channel.current=listener;
    listener.onmessage=event=>{if(event.data==='refresh')refresh()};
    return ()=>{channel.current=null;listener.close()};
  },[enabled,refresh]);
  // One retry per failed read, shared by the page, filters and reconnect event.
  // Each request already has the API deadline. Never loop on a server denial.
  const retried=useRef<Error | undefined>(undefined);
  const [cooling,setCooling]=useState(false);
  useEffect(()=>{
    if(!cooling)return;
    const timer=window.setTimeout(()=>setCooling(false),800);
    return ()=>window.clearTimeout(timer);
  },[cooling]);
  const canRetry=!!query.error && !query.refreshing && !cooling;
  function retry(){
    if(!canRetry || retried.current===query.error)return;
    retried.current=query.error;
    setCooling(true);
    query.refresh();
  }
  const attempt=useRef<{key:string;operationId:string}|undefined>(undefined);
  const save=useMutation(async (value:Preferences)=>{
    const key=JSON.stringify(value);
    if(attempt.current?.key!==key)attempt.current={key,operationId:operationKey()};
    try{
      await api(endpoint,{method:'PUT',body:{...value,operationId:attempt.current.operationId}});
      query.refresh();
      channel.current?.postMessage('refresh');
      return true;
    }catch(error){
      if(error instanceof TripMateError && error.status===409)query.refresh();
      throw error;
    }
  });
  const value=query.data;
  function evaluate(text:string,author?:string){
    const topics=discoveryTopics.filter(topic=>words[topic].test(text));
    const hidden=!!value && ((!!author && value.authors.includes(author)) || topics.some(topic=>value.hidden.includes(topic)));
    const less=value?.personalized && topics.find(topic=>value.less.includes(topic));
    const prefer=value?.personalized && topics.find(topic=>value.prefer.includes(topic));
    return {hidden,score:less?-1:prefer?1:0,prefer:less?undefined:prefer||undefined};
  }
  return {enabled,value,evaluate,save,query,canRetry,retry,busy:save.pending || query.refreshing};
}
export type Choices=ReturnType<typeof useDiscoveryChoices>;

export function DiscoveryChoices({choices,authors,expanded}:{choices:Choices;authors:string[];expanded:boolean}){
  const t=useTranslate();
  const {value,query}=choices;
  return <details className="tm-discovery-choices" open={expanded || undefined}>
    <summary>{t('Vì sao có những gợi ý này?')}</summary>
    <p>{t('TripMate chọn bài đọc mở đầu theo chủ đề. Danh sách xen địa điểm với bài viết và cẩm nang bạn có quyền xem.')}</p>
    {choices.enabled && <>
      <Message error={query.refreshing?undefined:query.error} loading={query.loading || query.refreshing} retry={choices.canRetry?choices.retry:undefined}/>
      {value && <ChoiceEditor key={value.version} choices={choices} value={value} authors={authors}/>}
    </>}
  </details>;
}
function LearnedTopics(){
  const t=useTranslate();
  const [open,toggle]=useState(false);
  const summary=useResource<{recent:Topic[];saved:Topic[]}>(open?endpoint+'/interests':null);
  const names=(topics:Topic[])=>topics.map(topic=>t(topic)).join(' · ') || t('Chưa có');
  return <div>
    <button type="button" className="tm-inline-action" aria-expanded={open}
      onClick={()=>toggle(!open)}>{t('Chủ đề đang ảnh hưởng đến gợi ý')}</button>
    {open && <>
      <Message loading={summary.loading} error={summary.error} retry={summary.refresh}/>
      {summary.data && <div role="status">
        <p>{t('Đã mở trong 6 giờ qua')} · {names(summary.data.recent)}</p>
        <p>{t('Đã lưu trong 30 ngày qua')} · {names(summary.data.saved)}</p>
      </div>}
    </>}
  </div>;
}

function ChoiceEditor({choices,value,authors}:{choices:Choices;value:Preferences;authors:string[]}){
  const t=useTranslate();
  const [draft,edit]=useState(value);
  const access=useResource<{review:boolean}>(discoveryCloud?'/v1/discovery/access':null);
  const changed=JSON.stringify(value)!==JSON.stringify(draft);
  const set=(topic:Topic,mode:Signal)=>{
    const update=(key:Exclude<Signal,'neutral'>)=>[...draft[key].filter(v=>v!==topic),...(mode===key?[topic]:[])];
    edit({...draft,prefer:update('prefer'),hidden:update('hidden'),less:update('less')});
  };
  const conflict=choices.save.error instanceof TripMateError && choices.save.error.status===409;
  const handles=[...new Set([...draft.authors,...value.authors,...authors])];
  return <fieldset disabled={choices.busy}>
    <legend>{t('Tùy chỉnh Khám phá')}</legend>
    {access.data?.review && <Link className="tm-inline-action" to="/settings/discovery-review">Quản trị Khám phá</Link>}
    <label className="tm-preference-switch">
      <input type="checkbox" name="personalized" checked={draft.personalized}
        onChange={e=>edit({...draft,personalized:e.target.checked,...(!e.target.checked && {adaptive:undefined})})}/>{t('Ưu tiên theo sở thích')}
    </label>
    <p>{t('Chỉ bạn thấy các lựa chọn này. Khi tắt, TripMate giữ thứ tự mặc định và vẫn ẩn các mục bạn đã chọn. Tìm kiếm không ưu tiên sở thích.')}</p>
    {discoveryCloud && draft.personalized && <label className="tm-preference-switch">
      <input type="checkbox" name="adaptive" checked={!!draft.adaptive}
        onChange={e=>edit({...draft,adaptive:e.target.checked || undefined})}/>{t('Tự học từ cách tôi xem và lưu gợi ý')}
    </label>}
    {discoveryCloud && draft.personalized && <p>{t('Khi bật, TripMate ghi nhận thẻ đã xem, lượt mở bài, bản đồ và lưu để điều chỉnh gợi ý. Tín hiệu gần đây dùng trong 6 giờ, chủ đề đã lưu trong 30 ngày. Tắt rồi lưu để xóa lịch sử học.')}</p>}
    {discoveryCloud && value.adaptive && draft.personalized && draft.adaptive && <LearnedTopics key={value.version}/>}
    {import.meta.env.VITE_TRIPMATE_DISC==='on' && <p>{t('Khi bật, các chủ đề bạn mở gần đây ảnh hưởng đến gợi ý trong 6 giờ, chủ đề đã lưu trong 30 ngày. Tắt để xóa các tín hiệu này.')}</p>}
    {discoveryTopics.map(topic=>{
      const mode=draft.prefer.includes(topic)?'prefer':draft.less.includes(topic)?'less':draft.hidden.includes(topic)?'hidden':'neutral';
      return <label className="tm-topic-choice" key={topic}>{t(topic)}
        <select value={mode} onChange={e=>set(topic,e.target.value as Signal)}>
          {(['neutral','prefer','less','hidden'] as const).map(key=><option key={key} value={key}
            disabled={!draft.personalized && (key==='prefer'||key==='less')}>{t(signals[key])}{!draft.personalized && key===mode && (key==='prefer'||key==='less')?' · '+t('Tạm tắt'):''}</option>)}
        </select>
      </label>;
    })}
    {!!draft.dismissed?.length && <button type="button" className="tm-inline-action" onClick={()=>edit({...draft,dismissed:[]})}>
      {t('Hiện lại ý tưởng, địa điểm và cẩm nang đã ẩn')} · {draft.dismissed.length}
    </button>}
    {!!handles.length && <details>
      <summary>{t('Ẩn tác giả khỏi Khám phá')} · {draft.authors.length}</summary>
      {handles.map(name=><label key={name} className="tm-preference-switch">
        <input type="checkbox" checked={draft.authors.includes(name)} disabled={!draft.authors.includes(name) && draft.authors.length>=80}
          onChange={e=>edit({...draft,authors:e.target.checked?[...draft.authors,name]:draft.authors.filter(h=>h!==name)})}/>
        @{name}
      </label>)}
    </details>}
    {conflict?<p role="alert">{t('Lựa chọn đã thay đổi trên thiết bị khác. Kiểm tra lại trước khi lưu.')}</p>:<Message error={choices.save.error}/>}
    <div className="tm-actions">
      <button type="button" className="tm-inline-action" onClick={()=>edit({...value,...reset,...(value.dismissed?{dismissed:[]}:{})})}>{t('Đặt lại sở thích')}</button>
      <button type="button" className="tm-button" disabled={!changed} onClick={()=>void choices.save.run(draft)}>{t('Lưu lựa chọn')}</button>
    </div>
    {changed && <small role="status">{t('Chưa lưu thay đổi')}</small>}
  </fieldset>;
}
