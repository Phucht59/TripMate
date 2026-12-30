import {InsightsPanel} from './InsightsPanel';
import {OperationsPanel,Retest} from './OperationsPanel';
import {RankingPanel,RankingDiff} from './RankingPanel';
import {ContentDiff,ContentPanel,SourceQuality} from './ContentPanel';
import {PlacesPanel,PinDiff,PlaceProposal} from './PlacesPanel';
import {AccessDiff,Audit,Directory} from './AccessPanel';
import {confirmAccess} from './passkey';
import {useRef,useState,useEffect} from 'react';
import {Link,useMatch,useSearchParams,useLocation} from 'react-router-dom';
import {ChevronLeft,ChevronRight,RotateCw,Search} from 'lucide-react';
import {caseKind,caseState,staffRegion,type CasePage,type CaseDetail,type CaseCommand,type CaseRow,type StaffSession,type AdminModule} from '@tripmate/api-contract/admin';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';

const areas:Record<CaseRow['kind'],AdminModule>={
  user:'AD-02',report:'AD-03',appeal:'AD-03',pin:'AD-04',content:'AD-05',ranking:'AD-06',
  privacy:'AD-07',incident:'AD-08',cost:'AD-09',access:'AD-10',
};
const words:Record<string,string>={
  all:'Tất cả',open:'Đang mở',today:'Đến hạn hôm nay',unassigned:'Chưa giao',overdue:'Quá hạn',closed:'Đã đóng',
  user:'Hỗ trợ',report:'Báo cáo',appeal:'Kháng nghị',pin:'Địa điểm',content:'Nội dung',ranking:'Khám phá',
  privacy:'Quyền riêng tư',incident:'Sự cố',cost:'Chi phí',access:'Phân quyền',
  received:'Mới nhận',triaged:'Đã phân loại',assigned:'Đã giao',investigating:'Đang xác minh',proposed:'Đã đề xuất',
  pending:'Chờ duyệt',returned:'Trả lại',approved:'Đã duyệt',applying:'Đang thi hành',remediation:'Chờ khắc phục',
  applied:'Đã thi hành',verified:'Đã xác minh',VN:'Cả nước',north:'Miền Bắc',central:'Miền Trung',south:'Miền Nam',
  receive:'Tiếp nhận',triage:'Phân loại',assign:'Giao việc',investigate:'Bắt đầu xác minh',propose:'Đề xuất',
  submit:'Gửi duyệt',return:'Trả lại',approve:'Phê duyệt',apply:'Thi hành',verify:'Xác minh kết quả',
  post:'Bài viết',guide:'Cẩm nang',profile:'Hồ sơ',review:'Đánh giá',hold:'Tạm ẩn',dismiss:'Không đủ căn cứ',uphold:'Giữ nguyên quyết định',
  close:'Đóng vụ việc',reopen:'Mở lại',restore:'Phục hồi',
};
const english:Record<string,string>={today:'Due today',pin:'Places',ranking:'Discovery',access:'Staff access',VN:'National',apply:'Implement'};
function useLabels(){
  const en=useLanguage(s=>s.language==='en');
  const label=(key:string)=>en?english[key]??key.charAt(0).toUpperCase()+key.slice(1):words[key]??key;
  const time=(stamp:number)=>new Date(stamp).toLocaleString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh',
    day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  return {en,label,time};
}
type Session=Extract<StaffSession,{active:true}>;
export function Queue({session,refresh}:{session:Session;refresh:()=>void}){
  const {en,label,time}=useLabels();
  const [params,setParams]=useSearchParams();
  const id=useMatch('/admin/cases/:id')?.params.id;
  const contentPage=useMatch('/admin/content/:code?');
  const insights=useMatch('/admin/insights');
  const operations=useMatch('/admin/operations');
  const ranking=useMatch('/admin/ranking');
  const quality=useMatch('/admin/quality');
  const national=session.staff.regions.includes('VN');
  const edit=national && session.staff.roles.some(role=>role==='places'||role==='moderation');
  const viewContent=national && session.modules.includes('AD-05');
  const viewQuality=national && (viewContent || session.modules.includes('AD-06'));
  const placesPage=useMatch('/admin/places');
  const fromPlaces=useLocation().state?.places;
  const staffPage=useMatch('/admin/access');
  const auditPage=useMatch('/admin/audit');
  const manage=session.staff.roles.includes('access') && session.staff.regions.includes('VN');
  const filter=params.toString();
  const page=useResource<CasePage>(id || staffPage || auditPage || placesPage || contentPage || insights || operations || ranking || quality?null:'/v1/admin/cases?'+filter);
  const data=page.data;
  const period=params.get('period')||'all';
  const change=(key:string,value:string)=>{
    const next=new URLSearchParams(params);
    if(key!=='after')next.delete('after');
    if(key==='sameOwner')next.delete('mine');
    if(key==='mine')next.delete('sameOwner');
    if(value)next.set(key,value);
    else next.delete(key);
    setParams(next);
  };
  if(contentPage && viewContent)return <ContentPanel key={contentPage.params.code} edit={edit} code={contentPage.params.code}/>;
  const viewRanking=national && session.modules.includes('AD-06');
  if(insights && national && session.modules.includes('AD-09'))return <InsightsPanel/>;
  if(operations && national && session.modules.includes('AD-08'))return <OperationsPanel/>;
  if(ranking && viewRanking)return <RankingPanel edit={session.staff.roles.includes('analysis')}/>;
  if(quality && viewQuality)return <SourceQuality edit={viewContent} ranking={viewRanking}/>;
  if(placesPage && session.modules.includes('AD-04'))return <PlacesPanel edit={session.staff.roles.includes('places')}/>;
  if(staffPage && manage)return <Directory session={session} refresh={refresh}/>;
  if(auditPage && manage)return <Audit session={session} refresh={refresh}/>;
  if(placesPage || staffPage || auditPage || insights || operations || ranking || quality || contentPage)return <p role="alert">{en?'Access denied':'Bạn không có quyền truy cập.'}</p>;
  if(id)return <Detail key={id} id={id} session={session} refresh={refresh} back={typeof fromPlaces==='string'?'/admin/places?'+fromPlaces:'/admin'+(filter?'?'+filter:'')}/>;
  const filters:[string,string,string[]][]=[
    ['kind',en?'Category':'Phân hệ',caseKind.options.filter(k=>session.modules.includes(areas[k]))],
    ['priority',en?'Priority':'Ưu tiên',['P0','P1','P2']],
    ['region',en?'Region':'Khu vực',staffRegion.options.filter(key=>session.staff.regions.includes('VN') || session.staff.regions.includes(key))],
    ['state',en?'Status':'Trạng thái',caseState.options],
  ];
  return <div className="tm-admin-work">
    <aside>
      <h1>{en?'Work queue':'Hàng đợi'}</h1>
      <div className="tm-admin-periods">
        {(['all','overdue','today','open','unassigned','closed'] as const).map(key=>
          <button type="button" key={key} aria-pressed={period===key} onClick={()=>change('period',key)}>
            {label(key)}<span>{data?.counts[key]??'–'}</span>
          </button>)}
      </div>
      <button type="button" aria-pressed={params.get('mine')==='1'}
        onClick={()=>change('mine',params.has('mine')?'':'1')}>
        {en?'Assigned to me':'Việc của tôi'}
      </button>
      <div className="tm-admin-tools">
      {national && session.modules.includes('AD-09') && <nav className="tm-admin-staff-links">
        <Link to="/admin/insights">{en?'Product and costs':'Sản phẩm và chi phí'}</Link>
      </nav>}
      {national && session.modules.includes('AD-08') && <nav className="tm-admin-staff-links">
        <Link to="/admin/operations">{en?'Operations':'Vận hành'}</Link>
      </nav>}
      {session.modules.includes('AD-02') && <nav className="tm-admin-staff-links">
        <Link to="/admin?kind=user">{en?'Account support':'Hỗ trợ tài khoản'}</Link>
      </nav>}
      {session.modules.includes('AD-07') && <nav className="tm-admin-staff-links">
        <Link to="/admin?kind=privacy">{en?'Data requests':'Yêu cầu dữ liệu'}</Link>
      </nav>}
      {session.modules.includes('AD-04') && <nav className="tm-admin-staff-links">
        <Link to="/admin/places">{en?'Places and maps':'Địa điểm và bản đồ'}</Link>
      </nav>}
      {viewQuality && <nav className="tm-admin-staff-links">
        {viewContent && <Link to="/admin/content">{en?'Guides and media':'Cẩm nang và hình ảnh'}</Link>}
        <Link to="/admin/quality">{en?'Discovery quality':'Chất lượng Khám phá'}</Link>
      </nav>}
      {manage && <nav className="tm-admin-staff-links">
        <Link to="/admin/access">{en?'Staff access':'Phân quyền nhân viên'}</Link>
        <Link to="/admin/audit">{en?'Audit log':'Nhật ký quản trị'}</Link>
      </nav>}
      </div>
    </aside>
    <section>
      <header>
        <h2>{period==='all'?(en?'All cases':'Tất cả vụ việc'):label(period)}</h2>
        <button type="button" onClick={page.refresh} aria-label={en?'Refresh':'Làm mới'}><RotateCw size={18}/></button>
      </header>
      <div className="tm-admin-filters">
        <form key={params.get('search')} onSubmit={e=>{
          e.preventDefault();change('search',String(new FormData(e.currentTarget).get('id')).trim().toUpperCase());
        }}>
          <Search size={18} aria-hidden/><input type="search" name="id" aria-label={en?'Case ID':'Mã vụ việc'}
            placeholder={en?'Case ID':'Mã vụ việc'} defaultValue={params.get('search')??''}
            pattern="[a-zA-Z]{2,4}-[a-zA-Z0-9]{2,24}" maxLength={29}/>
        </form>
        {filters.map(([key,title,options])=><select key={key} aria-label={title} value={params.get(key)??''} onChange={e=>change(key,e.target.value)}>
          <option value="">{title}</option>
          {options.map(option=><option key={option} value={option}>{label(option)}</option>)}
        </select>)}
        {filter && <button onClick={()=>setParams({})}>{en?'Clear filters':'Xóa bộ lọc'}</button>}
      </div>
      <details className="tm-queue-more" open={!!(params.get('from')||params.get('to')||params.get('sameOwner'))}>
        <summary>{en?'Due dates and assignee':'Hạn xử lý và người nhận'}</summary>
        <form className="tm-admin-command" key={filter} onSubmit={e=>{
          e.preventDefault();const values=new FormData(e.currentTarget);
          const next=new URLSearchParams(params);
          for(const field of ['from','to','sameOwner']){
            const value=String(values.get(field)??'');
            if(value)next.set(field,value);else next.delete(field);
          }
          next.delete('after');if(next.has('sameOwner'))next.delete('mine');setParams(next);
        }}>
          <fieldset className="tm-pin-fields">
            <label>{en?'Due from':'Hạn từ ngày'}<input type="date" name="from" defaultValue={params.get('from')??''}/></label>
            <label>{en?'Due through':'Hạn đến ngày'}<input type="date" name="to" defaultValue={params.get('to')??''}/></label>
            <label>{en?'Same assignee as case':'Cùng người nhận với vụ'}<input name="sameOwner" defaultValue={params.get('sameOwner')??''}
              placeholder={en?'Case code':'Mã vụ'} pattern="[A-Z]{2,4}-[A-Z0-9]{2,24}" maxLength={29}/></label>
            <button className="tm-admin-action">{en?'Apply filters':'Áp dụng bộ lọc'}</button>
          </fieldset>
          <small>{en?'Dates use GMT+7. Use a case already assigned in your scope.':'Ngày theo GMT+7. Nhập mã vụ đã giao trong phạm vi của bạn.'}</small>
        </form>
      </details>
      {page.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
      {page.error && <Failure error={page.error} retry={()=>{refresh();page.refresh()}}/>}
      {data && <>
        <p className="tm-admin-stamp">{en?'Updated':'Cập nhật'} {time(data.asOf)} · GMT+7</p>
        {!data.items.length && <p role="status">{en?'No matching cases.':'Chưa có vụ việc phù hợp.'}</p>}
        <ul className="tm-admin-rows">{data.items.map(row=><li key={row.id}>
          <Link to={'/admin/cases/'+row.id+(filter?'?'+filter:'')}>
            <span className="tm-admin-code">{row.id}<small>{row.priority}</small></span>
            <span><strong>{row.title}</strong><small>{label(row.region)} · {row.assignee??label('unassigned')}</small></span>
            <span>{label(row.state)}</span>
            <time dateTime={new Date(row.dueAt).toISOString()} data-late={row.dueAt<data.asOf && row.state!=='closed'}>
              {row.dueAt<data.asOf && row.state!=='closed' && <small>{label('overdue')}</small>}{time(row.dueAt)}
            </time>
            <ChevronRight size={18} aria-hidden/>
          </Link>
        </li>)}</ul>
        {data.next && <button type="button" onClick={()=>change('after',data.next!)}>{en?'Next page':'Trang sau'}</button>}
      </>}
    </section>
  </div>;
}
function Failure({error,retry}:{error:Error;retry:()=>void}){
  const {en}=useLabels();
  const status=error instanceof TripMateError?error.status:0;
  return <div role="alert">
    {status===409?(en?'This case changed. Reload before continuing.':'Vụ việc đã thay đổi. Hãy tải lại trước khi tiếp tục.'):
      status===403?(en?'Access denied or session expired.':'Bạn không còn quyền hoặc phiên đã hết hạn.'):
      status===422?(en?'Check the action and evidence.':'Hãy kiểm tra thao tác và bằng chứng.'):
      (en?'Unable to complete the request.':'Chưa thể thực hiện yêu cầu.')}
    <button type="button" onClick={retry}>{en?'Reload':'Tải lại'}</button>
  </div>;
}

function CasePhoto({path,alt}:{path:string;alt:string}){
  const photo=useResource<Blob>(path,(url,signal)=>api(url,{binary:true,signal}));
  const image=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    if(!photo.data || !image.current)return;
    const source=URL.createObjectURL(photo.data);
    image.current.src=source;
    return ()=>URL.revokeObjectURL(source);
  },[photo.data]);
  if(photo.error)return <Failure error={photo.error} retry={photo.refresh}/>;
  return photo.data?<img className="tm-admin-proof" ref={image} alt={alt}/>:<span role="status">…</span>;
}
function Detail({id,back,session,refresh}:{id:string;back:string;session:Session;refresh:()=>void}){
  const {en,label,time}=useLabels();
  const path='/v1/admin/cases/'+encodeURIComponent(id);
  const query=useResource<CaseDetail>(path);
  const row=query.data;
  const [outcome,setOutcome]=useState<'hold'|'dismiss'|'restore'|'uphold'>();
  const [change,setChange]=useState('');
  const [reviewed,allowReview]=useState(0);
  const [choice,choose]=useState<CaseCommand['action']>();
  const [confirmed,setConfirmed]=useState('');
  const attempt=useRef<{input:string;operationId:string}|undefined>(undefined);
  const mutation=useMutation(async(command:Omit<CaseCommand,'operationId'>)=>{
    const input=JSON.stringify(command);
    if(input!==attempt.current?.input)attempt.current={input,operationId:operationKey()};
    if(['approve','return','restore','apply'].includes(command.action) && session.confirmUntil<=Date.now()){
      await confirmAccess();refresh();
    }
    await api(path+'/actions',{method:'POST',body:{...command,operationId:attempt.current.operationId}});
    setConfirmed(label(command.action));choose(undefined);query.refresh();
  },row);
  return <section className="tm-admin-detail">
    <Link to={back} replace><ChevronLeft size={18}/>{en?'Work queue':'Hàng đợi'}</Link>
    {query.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    {query.error && <Failure error={query.error} retry={()=>{refresh();query.refresh()}}/>}
    {row && <>
      <header className="tm-case-title">
        <p className="tm-admin-stamp"><span>{row.id}</span><strong>{row.priority}</strong>{label(row.region)}</p>
        <h1>{row.title}</h1>
        <p><b>{label(row.state)}</b><span>{row.assignee??label('unassigned')}</span>
          <time dateTime={new Date(row.dueAt).toISOString()}>{en?'Due':'Hạn'} {time(row.dueAt)} GMT+7</time>
        </p>
      </header>
      {confirmed && <p role="status">{en?'Recorded':'Đã ghi nhận'} · {confirmed}</p>}
      {!!row.evidence.length && <p className="tm-case-references">{en?'Evidence':'Bằng chứng'} · {row.evidence.join(', ')}</p>}
      {row.proof && <article className="tm-admin-change">
        <h2>{en?'Evidence':'Chứng cứ'} · {label(row.proof.type)}</h2>
        <p>{en?'Version':'Phiên bản'} {row.proof.revision} · {row.proof.mediaCount} {en?'photos':'ảnh'}</p>
        {!row.proof.current && <p role="alert">{en?'The source changed.':'Nguồn đã thay đổi.'}</p>}
        {row.proof.prior && <p>{en?'Original decision':'Quyết định gốc'} · {row.proof.prior}</p>}
        {row.proof.source && <p>{en?'Additional source':'Nguồn bổ sung'} · {row.proof.source}</p>}
        {row.proof.statement && <p>{row.proof.statement}</p>}
        {row.proof.excerpt && <div className="tm-case-reader">
          <small>{en?'Reported excerpt':'Trích đoạn bị báo cáo'}</small>
          <p>{row.proof.excerpt}</p>
        </div>}
        {row.proof.media?.map((id,i)=><CasePhoto key={id} path={path+'/photos/'+i} alt={(en?'Case photo ':'Ảnh trong vụ ')+row.id+' · '+(i+1)}/>)}
        {row.decision && <>
          <strong>{label(row.decision.outcome)}{row.decision.hours?' · '+row.decision.hours+(en?' hours':' giờ'):''}</strong>
          <p>{en?'Affects one item. A hold expires automatically and can be appealed.':'Ảnh hưởng một nội dung. Lệnh tạm ẩn tự hết hạn và có thể kháng nghị.'}</p>
        </>}
      </article>}
      {row.incident && <Retest proof={row.incident}/>}
      {row.support && <article className="tm-admin-change">
        <strong>{row.support.memberCode} · {row.support.enabled?(en?'Active':'Đang hoạt động'):(en?'Unavailable':'Không khả dụng')}</strong>
        <p>{row.support.active && row.support.until?(en?'Posting paused until ':'Tạm dừng đăng bài đến ')+time(row.support.until):
          (en?'No temporary posting restriction.':'Không có hạn chế đăng bài tạm thời.')}</p>
        {row.support.proposal && <strong>{row.support.proposal.action==='limit'?
          (row.support.proposal.category==='spam'?(en?'Repeated posts':'Nội dung đăng lặp'):(en?'Abusive content':'Nội dung gây tổn hại'))+
            ' · '+row.support.proposal.hours+(en?' hours':' giờ'):
          row.support.proposal.action==='restore'?(en?'Lift restriction':'Gỡ hạn chế'):(en?'No change':'Giữ nguyên quyền')}</strong>}
        <small>{en?'One account. Only new posts are affected. Access returns at expiry or on reviewed restoration.':
          'Một tài khoản. Chỉ ảnh hưởng bài đăng mới. Tự gỡ khi hết hạn hoặc sau khi duyệt phục hồi.'}</small>
        {row.support.notices.map(n=><small key={n.id}>{time(n.at)} · {n.id} · {en?n.action:({limit:'Tạm dừng',restore:'Đã gỡ',keep:'Giữ nguyên'})[n.action]}</small>)}
      </article>}
      {row.privacy && <article className="tm-admin-change">
        <strong>{en?'Request details':'Thông tin yêu cầu'}</strong>
        <dl className="tm-admin-facts">
          <div><dt>{en?'Verification':'Xác nhận'}</dt><dd>{row.privacy.verification==='session'?(en?'Signed-in owner':'Phiên chủ tài khoản'):(en?'Email confirmed':'Đã xác minh email')}</dd></div>
          <div><dt>{en?'Received':'Tiếp nhận'}</dt><dd>{time(row.privacy.createdAt)}</dd></div>
          <div><dt>{en?'Deadline':'Hạn xử lý'}</dt><dd>{time(row.privacy.deadline)}</dd></div>
          <div><dt>{en?'Status':'Trạng thái'}</dt><dd>{en?row.privacy.state:({available:'Còn hạn tải',expired:'Hết hạn tải',requested:'Đã tiếp nhận',processing:'Đang xử lý',completed:'Đã hoàn tất',cancelled:'Đã hủy yêu cầu'})[row.privacy.state]}</dd></div>
        </dl>
        <small>{en?'Only the owner has access to their personal data.':'Chỉ chủ tài khoản được truy cập dữ liệu cá nhân.'}</small>
      </article>}
      {row.kind==='pin' && session.staff.roles.some(r=>r==='places'||r==='operations'||r==='review') &&
        <PinDiff key={row.version} id={id} version={row.version} ready={allowReview}/>}
      {row.kind==='ranking' && row.sourceCode && <Link to={'/admin/quality?prefix='+row.sourceCode}>{en?'Inspect guide eligibility':'Kiểm tra điều kiện cẩm nang'} · {row.sourceCode}</Link>}
      {row.kind==='ranking' && !row.sourceCode && <RankingDiff key={row.version} id={id} version={row.version} ready={allowReview}/>}
      {row.kind==='content' && row.sourceCode && <ContentDiff key={row.version} code={row.sourceCode} version={row.version} ready={allowReview}/>}
      {row.kind==='access' && <AccessDiff id={id} version={row.version} ready={allowReview}/>}
      {((!['access','pin','content','ranking'].includes(row.kind)) || (row.kind==='ranking' && !!row.sourceCode) || reviewed===row.version) && !!row.actions.length && <div className="tm-admin-actions">
        {row.actions.map(action=><button key={action} type="button" disabled={mutation.pending} aria-pressed={choice===action}
          onClick={()=>{setConfirmed('');setOutcome(undefined);setChange('');choose(action)}}>{label(action)}</button>)}
      </div>}
      {choice==='propose' && row.kind==='pin' && row.actions.includes(choice)?
        <PlaceProposal id={id} busy={mutation.pending} save={(place,reason)=>void mutation.run({
          action:choice,place,reason,evidence:[place.source.reference],expectedVersion:row.version})}/>:
        choice && row.actions.includes(choice) && <form key={choice} className="tm-admin-command" onSubmit={e=>{
        e.preventDefault();
        const data=new FormData(e.currentTarget);
        void mutation.run({action:choice,reason:String(data.get('reason')).trim(),expectedVersion:row.version,
          ...(choice==='propose' && row.support && {support:change==='limit'?
            {action:'limit',revision:row.support.revision,hours:Number(data.get('hours')),category:data.get('category')==='spam'?'spam':'abuse'}:
            {action:change==='restore'?'restore':'keep',revision:row.support.revision}}),
          ...(choice==='propose' && outcome && {decision:{outcome,...(outcome==='hold' && {hours:Number(data.get('hours'))})}}),
          ...(data.get('assignee') && {assignee:String(data.get('assignee')).trim()}||{}),
          ...(data.get('evidence') && {evidence:[String(data.get('evidence')).trim()]}||{})});
      }}>
        {choice==='propose' && row.support && <>
          <label>{en?'Decision':'Quyết định'}<select name="support" required value={change} onChange={e=>setChange(e.target.value)}>
            <option value="">{en?'Choose an action':'Chọn phương án'}</option>
            <option value="keep">{en?'No change':'Giữ nguyên quyền'}</option>
            {row.support.active?<option value="restore">{en?'Lift restriction':'Gỡ hạn chế'}</option>:
              <option value="limit">{en?'Pause new posts':'Tạm dừng đăng bài mới'}</option>}
          </select></label>
          {change==='limit' && <>
            <label>{en?'Reason shown to account holder':'Lý do gửi đến người dùng'}<select required name="category" defaultValue="">
              <option value="">{en?'Choose a reason':'Chọn lý do'}</option>
              <option value="spam">{en?'Repeated posts':'Nội dung đăng lặp'}</option>
              <option value="abuse">{en?'Abusive content':'Nội dung gây tổn hại'}</option>
            </select></label>
            <label>{en?'Hours':'Số giờ'}<input name="hours" type="number" min="1" max="24" required defaultValue={1}/></label>
          </>}
        </>}
        {choice==='propose' && row.proof && <>
          <label>{en?'Decision':'Quyết định'}<select name="outcome" required value={outcome??''}
            onChange={e=>setOutcome(e.target.value as typeof outcome)}>
            <option value="">{en?'Choose an action':'Chọn phương án'}</option>
            {(row.kind==='report'?['hold','dismiss']:['restore','uphold']).map(value=>
              <option key={value} value={value} disabled={!row.proof?.current && value!=='dismiss'}>{label(value)}</option>)}
          </select></label>
          {outcome && <p className="tm-case-impact" role="status">{({
            hold:en?'If approved, the item will be hidden for the selected period.':'Khi được duyệt, nội dung sẽ tạm ẩn trong khoảng thời gian đã chọn.',
            dismiss:en?'Close the report without hiding the item.':'Đóng báo cáo, giữ nguyên nội dung.',
            restore:en?'If approved, lift the restriction. Original visibility still applies.':'Khi được duyệt, gỡ hạn chế và giữ phạm vi xem ban đầu.',
            uphold:en?'Keep the original decision.':'Giữ nguyên quyết định trước đó.'
          })[outcome]}</p>}
          {outcome==='hold' && <label>{en?'Hours':'Số giờ'}<input name="hours" type="number" min="1" max="168" required defaultValue={24}/></label>}
        </>}
        {choice==='assign' && <label>{en?'Staff ID':'Mã người nhận'}<input name="assignee" required defaultValue={session.staff.id}/></label>}
        {['propose','verify'].includes(choice) && <label>{en?'Evidence ID':'Mã bằng chứng'}<input name="evidence" defaultValue={choice==="propose" && row.proof?"EV-"+id:""} pattern="[A-Za-z0-9_\-]+" required/></label>}
        <label>{en?'Reason':'Lý do'}<textarea name="reason" rows={3} required minLength={8} maxLength={300}/></label>
        <small>{en?'At least 8 characters. Omit private information.':'Tối thiểu 8 ký tự. Không nhập thông tin riêng tư.'}</small>
        <button type="submit" className="tm-admin-action" disabled={mutation.pending}>{en?'Confirm':'Xác nhận'} · {label(choice)}</button>
      </form>}
      {mutation.error && <Failure error={mutation.error} retry={()=>{choose(undefined);refresh();query.refresh()}}/>}
      <h2>{en?'History':'Lịch sử'}</h2>
      <ol className="tm-case-history">{row.history.map(event=><li key={event.version}><time dateTime={new Date(event.at).toISOString()}>{time(event.at)}</time>{label(event.action)}</li>)}</ol>
    </>}
  </section>;
}
