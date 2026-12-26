import {useRef} from 'react';
import {useLanguage} from '@/lib/language';
import type {SupportSummary} from '@tripmate/api-contract/admin';
import {api,operationKey,useMutation,useResource} from '@/lib/api';
import {Message} from '@/components/tripmate/Controls';

export function AccountSupport(){
  const en=useLanguage(s=>s.language==='en');
  const key=useRef('');
  const path='/v1/account/support';
  const query=useResource<SupportSummary>(path);
  const row=query.data;
  const submit=useMutation(async()=>{
    if(!key.current)key.current=operationKey();
    await api(path,{method:'POST',body:{operationId:key.current}});
    key.current='';query.refresh();
  });
  const date=(at:number)=>new Date(at).toLocaleString(en?'en-GB':'vi-VN',{dateStyle:'short',timeStyle:'short'});
  return <section className="tm-card tm-stack" id="posting-status">
    <div className="tm-actions">
      <h2>{en?'Posting access':'Quyền đăng bài'}</h2>
      <button type="button" className="tm-inline-action" disabled={query.loading} onClick={query.refresh}>{en?'Refresh status':'Cập nhật trạng thái'}</button>
    </div>
    <Message loading={query.loading} error={query.error??submit.error} retry={query.refresh}/>
    {row && <>
      <p role="status">{row.active && row.until?(en?'New posts paused until ':'Tạm dừng đăng bài mới đến ')+date(row.until):
        (en?'No temporary posting restriction.':'Không có hạn chế đăng bài tạm thời.')}</p>
      {row.active && <p>{row.category==='spam'?(en?'Repeated posts':'Nội dung đăng lặp'):(en?'Abusive content':'Nội dung gây tổn hại')}</p>}
      {row.pending?row.notices.some(n=>n.id===row.pending)?null:<strong>{en?'Review pending':'Đang chờ hỗ trợ'} · {row.pending}</strong>:
        <button type="button" className="tm-button" disabled={submit.pending || query.loading}
          onClick={()=>void submit.run(undefined)}>{en?'Request a review':'Yêu cầu kiểm tra quyền đăng bài'}</button>}
      {row.notices.map(n=><div key={n.id} className="tm-stack">
        <strong>{n.action==='limit'?(en?'Temporary pause':'Đã áp dụng hạn chế tạm thời'):
          n.action==='restore'?(en?'Restriction lifted':'Đã gỡ hạn chế'):(en?'Access unchanged':'Giữ nguyên quyền')}</strong>
        <small>{date(n.at)} · {n.id}</small>
      </div>)}
    </>}
  </section>;
}
