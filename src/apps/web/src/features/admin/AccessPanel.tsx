import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ChevronLeft} from 'lucide-react';
import {staffRole,staffRegion,type StaffIdentity,type StaffSession,type reviewAccess,type logPage,type staffList} from '@tripmate/api-contract/admin';
import type {z} from 'zod';
import {api,operationKey,TripMateError,useMutation,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {confirmAccess} from './passkey';

type Session=Extract<StaffSession,{active:true}>;
const labels:Record<string,string>={support:'Hỗ trợ',moderation:'Kiểm duyệt',places:'Biên tập địa điểm',
  analysis:'Phân tích',operations:'Điều phối vận hành',review:'Duyệt độc lập',access:'Quản trị quyền',
  VN:'Cả nước',north:'Miền Bắc',central:'Miền Trung',south:'Miền Nam'};
function useStaffLabels(){
  const en=useLanguage(s=>s.language==='en');
  return {en,label:(key:string)=>en?key:labels[key]??key};
}
function Scope({staff}:{staff:StaffIdentity}){
  const {en,label}=useStaffLabels();
  return <p>{staff.enabled?staff.roles.map(label).join(', '):(en?'Disabled':'Đã khóa')} · {staff.regions.map(label).join(', ')}</p>;
}
export function AccessDiff({id,version,ready}:{id:string;version:number;ready:(value:number)=>void}){
  const {en}=useStaffLabels();
  const result=useResource<z.infer<typeof reviewAccess>>('/v1/admin/staff/changes/'+id);
  const change=result.data;
  useEffect(()=>{if(change)ready(version)},[change,version,ready]);
  return change?<div className="tm-admin-change">
    <strong>{change.before.id}</strong>
    <h3>{en?'Current scope':'Quyền hiện tại'}</h3><Scope staff={change.before}/>
    <h3>{en?'Proposed scope':'Quyền đề xuất'}</h3><Scope staff={change.after}/>
    <p>{change.reason}</p>
    <small>{en?'One staff member. Applying ends their current session. To restore, submit the previous scope for independent approval.':
      'Ảnh hưởng một nhân viên. Khi áp dụng, phiên đang mở sẽ kết thúc. Muốn phục hồi, gửi lại quyền cũ để người khác duyệt.'}</small>
  </div>:<p role="status">{result.error?(en?'Unable to load scope':'Chưa đọc được phạm vi'):(en?'Loading…':'Đang tải…')}</p>;
}
export function Directory({session,refresh}:{session:Session;refresh:()=>void}){
  const {en,label}=useStaffLabels();
  const [after,next]=useState('');
  const staff=useResource<z.infer<typeof staffList>>('/v1/admin/staff'+(after?'?after='+after:''));
  const [person,select]=useState<StaffIdentity>();
  const intent=useRef<{input:string;id:string}|undefined>(undefined);
  const navigate=useNavigate();
  const submit=useMutation(async(data:FormData)=>{
    if(!person)return;
    const body={target:person.id,expectedVersion:person.version,enabled:data.has('enabled'),
      roles:data.getAll('role'),regions:data.getAll('region'),reason:String(data.get('reason')).trim()};
    const input=JSON.stringify(body);
    if(intent.current?.input!==input)intent.current={input,id:operationKey()};
    if(session.confirmUntil<=Date.now()){await confirmAccess();refresh()}
    const result=await api<{id:string}>('/v1/admin/staff/changes',{method:'POST',body:{...body,operationId:intent.current.id}});
    navigate('/admin/cases/'+result.id);
  },person);
  return <section className="tm-admin-detail">
    <Back/>
    <h1>{en?'Staff access':'Phân quyền nhân viên'}</h1>
    <Link to="/admin/audit">{en?'Audit log':'Nhật ký quản trị'}</Link>
    {staff.loading && <p role="status">{en?'Loading…':'Đang tải…'}</p>}
    {staff.error && <button onClick={staff.refresh}>{en?'Retry':'Thử lại'}</button>}
    {person?<form key={person.id} className="tm-admin-command" onSubmit={event=>{
      event.preventDefault();void submit.run(new FormData(event.currentTarget));
    }}>
      <h2>{person.id}</h2>
      <label className="tm-check"><input type="checkbox" name="enabled" defaultChecked={person.enabled}/>{en?'Active':'Cho phép truy cập'}</label>
      <fieldset><legend>{en?'Roles':'Vai trò'}</legend>
        {staffRole.options.map(role=><label className="tm-check" key={role}><input type="checkbox" name="role" value={role}
          defaultChecked={person.roles.includes(role)}/>{label(role)}</label>)}
      </fieldset>
      <fieldset><legend>{en?'Regions':'Khu vực'}</legend>
        {staffRegion.options.map(region=><label className="tm-check" key={region}><input type="checkbox" name="region" value={region}
          defaultChecked={person.regions.includes(region)}/>{label(region)}</label>)}
      </fieldset>
      <label>{en?'Reason':'Lý do'}<textarea name="reason" required minLength={8} maxLength={300}/></label>
      <small>{en?'An independent reviewer must approve the change.':'Cần một người khác phê duyệt. Chọn cả nước hoặc các vùng cụ thể.'}</small>
      {submit.error && <p role="alert">{submit.error instanceof TripMateError && submit.error.status===409
        ?(en?'Access changed. Reload and check.':'Quyền đã thay đổi. Tải lại để kiểm tra.')
        :(en?'Check roles, regions and access.':'Kiểm tra lại vai trò, khu vực và quyền truy cập.')}</p>}
      <button className="tm-admin-action" disabled={submit.pending}>{en?'Request approval':'Gửi duyệt'}</button>
      <button type="button" onClick={()=>{select(undefined);staff.refresh()}}>{en?'Cancel':'Hủy'}</button>
    </form>:<>
      {staff.data?.items.map(item=><div className="tm-admin-person" key={item.id}>
        <div><strong>{item.id}</strong><Scope staff={item}/></div>
        {item.id!==session.staff.id && <button type="button" onClick={()=>select(item)}>{en?'Edit':'Chỉnh sửa'}</button>}
      </div>)}
      {staff.data?.next && <button onClick={()=>next(staff.data!.next!)}>{en?'Next page':'Trang sau'}</button>}
      {after && <button onClick={()=>next('')}>{en?'First page':'Trang đầu'}</button>}
    </>}
  </section>;
}
function Back(){
  const {en}=useStaffLabels();
  return <Link to="/admin"><ChevronLeft size={18}/>{en?'Work queue':'Hàng đợi'}</Link>;
}
export function Audit({session,refresh}:{session:Session;refresh:()=>void}){
  const {en}=useStaffLabels();
  const [page,setPage]=useState<z.infer<typeof logPage>>();
  const latest=useRef<Record<string,string|number>>({});
  const search=useMutation(async(cursor?:string)=>{
    if(session.confirmUntil<=Date.now()){await confirmAccess();refresh()}
    const response=await api<z.infer<typeof logPage>>('/v1/admin/audit/search',{method:'POST',body:{...latest.current,cursor}});
    setPage(response);
  });
  return <section className="tm-admin-detail">
    <Back/><h1>{en?'Audit log':'Nhật ký quản trị'}</h1>
    <form className="tm-admin-command" onSubmit={event=>{
      event.preventDefault();setPage(undefined);
      const data=new FormData(event.currentTarget);latest.current={};
      for(const [key,value] of data.entries()){
        const raw=String(value).trim();
        if(raw)latest.current[key]=['from','until'].includes(key)?Date.parse(raw+'+07:00'):raw;
      }
      void search.run(undefined);
    }}>
      <label>{en?'Case ID':'Mã vụ việc'}<input name="case"/></label>
      <label>{en?'Staff ID':'Mã nhân viên'}<input name="actor"/></label>
      <label>{en?'Action':'Mã thao tác'}<input name="action"/></label>
      <label>{en?'From':'Từ'} · GMT+7<input type="datetime-local" name="from"/></label>
      <label>{en?'Until':'Đến trước'} · GMT+7<input type="datetime-local" name="until"/></label>
      <button className="tm-admin-action" disabled={search.pending}>{en?'Search':'Tra cứu'}</button>
    </form>
    {search.error && <p role="alert">{en?'Search failed':'Chưa tra cứu được nhật ký.'}</p>}
    {page && !page.items.length && <p role="status">{en?'No matching records':'Chưa có bản ghi phù hợp.'}</p>}
    {page?.items.map(entry=><article key={entry.correlationId}>
      <h2>{entry.target} · {entry.action}</h2>
      <p>{new Date(entry.at).toLocaleString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} · GMT+7</p>
      <p>{entry.actor} · {entry.outcome}</p><small>{entry.reason}</small>
    </article>)}
    {page?.next && <button disabled={search.pending} onClick={()=>void search.run(page.next!)}>{en?'Next page':'Trang sau'}</button>}
  </section>;
}
