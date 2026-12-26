import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ChevronLeft,Search} from 'lucide-react';
import {pinIssue,placeChange,type placeDesk,type PlaceImpact,type PlaceStatus,type PlaceChange} from '@tripmate/api-contract/admin';
import type {z} from 'zod';
import {api,operationKey,useMutation,useResource,TripMateError} from '@/lib/api';
import {useLanguage} from '@/lib/language';

const vi:Record<string,string>={
  missing:'Thiếu ghim',incorrect:'Kiểm tra vị trí',outdated:'Thiếu ngày hoặc quá hạn',duplicate:'Có thể trùng',
  name:'Tên',coordinates:'Ghim tham quan',entrance:'Lối vào',pier:'Bến vào',attraction:'Điểm tham quan',
  pin:'Tọa độ',admission:'Giá',hours:'Giờ mở cửa',region:'Vùng',merge:'Gộp địa điểm',undo:'Quay lui',
};
const english:Record<string,string>={missing:'Missing pin',incorrect:'Verify position',outdated:'Missing or expired date',
  duplicate:'Possible duplicate',pier:'Landing',undo:'Roll back',merge:'Merge places'};
function useWords(){
  const en=useLanguage(s=>s.language==='en');
  return {en,label:(key:string)=>en?english[key]??key[0].toUpperCase()+key.slice(1):vi[key]??key};
}
function Facts({place}:{place:PlaceStatus}){
  const {en,label}=useWords();
  const values:Record<string,string|null|undefined>={name:place.name,region:place.region,coordinates:place.coordinates?.join(', '),
    entrance:place.entrance && place.entrance.label+' · '+place.entrance.coordinates.join(', '),admission:place.admission,hours:place.hours};
  return <article className="tm-admin-change">
    <strong>{place.name} · {place.destination}</strong>
    <small>{place.id} · v{place.revision}{place.canonical && ' → '+place.canonical}</small>
    <dl className="tm-admin-facts">{place.facts.map(f=><div key={f.field}>
      <dt>{label(f.field)}</dt>
      <dd>{values[f.field]??(en?'Unconfirmed':'Chưa xác nhận')}
        <small>{f.source??(en?'No source':'Thiếu nguồn')} · {f.checkedAt??(en?'Not dated':'Thiếu ngày kiểm')}</small>
      </dd>
    </div>)}</dl>
  </article>;
}
function Problem({error}:{error?:Error}){
  const {en}=useWords();
  if(!error)return null;
  const conflict=error instanceof TripMateError && error.status===409;
  return <p role="alert">{conflict?(en?'Check the latest version and linked places.':'Kiểm tra phiên bản mới và các điểm đã gộp.'):
    (en?'Check the source, input and your access.':'Hãy kiểm tra nguồn, dữ liệu và quyền truy cập.')}</p>;
}
export function PlacesPanel({edit}:{edit:boolean}){
  const {en,label}=useWords();
  const [params,set]=useSearchParams();
  const [selected,select]=useState<PlaceStatus>();
  const navigate=useNavigate();
  const page=useResource<z.infer<typeof placeDesk>>('/v1/admin/places?'+params.toString());
  const intent=useRef({text:'',key:''});
  const open=useMutation(async(data:FormData)=>{
    const body={id:selected!.id,issue:data.get('issue'),reason:data.get('reason')};
    const text=JSON.stringify(body);
    if(text!==intent.current.text)intent.current={text,key:operationKey()};
    const result=await api<{id:string}>('/v1/admin/places/issues',{method:'POST',body:{...body,operationId:intent.current.key}});
    navigate('/admin/cases/'+result.id,{state:{places:params.toString()}});
  },selected);
  return <section className="tm-admin-detail">
    <Link to="/admin"><ChevronLeft size={18}/>{en?'Queue':'Hàng đợi'}</Link>
    <h1>{en?'Places and maps':'Địa điểm và bản đồ'}</h1>
    <div className="tm-admin-filters"><form onSubmit={e=>{
      e.preventDefault();select(undefined);
      const query=String(new FormData(e.currentTarget).get('q')).trim();
      set({...params.get('issue') && {issue:params.get('issue')!},...query && {search:query}});
    }}>
      <Search size={18} aria-hidden/><input type="search" name="q" maxLength={80} defaultValue={params.get('search')??''}
        aria-label={en?'Search places':'Tìm địa điểm'} placeholder={en?'Name or ID':'Tên hoặc mã'}/>
    </form>
    <select value={params.get('issue')??''} aria-label={en?'Issue':'Vấn đề'} onChange={e=>{
      const next=new URLSearchParams(params);next.delete('after');
      if(e.target.value)next.set('issue',e.target.value);else next.delete('issue');
      set(next);select(undefined);
    }}>
      <option value="">{en?'All places':'Tất cả địa điểm'}</option>
      {pinIssue.options.map(k=><option key={k} value={k}>{label(k)}</option>)}
    </select></div>
    {page.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    <Problem error={page.error}/>
    {page.data && !page.data.items.length && <p>{en?'No places found.':'Chưa có địa điểm phù hợp.'}</p>}
    {page.data?.items.map(row=><section key={row.id} className="tm-admin-place">
      <button type="button" aria-expanded={selected?.id===row.id} onClick={()=>select(selected?.id===row.id?undefined:row)}>
        {row.name} · {row.id}
      </button>
      <small>{row.issues.map(label).join(' · ')}</small>
      {selected?.id===row.id && <>
        <Facts place={row}/>
        {edit && <form className="tm-admin-command" onSubmit={e=>{e.preventDefault();void open.run(new FormData(e.currentTarget))}}>
          <label>{en?'Verification needed':'Cần kiểm tra'}<select name="issue" defaultValue={row.issues[0]??'incorrect'}>
            {pinIssue.options.map(k=><option key={k} value={k}>{label(k)}</option>)}
          </select></label>
          <label>{en?'Reason':'Lý do'}<input name="reason" minLength={8} maxLength={200} required/></label>
          <Problem error={open.error}/>
          <button className="tm-admin-action" disabled={open.pending}>{en?'Open case':'Mở vụ xác minh'}</button>
        </form>}
      </>}
    </section>)}
    {page.data?.next && <button onClick={()=>{const next=new URLSearchParams(params);next.set('after',page.data!.next!);set(next);select(undefined)}}>
      {en?'Next page':'Trang sau'}</button>}
  </section>;
}

function Impact({data}:{data:PlaceImpact}){
  const {en,label}=useWords();
  return <article className="tm-admin-impact">
    <h2>{en?'Proposed change':'Dự kiến thay đổi'} · {label(data.change.fact.field)}</h2>
    <p>{data.change.source.reference} · {data.change.source.checkedAt}</p>
    <strong>{data.plans} {en?'itineraries':'lịch trình'} · {data.saves} {en?'saves':'lượt lưu'} · {data.affected.length} {en?'IDs':'mã điểm'}</strong>
    <p>{en?'Existing references stay in place. To undo this revision, open a separate review.':
      'Giữ nguyên mã trong lịch và mục đã lưu. Có thể quay lui bằng một lần duyệt riêng.'}</p>
    <Facts place={data.after}/>
  </article>;
}
export function PinDiff({id,version,ready}:{id:string;version:number;ready:(version:number)=>void}){
  const result=useResource<{place:PlaceStatus;impact?:PlaceImpact}>('/v1/admin/places/cases/'+id);
  const data=result.data;
  useEffect(()=>{if(data)ready(version)},[version,ready,data]);
  return data?<><Facts place={data.place}/>{data.impact && <Impact data={data.impact}/>}</>:<Problem error={result.error}/>;
}

export function PlaceProposal({id,save,busy}:{id:string;save:(change:PlaceChange,reason:string)=>void;busy:boolean}){
  const {label,en}=useWords();
  const base='/v1/admin/places/cases/'+id;
  const query=useResource<{place:PlaceStatus}>(base);
  const [selected,choose]=useState('');
  const [preview,set]=useState<PlaceImpact>();
  const [invalid,fail]=useState(false);
  const load=useMutation((change:PlaceChange)=>api<PlaceImpact>(base+'/preview',{method:'POST',body:change}));
  const current=query.data?.place;
  if(!current)return <Problem error={query.error}/>;
  const revision=current.revision;
  const field=selected || (current.canonical?'undo':'pin');
  const locked=busy || load.pending;
  return <form className="tm-admin-command" onSubmit={async e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    if(preview){save(preview.change,String(data.get('reason')).trim());return}
    const fact=field==='undo'?{field,revision}:field==='merge'?{field,into:data.get('into')}:
      field==='pin'?{field,kind:data.get('kind'),label:data.get('label'),coordinates:[Number(data.get('lat')),Number(data.get('lng'))]}:
      {field,value:data.get('value')};
    const validation=placeChange.safeParse({expectedRevision:revision,fact,
      source:{reference:data.get('reference'),checkedAt:data.get('checkedAt')}});
    if(!validation.success){fail(true);return}
    fail(false);set(await load.run(validation.data));
  }}>
    {preview?<><Impact data={preview}/>
      <button type="button" disabled={locked} onClick={()=>set(undefined)}>{en?'Revise':'Chỉnh đề xuất'}</button>
      <label>{en?'Reason':'Lý do'}<textarea name="reason" rows={2} required minLength={8} maxLength={300}/></label>
      <button className="tm-admin-action" disabled={locked}>{en?'Confirm proposal':'Xác nhận · Đề xuất'}</button>
    </>:null}
    <fieldset hidden={!!preview} disabled={locked || !!preview} className="tm-pin-fields">
      <label>{en?'Change':'Thay đổi'}<select name="field" value={field} onChange={e=>choose(e.target.value)}>
        {['pin','hours','admission','name','merge',...revision>0?['undo']:[]].map(f=>
          <option key={f} value={f} disabled={!!current.canonical && f!=='undo'}>{label(f)}</option>)}
      </select></label>
      {field==='pin'?<>
        <label>{en?'Pin type':'Loại ghim'}<select name="kind">{['entrance','pier','attraction'].map(k=>
          <option key={k} value={k}>{label(k)}</option>)}</select></label>
        <label>{en?'Pin label':'Tên ghim'}<input name="label" minLength={2} maxLength={100} required/></label>
        <label>{en?'Latitude':'Vĩ độ'}<input name="lat" type="number" step="any" required min={-85} max={85}/></label>
        <label>{en?'Longitude':'Kinh độ'}<input name="lng" type="number" step="any" required min={-180} max={180}/></label>
      </>:field==='merge'?<label>{en?'Keep place ID':'Mã điểm giữ lại'}<input name="into" maxLength={128} required/></label>:
        field==='undo'?<p>{en?'Reverse revision':'Đảo thay đổi phiên bản'} {revision}</p>:
        <label key={field}>{label(field)}<input name="value" minLength={2} maxLength={100} required/></label>}
      <label>{en?'Source ID':'Mã nguồn'}<input name="reference" required maxLength={128} pattern="[a-zA-Z0-9_\-]+"/></label>
      <label>{en?'Checked on':'Ngày kiểm'}<input name="checkedAt" type="date" required/></label>
      <button className="tm-admin-action" disabled={locked}>{en?'Preview impact':'Xem ảnh hưởng'}</button>
    </fieldset>
    {invalid && <p role="alert">{en?'Check all fields.':'Kiểm tra lại dữ liệu.'}</p>}
    <Problem error={load.error}/>
  </form>;
}
