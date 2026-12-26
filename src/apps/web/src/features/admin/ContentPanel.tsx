import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {ChevronLeft,CheckCircle2,Circle} from 'lucide-react';
import type {z} from 'zod';
import type {batchSummary,contentPage,contentDetail,contentReply,qualitySnapshot,EditorialGuide} from '@tripmate/api-contract/admin';
import {api,operationKey,useMutation,useResource,TripMateError} from '@/lib/api';
import {useLanguage,useTranslate} from '@/lib/language';

const content='/v1/admin/content';
const names:Record<string,string>={
  draft:'Nháp',pending:'Chờ duyệt',published:'Đã đăng',withdrawn:'Đã thu hồi',approval:'Chờ xuất bản',
  total:'Tổng bản',rights:'Còn quyền ảnh',summary:'Có điểm đến và tóm tắt',itinerary:'Có lịch theo ngày',
  distinct:'Có ba điểm khác nhau',tips:'Có kinh nghiệm',approved:'Đã duyệt',indexed:'Đã lập chỉ mục',
  index:'Đang chờ chỉ mục',save:'Lưu nháp',review:'Gửi duyệt',withdraw:'Thu hồi',publish:'Xuất bản',
  import:'Nhập lô',return:'Trả lại',format:'Sai định dạng',duplicate:'Trùng mã trong lô',exists:'Đã có mã này',
  'unknown-place':'Mã địa điểm không có trong danh mục','illustration-required':'Ảnh ngoài lịch cần nhãn minh họa',
};
const missing:Record<string,string>={
  rights:'Chưa đủ quyền sử dụng ảnh',summary:'Thiếu tóm tắt',itinerary:'Thiếu lịch theo ngày',distinct:'Chưa đủ ba điểm khác nhau',
  tips:'Thiếu kinh nghiệm',approval:'Chờ xuất bản',index:'Chưa vào chỉ mục',indexed:'Đã vào Khám phá',
};
const missingEn:Record<string,string>={
  rights:'Check image rights',summary:'Summary missing',itinerary:'Daily plan missing',distinct:'Fewer than three distinct stops',
  tips:'No tips',approval:'Awaiting publication',index:'Not indexed',indexed:'Indexed',
};
function useCopy(){
  const en=useLanguage(s=>s.language==='en');
  return {en,word:(key:string)=>en?key[0].toUpperCase()+key.slice(1):names[key]??key};
}
function ErrorText({error}:{error?:Error}){
  const {en}=useCopy();
  if(!error)return null;
  const conflict=error instanceof TripMateError && error.status===409;
  return <p role="alert">{conflict?(en?'This item changed. Reload before saving.':'Bản này đã thay đổi. Tải lại trước khi lưu.'):
    (en?'Check the fields and access.':'Hãy kiểm tra dữ liệu và quyền truy cập.')}</p>;
}
function useReceipt(){
  const last=useRef({text:'',operationId:''});
  return (data:unknown)=>{
    const text=JSON.stringify(data);
    if(last.current.text!==text)last.current={text,operationId:operationKey()};
    return last.current.operationId;
  };
}

function ImportPanel({refresh}:{refresh:()=>void}){
  const {en,word}=useCopy();
  const [text,set]=useState('');
  const [review,show]=useState<z.infer<typeof batchSummary>>();
  const receipt=useReceipt();
  const run=useMutation(async(data:FormData)=>{
    const lines=text.trim().split(/\r?\n/);
    const body={lines,reason:String(data.get('reason')).trim()};
    const result=await api<z.infer<typeof batchSummary>>(content+(review?'/import':'/preview'),{
      method:'POST',body:review?{...body,operationId:receipt(body)}:{lines},
    });
    show(result);
    if(result.saved)refresh();
  });
  return <details className="tm-content-import">
    <summary>{en?'Import drafts':'Nhập bản nháp'}</summary>
    <form className="tm-admin-command" onSubmit={e=>{e.preventDefault();void run.run(new FormData(e.currentTarget))}}>
      <label>{en?'One JSON object per line, up to 20':'Mỗi dòng một đối tượng JSON, tối đa 20 dòng'}
        <textarea rows={6} value={text} disabled={run.pending} required onChange={e=>{show(undefined);set(e.target.value)}}/>
      </label>
      {review && <div className="tm-admin-import-preview" role="status">
        {review.rows.map(row=><p key={row.line}>{row.line} · {row.code} · {row.errors.length?
          row.errors.map(word).join(', '):row.ready?(en?'Eligible':'Đủ tiêu chí'):(en?'Draft':'Cần bổ sung')}</p>)}
        {!!review.saved && <strong>{review.repeated?(en?'Already imported':'Đã nhập trước đó'):(en?'Drafts saved':'Đã lưu nháp')} · {review.saved}</strong>}
      </div>}
      {review && !review.saved && !review.rows.some(r=>r.errors.length) &&
        <label>{en?'Reason':'Lý do'}<input name="reason" minLength={8} maxLength={200} required/></label>}
      <ErrorText error={run.error}/>
      {!review?.saved && <button className="tm-admin-action" disabled={run.pending || review?.rows.some(r=>!!r.errors.length)}>
        {review?(en?'Confirm import':'Xác nhận nhập'):(en?'Check rows':'Kiểm tra từng dòng')}</button>}
    </form>
  </details>;
}
type Detail=z.infer<typeof contentDetail>;
function Card({data}:{data:Detail}){
  const {en,word}=useCopy();
  const t=useTranslate();
  const {guide:g}=data;
  return <article className="tm-admin-change">
    <strong>{g.title} · v{data.version}</strong>
    <small>{g.destination} · {word(data.state)} · {g.source}</small>
    {data.rights && <img src={data.photo} className="tm-admin-proof" alt={g.cover.alt}/>}
    <small>{g.cover.illustration && (en?'Illustration · ':'Minh họa · ')}{data.attribution} · {data.license} · {g.cover.expiresAt}</small>
    {!data.rights && <p role="status">{en?'Check rights, expiry, licence and description.':'Kiểm tra quyền ảnh, hạn dùng, giấy phép và mô tả.'}</p>}
    <p>{g.summary}</p><p>{g.tips}</p>
    {g.itinerary.map((day,i)=><p key={i}>{day.label} · {day.placeIds.join(' → ')}</p>)}
    <ul className="tm-admin-criteria">{data.criteria.map((rule,i)=>{
      const Icon=rule.met?CheckCircle2:Circle;
      return <li key={rule.name} data-met={rule.met}><Icon size={17} aria-label={t(rule.met?'Đã đạt':'Còn thiếu')}/>
        {t(rule.name)}{i===2?' · '+Math.min(3,data.distinct)+'/3':''}</li>;
    })}</ul>
    {data.intent && <p>{word(data.intent==='review'?'publish':'withdraw')} · {en?'One guide. Prior editions are retained.':'Một cẩm nang. Lịch sử phiên bản được giữ lại.'}</p>}
  </article>;
}
export function ContentDiff({code,ready,version}:{code:string;ready:(n:number)=>void;version:number}){
  const query=useResource<Detail>(content+'/'+code);
  const data=query.data;
  useEffect(()=>{if(data)ready(version)},[data,ready,version]);
  return data?<Card data={data}/>:<ErrorText error={query.error}/>;
}
function Edit({data,refresh}:{data:Detail;refresh:()=>void}){
  const {en,word}=useCopy();
  const {guide:g}=data;
  const navigate=useNavigate();
  const receipt=useReceipt();
  const [dirty,mark]=useState(false);
  const submit=useMutation(async({action,form}:{action:string;form:FormData})=>{
    const value=(key:string)=>String(form.get(key)??'').trim();
    const guide:EditorialGuide={...g,title:value('title'),summary:value('summary'),tips:value('tips'),source:value('source'),
      rights:form.has('rights'),itinerary:g.itinerary.map((day,i)=>({...day,placeIds:value('day'+i).split(',').map(id=>id.trim())})),
      cover:{placeId:value('cover'),license:value('license'),alt:value('alt'),expiresAt:value('expiry'),illustration:form.has('illustration')}};
    const body={action,expectedVersion:data.version,reason:value('reason'),...(action==='save' && {guide})};
    const result=await api<z.infer<typeof contentReply>>(content+'/'+g.code+'/changes',{
      method:'POST',body:{...body,operationId:receipt(body)},
    });
    if(result.linked)navigate('/admin/cases/'+result.linked);
    else refresh();
  });
  return <form className="tm-admin-command" onChange={e=>{if(e.target.getAttribute('name')!=='reason')mark(true)}}
    onSubmit={e=>{
      e.preventDefault();
      const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')??'save';
      void submit.run({action,form:new FormData(e.currentTarget)});
    }}>
    <label>{en?'Title':'Tiêu đề'}<input name="title" defaultValue={g.title} required maxLength={120}/></label>
    <label>{en?'Summary':'Tóm tắt'}<textarea name="summary" defaultValue={g.summary} maxLength={1200}/></label>
    {g.itinerary.map((day,i)=><label key={i}>{day.label} · {en?'Place IDs separated by commas':'Mã điểm cách nhau bằng dấu phẩy'}
      <input required name={'day'+i} defaultValue={day.placeIds.join(', ')}/></label>)}
    <label>{en?'Tips':'Kinh nghiệm'}<textarea name="tips" defaultValue={g.tips} maxLength={1200}/></label>
    <fieldset className="tm-pin-fields">
      <label>{en?'Source ID':'Mã nguồn'}<input name="source" defaultValue={g.source} required/></label>
      <label>{en?'Cover place ID':'Mã địa điểm ảnh bìa'}<input name="cover" defaultValue={g.cover.placeId} required/></label>
      <label>{en?'Image description':'Mô tả ảnh'}<input name="alt" defaultValue={g.cover.alt} maxLength={180}/></label>
      <label>{en?'Licence':'Giấy phép'}<input name="license" defaultValue={g.cover.license}/></label>
      <label>{en?'Last permitted day':'Hạn dùng ảnh'}<input name="expiry" type="date" defaultValue={g.cover.expiresAt} required/></label>
      <label className="tm-check"><input name="illustration" type="checkbox" defaultChecked={g.cover.illustration}/>{en?'Illustration':'Ảnh minh họa'}</label>
      <label className="tm-check"><input name="rights" type="checkbox" defaultChecked={g.rights}/>{en?'Rights confirmed':'Đã kiểm tra quyền ảnh'}</label>
    </fieldset>
    <label>{en?'Reason':'Lý do'}<input name="reason" required minLength={8} maxLength={200}/></label>
    <ErrorText error={submit.error}/>
    <div className="tm-admin-actions">
      <button value="save" disabled={submit.pending || !dirty}>{word('save')}</button>
      <button className="tm-admin-action" value="review" disabled={submit.pending || dirty || !data.ready}>{word('review')}</button>
      {data.live && <button value="withdraw" disabled={submit.pending || dirty}>{word('withdraw')}</button>}
    </div>
  </form>;
}

export function ContentPanel({edit,code}:{edit:boolean;code?:string}){
  const {en,word}=useCopy();
  const [params,set]=useSearchParams();
  const list=useResource<z.infer<typeof contentPage>>(code?null:content+'?'+params);
  const detail=useResource<Detail>(code?content+'/'+encodeURIComponent(code):null);
  const data=detail.data;
  return <section className="tm-admin-detail">
    <Link to={code?'/admin/content'+(params.size?'?'+params:''):'/admin'}><ChevronLeft size={18}/>{code?(en?'Content':'Nội dung'):(en?'Queue':'Hàng đợi')}</Link>
    <h1>{en?'Guides and media':'Cẩm nang và hình ảnh'}</h1>
    {!code && edit && <ImportPanel refresh={list.refresh}/>}
    {(list.loading || detail.loading) && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    <ErrorText error={list.error??detail.error}/>
    {list.data && !code && <>
      <form className="tm-admin-command" onSubmit={e=>{
        e.preventDefault();const code=String(new FormData(e.currentTarget).get('code')).trim();set(code?{code}:{});
      }}><label>{en?'Guide code':'Mã cẩm nang'}<input name="code" type="search" defaultValue={params.get('code')??''}/></label></form>
      {!list.data.items.length && <p>{en?'No guides yet.':'Chưa có cẩm nang.'}</p>}
      {list.data.items.map(row=><article key={row.guide.code} className="tm-admin-place">
        <Link to={'/admin/content/'+row.guide.code+(params.size?'?'+params:'')}>{row.guide.code} · {row.guide.title}</Link>
        <small>{word(row.state)} · {row.distinct} {en?'distinct stops':'điểm khác nhau'} · {row.rights?row.license:(en?'Check rights':'Kiểm tra quyền ảnh')}</small>
      </article>)}
      {list.data.next && <button onClick={()=>set({after:list.data!.next!})}>{en?'Next page':'Trang sau'}</button>}
    </>}
    {data && <>
      <Card data={data}/>
      {data.live && <Link to={'/guides/'+data.guideId}>{en?'View published edition':'Xem bản đã đăng'}</Link>}
      {data.linked?<Link to={'/admin/cases/'+data.linked}>{en?'Review':'Xét duyệt'} · {data.linked}</Link>:
        edit && <Edit key={data.version} data={data} refresh={detail.refresh}/>}
      <h2>{en?'Version history':'Lịch sử phiên bản'}</h2>
      <ol>{data.history.map(item=><li key={item.version}>v{item.version} · {word(item.action)} · {new Date(item.at).toLocaleString(en?'en-GB':'vi-VN')}</li>)}</ol>
    </>}
  </section>;
}

export function SourceQuality({edit,ranking}:{edit:boolean;ranking:boolean}){
  const {en,word}=useCopy();
  const [params,set]=useSearchParams();
  const query=useResource<z.infer<typeof qualitySnapshot>>('/v1/admin/quality/sources?'+params);
  const view=query.data;
  return <section className="tm-admin-detail">
    <Link to="/admin"><ChevronLeft size={18}/>{en?'Queue':'Hàng đợi'}</Link>
    <h1>{en?'Discovery quality':'Chất lượng Khám phá'}</h1>
    {ranking && <Link to="/admin/ranking">{en?'Ranking experiments':'Thử nghiệm xếp hạng'}</Link>}
    <form className="tm-admin-filters tm-source-filter" onSubmit={e=>{
      e.preventDefault();const prefix=String(new FormData(e.currentTarget).get('prefix')).trim();
      set(prefix?{prefix}:{});
    }}>
      <label>{en?'Guide code prefix':'Đầu mã cẩm nang'}<input name="prefix" defaultValue={params.get('prefix')??''}/></label>
      <button>{en?'Filter':'Lọc'}</button>
    </form>
    <ErrorText error={query.error}/>
    {query.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    {view && <>
      <h2>{en?'Latest guide editions':'Bản biên tập mới nhất'}</h2>
      <small>{new Date(view.asOf).toLocaleString(en?'en-GB':'vi-VN')} · {view.sampled?(en?'First 100':'100 bản đầu'):(en?'All matches':'Tất cả kết quả')}</small>
      {view.counts.total===0?<p role="status">{en?'No source records.':'Chưa có dữ liệu nguồn.'}</p>:<>
        <ol className="tm-admin-funnel">
          {(['total','rights','summary','itinerary','distinct','tips','approved','indexed'] as const).map(key=>
            <li key={key}><span>{word(key)}</span><strong>{view.counts[key]}</strong>
              <meter aria-label={word(key)} value={view.counts[key]} min={0} max={view.counts.total}/></li>)}
        </ol>
        <p>{en?'Destinations':'Điểm đến'} · {view.counts.areas} · {en?'Illustrations':'Ảnh minh họa'} · {view.counts.indexed?
          (view.counts.illustrations/view.counts.indexed).toLocaleString(en?'en-GB':'vi-VN',{style:'percent',maximumFractionDigits:1}):'—'}</p>
        {view.cases.map(row=><article className="tm-admin-place" key={row.code}>
          {edit?<Link to={'/admin/content/'+row.code}>{row.code} · {row.title}</Link>:<strong>{row.code} · {row.title}</strong>}
          <small>{word(row.state)} · {(en?missingEn:missing)[row.reason]??word(row.reason)}</small>
        </article>)}
      </>}
    </>}
  </section>;
}
