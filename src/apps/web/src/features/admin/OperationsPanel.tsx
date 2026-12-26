import {Link} from 'react-router-dom';
import {ChevronLeft,RotateCw} from 'lucide-react';
import type {IncidentProof,OperationsView} from '@tripmate/api-contract/admin';
import {useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';

const components={
  preferences:'Tùy chọn',discovery:'Khám phá',community:'Cộng đồng',trips:'Chuyến đi',today:'Hôm nay',
  guides:'Cẩm nang',account:'Tài khoản',inbox:'Hộp thư',other:'Khác',
};
export function Retest({proof}:{proof:IncidentProof}){
  const en=useLanguage(s=>s.language==='en');
  const restore=proof.trigger==='restore';
  return <article className="tm-admin-change">
    <strong>QA · {proof.code} · {proof.team==='frontend'?(en?'Frontend':'Giao diện'):(en?'Platform':'Nền tảng')}</strong>
    <p>{restore?(en?'Fail preferences, retry and reconnect.':'Mô phỏng lỗi tùy chọn, thử lại và nối mạng.'):
      (en?'Open Today, reload the plan and change the trip.':'Mở Hôm nay, tải lại lịch rồi đổi chuyến.')}</p>
    <p>{restore?(en?'Cards after retry':'Thẻ sau thử lại'):(en?'Preparation buttons':'Nút chuẩn bị')} · {proof.before} → {proof.after}</p>
    <small>{proof.checks} {en?'checks':'lượt kiểm tra'} · {proof.passed?(en?'Passed':'Đã đạt'):(en?'Failed':'Chưa đạt')} · {proof.revision.slice(0,8)}</small>
    {!!proof.retries && <small>{en?'Additional requests':'Yêu cầu bổ sung'} · {proof.retries}</small>}
  </article>;
}
export function OperationsPanel(){
  const en=useLanguage(s=>s.language==='en');
  const query=useResource<OperationsView>('/v1/admin/operations');
  const view=query.data;
  const stamp=(at:number)=>new Date(at).toLocaleTimeString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
  return <section className="tm-admin-detail">
    <Link to="/admin"><ChevronLeft size={18}/>{en?'Work queue':'Hàng đợi'}</Link>
    <div className="tm-admin-person">
      <h1>{en?'Operations':'Vận hành'}</h1>
      <button onClick={query.refresh} disabled={query.loading} aria-label={en?'Refresh':'Cập nhật'}><RotateCw size={18}/></button>
    </div>
    {query.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    {query.error && <p role="alert">{en?'Cannot load operations. Check your access.':'Chưa tải được số liệu. Kiểm tra quyền truy cập.'}</p>}
    {view && <>
      <small>{en?'Test build':'Bản thử'} · {view.release} · {stamp(view.asOf)} GMT+7</small>
      <h2>{en?'Discovery jobs':'Tác vụ Khám phá'}</h2>
      <dl className="tm-ops-jobs">{([
        ['pending','Chờ','Pending'],['processing','Đang chạy','Running'],['failed','Lỗi','Failed'],['retries','Thử lại','Retries'],
      ] as const).map(([id,vi,label])=><div key={id}><dt>{en?label:vi}</dt><dd>{view.jobs[id]}</dd></div>)}</dl>
      <small>{en?'Retries count additional attempts on queued jobs':'Lượt thử lại tính từ lần thứ hai của tác vụ trong hàng đợi'}
        {view.jobs.sampled && (en?' · latest 200':' · 200 tác vụ mới nhất')}</small>
      <h2>{en?'API on this instance':'API trên máy thử'}</h2>
      <small>{stamp(view.from)} – {stamp(view.asOf)} GMT+7 · {en?'Since startup, up to 60 minutes':'Từ lúc khởi động, tối đa 60 phút'}</small>
      {!view.samples.length?<p>{en?'No requests yet.':'Chưa có yêu cầu.'}</p>:
        <div className="tm-ops-scroll" tabIndex={0} role="region" aria-label={en?'API by feature':'API theo chức năng'}>
          <table className="tm-rank-table">
            <thead><tr>{(en?['Area','Requests','4xx / 5xx','Avg / Max (ms)']:['Chức năng','Lượt','4xx / 5xx','TB / Đỉnh (ms)']).map(label=>
              <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{view.samples.map(row=><tr key={row.component}>
              <th scope="row">{en?row.component:components[row.component]}</th>
              <td>{row.requests}</td><td data-diff={row.errors>0}>{row.rejected} / {row.errors}</td>
              <td>{row.requests?Math.round(row.totalMs/row.requests):'—'} / {row.peakMs}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      <h2>{en?'QA incidents':'Sự cố trong kiểm thử'}</h2>
      {!view.incidents.length && <p>{en?'No recorded tests.':'Chưa có kết quả kiểm tra.'}</p>}
      {view.incidents.map(item=><div className="tm-ops-incident" key={item.id}>
        <Link to={'/admin/cases/'+item.id}>{item.id} · {item.priority} · {item.assignee??(en?'Unassigned':'Chưa giao')}</Link>
        <Retest proof={item.proof}/>
      </div>)}
      <Link to="/admin?kind=incident">{en?'All incidents':'Tất cả sự cố'}</Link>
    </>}
  </section>;
}
