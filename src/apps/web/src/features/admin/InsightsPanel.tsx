import {useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import type {Insights} from '@tripmate/api-contract/admin';
import {useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';

const names:Record<string,[string,string]>={
  pages:['Lượt tải trang','Page loads'],impressions:['Thẻ đã xem','Cards viewed'],images:['Ảnh mới','New images'],
  useful:['Phiên lưu hoặc lên lịch','Saved or scheduled sessions'],saved:['Phiên có lưu','Sessions with saves'],
  scheduled:['Đã lưu → lịch trong 7 ngày','Saved to schedule in 7 days'],ideas:['Đã lưu → ý tưởng trong 7 ngày','Saved to ideas in 7 days'],
  collaboration:['Nhóm cùng đóng góp','Collaborating groups'],openedToday:['Ngày dùng mục Hôm nay','Trip days with Today'],
  d1:['Quay lại ngày 1','Day 1 return'],d7:['Quay lại ngày 7','Day 7 return'],d30:['Quay lại ngày 30','Day 30 return'],
  secondTrip:['Chuyến thứ hai trong 90 ngày','Second trip in 90 days'],empty:['Phiên trống','Empty sessions'],
  singleAuthor:['Một tác giả ở trang đầu','One author on opening page'],hidden:['Phiên có ẩn','Sessions with hides'],
  reported:['Phiên có báo cáo','Sessions with reports'],errors:['Phiên có lỗi','Error sessions'],reversed:['Đảo quyết định','Appeals reversed'],
  requests:['Yêu cầu','Requests'],queries:['Truy vấn','Queries'],reads:['Lượt đọc','Reads'],writes:['Lượt ghi','Writes'],
  storageMB:['Lưu trữ (MB)','Storage (MB)'],egressKB:['Tải xuống (KB)','Egress (KB)'],uniqueImages:['Ảnh riêng biệt','Unique images'],
  inferences:['Lần nhận dạng','Inferences'],maps:['Bản đồ','Maps'],notices:['Thông báo','Notifications'],jobs:['Tác vụ nền','Background jobs'],
  external:['Dịch vụ ngoài','External services'],cacheHits:['Dùng bộ nhớ đệm','Cache hits'],deferred:['Tạm hoãn','Deferred'],
  'no-trip':['Chưa có chuyến','No trip'],before:['Chuẩn bị','Preparing'],during:['Đang đi','Travelling'],after:['Vừa về','Returned'],
  scenario:['Kịch bản mẫu','Simulation'],qa:['Kiểm thử','QA'],new:['Tài khoản mới','New account'],existing:['Đã sử dụng','Existing account'],
};
function useFormat(){
  const en=useLanguage(s=>s.language==='en');
  const locale=en?'en-GB':'vi-VN';
  const label=(name:string)=>names[name]?.[en?1:0]??name;
  const n=(value:number|null,places=2)=>value===null?'—':value.toLocaleString(locale,{maximumFractionDigits:places});
  return {en,n,label};
}
type Basis=keyof Insights['activity'];
function Overview({view}:{view:Insights}){
  const {en,n,label}=useFormat();
  const [base,select]=useState<Basis>('pages');
  const missing=en?'Unpriced':'Chưa có giá';
  const money=(amount:number|null)=>amount===null?missing:n(amount,6)+' '+view.filter.currency;
  const bases=Object.keys(view.activity) as Basis[];
  return <>
    <small>{label(view.filter.traffic)} · {view.events} {en?'events on':'sự kiện trong'} {view.days} {en?'days':'ngày'} · {en?'Through':'Chốt dữ liệu'} <time dateTime={view.asOf}>{new Date(view.asOf+'T12:00:00Z').toLocaleDateString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}</time></small>
    {view.events===0?<p role="status">{en?'No data for these filters.':'Chưa có dữ liệu theo bộ lọc này.'}</p>:<>
      <h2>{en?'Activity':'Hoạt động'}</h2>
      <dl className="tm-ops-jobs">{bases.map(key=><div key={key}><dt>{label(key)}</dt><dd>{n(view.activity[key])}</dd></div>)}</dl>
      <table className="tm-rank-table tm-rate-table">
        <caption>{en?'Outcomes and sample sizes':'Kết quả và cỡ mẫu'}</caption>
        <thead><tr><th scope="col">{en?'Metric':'Chỉ số'}</th><th scope="col">{en?'Sample':'Mẫu'}</th><th scope="col">{en?'Rate':'Tỷ lệ'}</th></tr></thead>
        <tbody>{view.rates.map(r=><tr key={r.name} data-rate={r.name}>
          <th scope="row">{label(r.name)}</th><td>{n(r.numerator)} / {n(r.denominator)}</td>
          <td>{r.ratio===null?'—':n(r.ratio*100,1)+'%'}</td></tr>)}</tbody>
      </table>
      <small>{en?'A dash means no eligible sample. Return and planning rates need the full observation window.':
        'Dấu gạch ngang là chưa có mẫu đủ điều kiện. Chỉ tính lượt quay lại và lên lịch khi đủ thời gian quan sát.'}</small>
      <p>{en?'Oldest open case':'Vụ chờ lâu nhất'} · {n(view.oldestCaseHours)} h<br/>
        {en?'Average pin repair':'Thời gian sửa ghim trung bình'} · {n(view.pinMeanHours)} h</p>
      <h2>{en?'Variable costs':'Chi phí theo mức dùng'}</h2>
      <article className="tm-admin-change">
        <strong data-estimate="total">{money(view.total)}</strong>
        <small>{en?'Simulated prices':'Đơn giá giả lập'} · {view.source.label} · {view.source.region} · {view.source.date}</small>
        <small>{en?'Fixed monthly cost':'Phí cố định tháng'} · {money(view.source.fixedMonthly)}</small>
      </article>
      <div className="tm-admin-command">
        <label>{en?'Scale per 1,000':'Quy đổi mỗi 1.000'}
          <select value={base} onChange={e=>select(e.target.value as Basis)}>
            {bases.map(key=><option key={key} value={key}>{label(key)}</option>)}
          </select>
        </label>
      </div>
      <table className="tm-rank-table">
        <caption>{en?'Units and prices':'Đơn vị sử dụng và giá'} · {view.source.currency}</caption>
        <thead><tr>{(en?['Resource','Units','Price','Scaled']:['Tài nguyên','Số đo','Đơn giá','Quy đổi']).map(k=><th key={k} scope="col">{k}</th>)}</tr></thead>
        <tbody>{view.unitCosts.map(c=><tr key={c.unit} data-unit={c.unit}><th scope="row">{label(c.unit)}</th>
          <td>{n(c.quantity)}</td><td>{c.price===null?missing:n(c.price,6)}</td><td>{n(c.basis[base])}</td></tr>)}</tbody>
      </table>
      <h2>{en?'30-day projections':'Dự tính 30 ngày'}</h2>
      <small>{en?'Usage scales with pages. Images use the observed duplication rate and the daily inference quota.':
        'Mức dùng tăng theo số trang. Ảnh tính theo tỷ lệ trùng trong mẫu và hạn mức nhận dạng mỗi ngày.'}</small>
      {view.scenarios.map(s=><article className="tm-admin-change" key={s.pages}>
        <strong>{n(s.pages)} {en?'pages':'lượt tải'} · {money(s.total)}</strong>
        <span>{n(s.images)} {en?'new images':'ảnh mới'} · {n(s.unique)} {en?'unique':'ảnh riêng biệt'} · {n(s.inferences)} {en?'inferences':'lần nhận dạng'}</span>
      </article>)}
    </>}
  </>;
}
export function InsightsPanel(){
  const {en,label}=useFormat();
  const [params,set]=useSearchParams();
  const query=useResource<Insights>('/v1/admin/insights?'+params);
  const options:[string,string,string[],boolean][]=[
    ['traffic',en?'Traffic':'Nguồn',['scenario','qa'],false],
    ['version',en?'Version':'Phiên bản',[...new Set([...(query.data?.versions??[]),...(params.has('version')?[params.get('version')!]:[])])],true],
    ['stage',en?'Trip stage':'Giai đoạn',['no-trip','before','during','after'],true],
    ['age',en?'Account':'Tài khoản',['new','existing'],true],
    ['currency',en?'Currency':'Tiền tệ',['VND','USD'],false],
  ];
  return <section className="tm-admin-detail tm-insights">
    <Link to="/admin"><ChevronLeft size={18}/>{en?'Work queue':'Hàng đợi'}</Link>
    <h1>{en?'Product and costs':'Sản phẩm và chi phí'}</h1>
    <p>{en?'Offline example with synthetic traffic and prices. No billing.':'Mô phỏng ngoại tuyến với sự kiện và đơn giá thử. Không phát sinh phí.'}</p>
    <form className="tm-admin-command" key={params.toString()} onSubmit={e=>{
      e.preventDefault();const next=new URLSearchParams();
      new FormData(e.currentTarget).forEach((v,k)=>{if(v)next.set(k,String(v))});
      set(next);
    }}>
      <fieldset className="tm-pin-fields">
        <label>{en?'From':'Từ ngày'}<input type="date" name="from" defaultValue={params.get('from')??''}/></label>
        <label>{en?'Through':'Đến ngày'}<input type="date" name="to" defaultValue={params.get('to')??''}/></label>
        {options.map(([key,title,values,any])=><label key={key}>{title}
          <select name={key} defaultValue={params.get(key)??(any?'':values[0])}>
            {any && <option value="">{en?'All':'Tất cả'}</option>}
            {values.map(value=><option key={value} value={value}>{label(value)}</option>)}
          </select></label>)}
        <button className="tm-admin-action" disabled={query.loading}>{en?'Apply filters':'Áp dụng bộ lọc'}</button>
      </fieldset>
      {params.size>0 && <button type="button" onClick={()=>set({})}>{en?'Clear filters':'Xóa bộ lọc'}</button>}
    </form>
    {query.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    {query.error && <p role="alert">{en?'Check access and date range.':'Kiểm tra khoảng ngày và quyền truy cập.'}</p>}
    {query.data && <Overview view={query.data}/>}
  </section>;
}
