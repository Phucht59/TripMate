import {useState} from 'react';
import {Link} from 'react-router-dom';
import type {z} from 'zod';
import type {safetyFeed,safetyReceipt} from '@tripmate/api-contract/admin';
import {Message} from '@/components/tripmate/Controls';
import {useLanguage} from '@/lib/language';
import {api,operationKey,useMutation,useResource} from '@/lib/api';

export type ReportResult={ok:true;receipt?:string};
type Receipt=z.infer<typeof safetyReceipt>;
const statuses:Record<Receipt['status'],[string,string]>={
  received:['Đã tiếp nhận','Received'],reviewing:['Đang xác minh','Under review'],limited:['Đã tạm ẩn','Temporarily hidden'],
  'no-action':['Không đủ căn cứ để xử lý','No action taken'],restored:['Đã phục hồi','Restored'],appealed:['Đang xét kháng nghị','Appeal pending'],
  upheld:['Giữ nguyên quyết định','Decision upheld'],expired:['Đã hết hạn tạm ẩn','Restriction expired'],
};
export function ReportConfirmation({receipt}:{receipt?:string}){
  const en=useLanguage(s=>s.language==='en');
  return <div role="status" className="tm-stack">
    <p>{en?'Report sent.':'Đã gửi báo cáo.'}</p>
    {receipt && <Link className="tm-inline-action" style={{overflowWrap:'anywhere'}} to="/settings/privacy#reports">
      {en?'View receipt':'Xem biên nhận'} · {receipt.slice(0,12)}
    </Link>}
  </div>;
}
export function reportDestination(value:string){
  const text=value.trim();
  if(/^[A-Za-z0-9_-]{1,128}$/.test(text))return {id:text,type:''};
  if(!/^(?:https:\/\/|\/(?!\/))/i.test(text) || /[\\\s]|\/\.|%2e/i.test(text))return;
  try{
    const url=new URL(text,location.origin);
    if(url.username || url.password || ![location.origin,'https://heytripmate.me'].includes(url.origin))return;
    const matched=/^\/(posts|guides|u)\/([A-Za-z0-9_-]{1,128})\/?$/.exec(url.pathname);
    if(!matched)return;
    const type=matched[1]==='u'?'profile':matched[1]==='guides'?'guide':'post';
    return {type,id:type==='profile'?matched[2].toLowerCase():matched[2]};
  }catch{return}
}

function Appeal({id,refresh}:{id:string;refresh:()=>void}){
  const en=useLanguage(s=>s.language==='en');
  const [key,setKey]=useState(operationKey);
  const send=useMutation((form:FormData)=>api<Receipt>('/v1/account/safety/'+id+'/appeals',{
    method:'POST',body:{operationId:key,source:form.get('source'),statement:form.get('statement')},
  }));
  return <details><summary className="tm-inline-action">{en?'Appeal this decision':'Gửi kháng nghị'}</summary>
    <form className="tm-form" onChange={()=>setKey(operationKey())} onSubmit={async e=>{
      e.preventDefault();
      if(await send.run(new FormData(e.currentTarget)))refresh();
    }}>
      <label>{en?'Source reference':'Mã nguồn bằng chứng'}<input name="source" required pattern="[A-Za-z0-9_\-]+" maxLength={128}/></label>
      <label>{en?'Explain your appeal':'Nội dung kháng nghị'}<textarea name="statement" rows={3} required minLength={10} maxLength={1000}/></label>
      <Message error={send.error}/>
      <button className="tm-button" disabled={send.pending}>{en?'Submit appeal':'Gửi để xét lại'}</button>
    </form>
  </details>;
}
export function ReportStatus(){
  const en=useLanguage(s=>s.language==='en');
  const [after,set]=useState('');
  // Opening the same #reports link again can be a same-document navigation.
  // Recheck a decision on return without remounting an unchanged appeal form.
  const path='/v1/account/safety'+(after?'?after='+after:'');
  const page=useResource<z.infer<typeof safetyFeed>>(path,undefined,false,0,()=>path);
  const date=(ms:number)=>new Date(ms).toLocaleString(en?'en-GB':'vi-VN',{dateStyle:'short',timeStyle:'short'});
  const kinds={post:['Bài viết','Post'],review:['Đánh giá','Review'],guide:['Cẩm nang','Guide'],profile:['Hồ sơ','Profile']};
  return <section className="tm-stack tm-report-status" aria-live="polite">
    <div className="tm-actions"><h3>{en?'Receipts and decisions':'Biên nhận và quyết định'}</h3>
      <button type="button" className="tm-inline-action" onClick={()=>{if(after)set('');else page.refresh()}}>{en?'Refresh':'Cập nhật'}</button>
    </div>
    <Message error={page.error} loading={page.loading} retry={page.refresh}/>
    {page.data && !page.data.items.length && <p className="tm-muted">{en?'No receipts yet.':'Chưa có biên nhận.'}</p>}
    {page.data?.items.map(row=><article className="tm-stack" key={row.id}>
      <strong>{kinds[row.type][en?1:0]} · {statuses[row.status][en?1:0]}</strong>
      <small>{row.audience==='author'?(en?'Your content':'Nội dung của bạn'):(en?'Your report':'Báo cáo của bạn')} · {row.targetId??row.id.slice(0,12)}</small>
      <small className="tm-muted">{date(row.updatedAt)}{row.until && row.status!=='expired' && ' – '+date(row.until)}</small>
      {row.audience==='author' && row.status==='limited' && <Appeal id={row.id} refresh={page.refresh}/>}
    </article>)}
    {page.data?.next && <button className="tm-button" onClick={()=>set(page.data!.next!)}>{en?'Older':'Xem trước đó'}</button>}
  </section>;
}
