import {useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import type {RankingIndex,RankingRequest,RankingComparison} from '@tripmate/api-contract/admin';
import {api,operationKey,TripMateError,useResource,useMutation} from '@/lib/api';
import {useLanguage} from '@/lib/language';
const path='/v1/admin/quality/';
const profiles={
  new:['Người mới','New visitor'],sea:['Thích biển','Beach'],mountain:['Thích núi','Mountains'],
  cafe:['Quán cà phê tại Đà Lạt','Cafés in Đà Lạt'],indoor:['Trong nhà','Indoors'],off:['Tắt cá nhân hóa','Personalization off'],
};
const useEn=()=>useLanguage(state=>state.language==='en');
type Pair=[string,string];
function Comparison({data}:{data:RankingComparison & {reason?:string}}){
  const en=useEn();
  const t=(pair:Pair|string[])=>pair[en?1:0];
  const rows:[Pair,number|string,number|string][]=[
    [['Thẻ mỗi trang','Page size'],data.before.pageSize,data.after.pageSize],
    [['Mức đa dạng','Diversity'],data.before.diversity,data.after.diversity],
    [['Đã kiểm tra trong mẫu','Sample checked'],data.actual.candidates,data.proposed.candidates],
    [['Thẻ hiển thị','Visible cards'],data.actual.cards,data.proposed.cards],
    [['Loại nội dung','Content types'],data.actual.types,data.proposed.types],
    [['Địa điểm','Places'],data.actual.places,data.proposed.places],
    [['Bài viết','Posts'],data.actual.posts,data.proposed.posts],
    [['Cẩm nang','Guides'],data.actual.guides,data.proposed.guides],
    [['Mẫu loại do trùng','Duplicate sample'],data.actual.duplicates,data.proposed.duplicates],
    [['Mẫu ngoài trang','Outside page'],data.actual.outsidePage,data.proposed.outsidePage],
    [['Lần gọi mô hình','Model calls'],data.actual.modelCalls,data.proposed.modelCalls],
  ];
  return <article className="tm-admin-change" aria-live="polite">
    <strong>{en?'Simulated profile':'Hồ sơ giả lập'} · {t(profiles[data.scenario])}</strong>
    <table className="tm-rank-table">
      <thead><tr><th scope="col">{en?'Metric':'Chỉ số'}</th><th scope="col">A · v{data.before.revision}</th><th scope="col">B · v{data.after.revision}</th></tr></thead>
      <tbody>{rows.map(([name,a,b])=><tr key={name[1]}><th scope="row">{t(name)}</th><td>{a}</td><td data-diff={a!==b}>{b}</td></tr>)}</tbody>
    </table>
    <small>{en?'Both variants use one snapshot. Exclusions are sampled.':'Hai phương án dùng cùng một bộ dữ liệu. Số thẻ bị loại chỉ tính trong mẫu.'}</small>
    {data.reason && <p>{data.reason}</p>}
    <strong>{data.action==='trial'?(en?'Trial share':'Tỷ lệ thử nghiệm')+' · '+data.after.percent+'%':
      (en?'End trial and restore':'Dừng thử và phục hồi')+' · v'+data.restoreRevision}</strong>
    {data.action==='trial' && <p>{en?'Guests and other accounts stay on':'Khách và tài khoản ngoài nhóm giữ'} v{data.before.revision}.
      {' '}{en?'Restore with a separate review':'Phục hồi qua một lượt duyệt độc lập'} · v{data.restoreRevision}</p>}
  </article>;
}
function ErrorText({error}:{error?:Error}){
  const en=useEn();
  if(!error)return null;
  return <p role="alert">{error instanceof TripMateError && error.status===409?
    (en?'Settings changed. Reload to compare again.':'Cấu hình đã thay đổi. Tải lại để so sánh.') :
    (en?'Check the changes and access.':'Kiểm tra quyền truy cập và thông số thay đổi.')}</p>;
}
export function RankingDiff({id,version,ready}:{id:string;version:number;ready:(n:number)=>void}){
  const query=useResource<RankingComparison & {reason:string}>(path+'proposals/'+id);
  useEffect(()=>{if(query.data)ready(version)},[query.data,ready,version]);
  return query.data?<Comparison data={query.data}/>:<ErrorText error={query.error}/>;
}
function Study({index,edit}:{index:RankingIndex;edit:boolean}){
  const en=useEn();
  const navigate=useNavigate();
  const {current,previous}=index;
  const [preview,set]=useState<{result:RankingComparison;input:RankingRequest;key:string}>();
  const compare=useMutation(async(form:FormData)=>{
    const input:RankingRequest={revision:current.revision,scenario:form.get('profile') as RankingRequest['scenario'],
      change:previous?{action:'rollback'}:{action:'trial',pageSize:Number(form.get('size')),percent:Number(form.get('percent')),diversity:Number(form.get('diversity'))}};
    set(undefined);
    const result=await api<RankingComparison>(path+'compare',{method:'POST',body:input});
    set({input,result,key:operationKey()});
  });
  const propose=useMutation(async(reason:string)=>{
    if(!preview)return;
    const {id}=await api<{id:string}>(path+'proposals',{method:'POST',body:{...preview.input,reason,operationId:preview.key}});
    navigate('/admin/cases/'+id);
  });
  const busy=compare.pending||propose.pending;
  return <>
    <div>
      <h2>{en?'Current settings':'Đang áp dụng'} · v{current.revision}</h2>
      <p>{current.pageSize} {en?'cards per page':'thẻ mỗi trang'} · {en?'Diversity':'Đa dạng'} {current.diversity}</p>
      {previous && <p>{en?'Trial':'Đang thử'} {current.percent}% · {en?'Previous version':'Bản trước'} v{previous.revision}</p>}
    </div>
    <form className="tm-admin-command" onChange={()=>set(undefined)} onSubmit={e=>{
      e.preventDefault();void compare.run(new FormData(e.currentTarget));
    }}>
      <label>{en?'Simulated profile':'Hồ sơ giả lập'}
        <select name="profile" disabled={busy}>{Object.entries(profiles).map(([id,title])=><option key={id} value={id}>{title[en?1:0]}</option>)}</select>
      </label>
      {!previous && <fieldset disabled={busy} className="tm-pin-fields">
        <label>{en?'Cards per page':'Thẻ mỗi trang'}<input name="size" type="number" min="1" max="20" required defaultValue={current.pageSize}/></label>
        <label>{en?'Diversity · 0 to 0.5':'Đa dạng · 0 đến 0,5'}<input name="diversity" type="number" min="0" max="0.5" step="0.01" required defaultValue={current.diversity}/></label>
        <label>{en?'Trial share · 1–25%':'Tỷ lệ thử · 1–25%'}<input name="percent" type="number" min="1" max="25" required defaultValue="5"/></label>
      </fieldset>}
      <ErrorText error={compare.error}/>
      <button className="tm-admin-action" disabled={busy}>{previous?(en?'Preview rollback':'Xem trước phục hồi'):(en?'Compare A/B':'So sánh A/B')}</button>
    </form>
    {preview && <>
      <Comparison data={preview.result}/>
      {edit && <form className="tm-admin-command" onSubmit={e=>{
        e.preventDefault();void propose.run(String(new FormData(e.currentTarget).get('reason')).trim());
      }}>
        <label>{en?'Reason':'Lý do'}<input name="reason" disabled={busy} required minLength={8} maxLength={200}/></label>
        <ErrorText error={propose.error}/>
        <button disabled={busy} className="tm-admin-action">{en?'Request independent review':'Gửi duyệt độc lập'}</button>
      </form>}
    </>}
    <h2>{en?'Version history':'Lịch sử phiên bản'}</h2>
    {!index.history.length && <p>{en?'No changes yet.':'Chưa có thay đổi.'}</p>}
    {index.history.map(h=><article key={h.revision} className="tm-admin-place">
      <strong>v{h.revision} · {new Date(h.at).toLocaleString(en?'en-GB':'vi-VN')}</strong>
      <small>{h.pageSize} {en?'cards':'thẻ'} · {en?'Diversity':'Đa dạng'} {h.diversity} · {h.percent?h.percent+'%':(en?'Standard':'Mặc định')}</small>
      {h.caseId!=='legacy' && <Link to={'/admin/cases/'+h.caseId}>{h.caseId}</Link>}
    </article>)}
  </>;
}
export function RankingPanel({edit}:{edit:boolean}){
  const en=useEn();
  const query=useResource<RankingIndex>(path+'ranking');
  return <section className="tm-admin-detail">
    <Link to="/admin/quality"><ChevronLeft size={18}/>{en?'Discovery quality':'Chất lượng Khám phá'}</Link>
    <h1>{en?'Ranking experiments':'Thử nghiệm xếp hạng'}</h1>
    {query.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    <ErrorText error={query.error}/>
    <button onClick={query.refresh} disabled={query.loading}>{en?'Reload':'Tải lại'}</button>
    {query.data && <Study key={query.data.current.revision} index={query.data} edit={edit}/>}
  </section>;
}
