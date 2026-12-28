import {BetaSummary} from './PublicBeta';
import {useState} from 'react';
import {ClipboardCheck} from 'lucide-react';
import {Message} from '@/components/tripmate/Controls';
import {PrivatePhoto} from '@/components/tripmate/PrivatePhoto';
import {api,TripMateError,useMutation,useResource} from '@/lib/api';
import {usePageHidden} from '@/lib/pageVisibility';
import {discoveryEnabled,discoveryCloud} from './Distribution';

type Item={kind:'post'|'guide';id:string;generation:string;revision:number;state:string;type:string;score:number;
  risk:number;reasons:string[];topics:string[];expires:number|null;title:string;parts:Record<string,number>;mode:string;
  model:string|null;cover:string|null;original:string|null;featureUntil:number|null;appeal:boolean;decision:string;
  category:string;canFeature:boolean;canVerify:boolean};
type Meter={key:'jobs'|'images'|'bytes';used:number;limit:number;pressure:'normal'|'warn'|'reduce'|'stop'};
const units={jobs:'Tác vụ mỗi phút',images:'Ảnh mỗi ngày UTC',bytes:'Byte mỗi phút'};
const warnings={normal:'Trong hạn mức',warn:'Từ 70%',reduce:'Từ 90%',stop:'Đã chạm trần'};
type Summary={meters?:Meter[];revision:number;config:Record<string,unknown>;history:{revision:number;at:number;action:string}[];
  items:Item[];nextCursor:string|null;usage:{jobs:number;bytes:number;images:number}};
type Sample={id:string;kind:'post'|'guide'|'place';title:string};
type Variant={candidates:number;modelCalls:number;readLimit:number;queryLimit:number;resultLimit:number;
  cards:(Sample & {reason:string;before:number;after:number})[];
  excluded:(Sample & {why:'duplicate'|'page'|'disabled'|'window'})[]};
type Comparison={actual:Variant;proposed:Variant;revision:number};
const url='/v1/discovery/admin';
const reasons:Record<string,string>={quality:'Chất lượng',rights:'Quyền sử dụng',misleading:'Thông tin chưa chính xác',
  promotion:'Quảng bá',timing:'Tính cập nhật',duplicate:'Trùng lặp',recheck:'Kiểm tra lại'};
const signals:Record<string,string>={
  'poster-in-album':'Kiểm tra ảnh quảng bá trong album',
  'uncertain-scene':'Ảnh khó phân loại, đã bỏ qua nhãn cảnh',
  'place-conflict':'Cần kiểm tra địa điểm','commercial-review':'Có dấu hiệu quảng bá',
  'repetition':'Lặp từ khóa','expired':'Hết hạn','notice':'Thông báo cần kiểm tra',
  'insufficient-evidence':'Thiếu thông tin để gợi ý',
};
const labels:Record<string,string>={restrict:'Hạn chế',restore:'Khôi phục',approve:'Duyệt',feature:'Đặt nổi bật',
  verify:'Xác minh lưu ý',rollback:'Hoàn tác',restricted:'Đang hạn chế',limited:'Cần xem xét',testing:'Đang thử',
  eligible:'Đủ điều kiện',featured:'Đang nổi bật',recommended:'Có thể đề xuất',community_only:'Chỉ ở Cộng đồng',excluded:'Chưa đủ điều kiện',verified:'Đã xác minh'};
const dates=(time:number)=>new Date(time).toLocaleString('vi-VN');
const why={duplicate:'Trùng ảnh hoặc nội dung',page:'Ngoài trang đầu',disabled:'Đã tắt nguồn',window:'Ngoài tập đủ điều kiện'};
const kinds={place:'Địa điểm',post:'Bài viết',guide:'Cẩm nang'};
const sampleKey=(s:Sample)=>s.kind+':'+s.id;
function Results({title,result,other}:{title:string;result:Variant;other:Variant}){
  return <section>
    <h3>{title} · {result.cards.length} thẻ</h3>
    <p>{result.candidates} mục đã kiểm · tối đa {result.readLimit} bài và cẩm nang trong tập ứng viên</p>
    <small>Tối đa {result.queryLimit} truy vấn lấy ứng viên và thống kê, {result.resultLimit} kết quả · {result.modelCalls} lượt gọi mô hình</small>
    <details>
      <summary>Lý do loại khỏi trang đầu · {result.excluded.length} mẫu</summary>
      {result.excluded.map(c=><p key={sampleKey(c)}><strong>{why[c.why]}</strong> · {c.title}</p>)}
    </details>
    <ol>{result.cards.map((c,i)=><li key={sampleKey(c)}>
      <span className="tm-review-rank">{i+1}</span>
      <strong>{c.title}</strong>
      <small>{kinds[c.kind]} · {c.reason}</small>
      <span>{c.before.toFixed(3)} → {c.after.toFixed(3)}
      {!other.cards.some(v=>sampleKey(c)===sampleKey(v)) && <b> · Chỉ có trong danh sách này</b>}</span>
    </li>)}</ol>
  </section>;
}
const reportMessages={
  none:'Chưa thấy báo cáo nào đang chờ xử lý.',
  pending:'Có báo cáo đang chờ xử lý.',
  clustered:'Nhiều báo cáo đến gần nhau. Hãy kiểm tra nội dung trước khi quyết định.',
  partial:'Số báo cáo vượt giới hạn xem nhanh. Cần kiểm tra trong hàng đợi kiểm duyệt.',
};
type Evidence={reports:keyof typeof reportMessages;limitedLift:boolean};
function ActivityCheck({item,reload}:{item:Item;reload:()=>void}){
  const [value,show]=useState<Evidence>();
  const check=useMutation(async()=>{
    show(undefined);
    const {kind,id,generation,revision}=item;
    try{
      return await api<Evidence>(url+'/evidence',{method:'POST',body:{kind,id,generation,revision}});
    }catch(error){
      if(error instanceof TripMateError && [401,403,404,409,410].includes(error.status))reload();
      throw error;
    }
  });
  return <div className="tm-activity-check">
    <button type="button" className="tm-inline-action" disabled={check.pending}
      onClick={async()=>{const result=await check.run(undefined);if(result)show(result)}}>
      <ClipboardCheck aria-hidden="true" size={17}/>{check.pending?'Đang kiểm tra…':value?'Kiểm tra lại phản hồi':'Kiểm tra phản hồi'}
    </button>
    <Message error={check.error}/>
    {value && <div role="status">
      <p>{reportMessages[value.reports]}</p>
      {value.limitedLift && <p>Các lượt lưu tập trung được tính nhẹ hơn khi xếp hạng.</p>}
      <small>Báo cáo không tự làm giảm phân phối hoặc xác nhận vi phạm.</small>
    </div>}
  </div>;
}
function Panel({board,reload}:{board:Summary;reload:()=>void}){
  const [config,edit]=useState(JSON.stringify(board.config,null,2));
  const [scenario,select]=useState('new');
  const [reason,note]=useState('');
  const [category,classify]=useState('quality');
  const [hours,duration]=useState('24');
  const [side,choose]=useState('actual');
  const [reply,compare]=useState<{result:Comparison;scenario:string;config:string}>();
  const preview=reply?.scenario===scenario && reply.config===config && reply.result.revision===board.revision?reply.result:undefined;
  const change=useMutation(async ({path,body}:{path:string;body:object})=>{
    await api(url+path,{body:{...body,reason},method:'POST'});reload();
  });
  const test=useMutation(async()=>{
    compare(undefined);choose('actual');
    const result=await api<Comparison>(url+'/preview',{body:{scenario,value:JSON.parse(config)},method:'POST'});
    if(result.revision!==board.revision){reload();return}
    compare({result,scenario,config});
  });
  const [status,report]=useState('');
  const processBatch=useMutation(async()=>{
    const result=await api<{processed:number;failed:number;attempted:number;signals:number}>(url+'/process',{method:'POST'});
    report('Đã xử lý '+result.processed+' mục, phân tích '+result.attempted+' ảnh, tổng hợp '+result.signals+' tín hiệu, lỗi '+result.failed+'.');
    reload();
  });
  const disabled=reason.trim().length<6 || change.pending;
  const validDuration=Number(hours)>0 && Number(hours)<=168;
  return <>
    <div className="tm-stack">
      {board.meters?<section>
        <h3>Hạn mức xử lý · Bản {board.revision}</h3>
        {board.meters.map(m=><p key={m.key}>
          {units[m.key]} · {m.used.toLocaleString('vi-VN')} / {m.limit.toLocaleString('vi-VN')}{' '}
          <strong>{m.limit?warnings[m.pressure]:'Đã tắt'}</strong>
        </p>)}
        <small>Số lượt đã giữ chỗ tại lần tải này. Chi phí lưu trữ và truyền dữ liệu tính riêng.</small>
      </section>:<p>Phiên bản {board.revision} · {board.usage.images} ảnh hôm nay · {board.usage.jobs} việc và {board.usage.bytes} byte trong phút này</p>}
      {discoveryCloud && <small>Máy chủ dùng SigLIP 2 trên CPU, tối đa 240 ảnh mỗi ngày. Thay đổi tại đây áp dụng cho bản chính thức.</small>}
      {discoveryCloud && <><button className="tm-button" type="button" disabled={processBatch.pending}
        onClick={()=>void processBatch.run(undefined)}>Xử lý lô tiếp theo</button>
        {status && <small role="status">{status}</small>}<Message loading={processBatch.pending} error={processBatch.error}/></>}
      <label>Lý do thay đổi<input value={reason} minLength={6} maxLength={180} placeholder="Ít nhất 6 ký tự" onChange={e=>note(e.target.value)}/></label>
      <div className="tm-actions">
        <label>Phân loại<select value={category} onChange={e=>classify(e.target.value)}>{Object.entries(reasons).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
        <label>Thời hạn theo giờ<input type="number" min={1} max={168} value={hours} onChange={e=>duration(e.target.value)}/></label>
      </div>
      <Message error={change.error}/>
      <details><summary>So sánh và khôi phục cấu hình</summary>
        <label>Hồ sơ thử<select value={scenario} onChange={e=>{select(e.target.value);compare(undefined)}}>
          {Object.entries({new:'Mới',sea:'Thích biển',mountain:'Thích núi',cafe:'Cà phê Đà Lạt',indoor:'Trong nhà',off:'Tắt cá nhân hóa'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}
        </select></label>
        <label>Cấu hình thử<textarea rows={10} spellCheck={false} value={config} onChange={e=>{edit(e.target.value);compare(undefined)}}/></label>
        <div className="tm-actions">
          <button type="button" className="tm-button" disabled={test.pending} onClick={()=>void test.run(undefined)}>So sánh</button>
          <button type="button" className="tm-button" disabled={disabled || !preview || test.pending} onClick={()=>void change.run({path:'/policy',body:{revision:board.revision,value:JSON.parse(config)}})}>{discoveryCloud?'Áp dụng trên heytripmate.me':'Áp dụng trên máy thử'}</button>
          <button type="button" className="tm-button" disabled={disabled || !board.revision} onClick={()=>void change.run({path:'/policy',body:{revision:board.revision,rollback:0}})}>Về cấu hình chuẩn</button>
        </div>
        <Message error={test.error}/>
        {preview && <div className="tm-review-results">
          <h2>So sánh trang đầu</h2>
          <p>Điểm trước và sau khi sắp xếp trên cùng dữ liệu. Hạn mức đọc tính khi chưa có bộ nhớ đệm, chưa gồm kiểm quyền.</p>
          <div className="tm-review-switch" role="group" aria-label="Danh sách hiển thị">
            <button className="tm-chip" type="button" aria-pressed={side==='actual'} onClick={()=>choose('actual')}>Đang dùng</button>
            <button className="tm-chip" type="button" aria-pressed={side==='proposed'} onClick={()=>choose('proposed')}>Đề xuất</button>
          </div>
          <div className="tm-review-compare" data-side={side}>
            <Results title="Đang dùng" result={preview.actual} other={preview.proposed}/>
            <Results title="Đề xuất" result={preview.proposed} other={preview.actual}/>
          </div>
        </div>}
        {board.history.map(row=><button type="button" className="tm-inline-action" key={row.revision} disabled={disabled || row.revision===board.revision}
          onClick={()=>void change.run({path:'/policy',body:{revision:board.revision,rollback:row.revision}})}>Về bản {row.revision} · {dates(row.at)}</button>)}
      </details>
    </div>
    {!board.items.length && <p>Không có mục phù hợp trên trang này.</p>}
    {board.items.map(item=>{
      const timed=(a:string)=>a==='feature'||a==='verify';
      const commands=['approve','restrict','restore',...(item.canFeature?['feature']:[]),...(item.canVerify?['verify']:[]),...(item.revision?['rollback']:[])];
      return <article className="tm-stack" key={item.generation}>
        <small>{item.kind==='guide'?'Cẩm nang':'Bài viết'} · {labels[item.state]??item.state} · Q {item.score} · {item.mode==='ready'?'Đã phân tích':item.mode==='partial'?'Thiếu dữ liệu':'Tiết kiệm'}</small>
        <h3>{item.title||'Bài ảnh'}</h3>
        {item.appeal && <strong>Tác giả đề nghị xét lại</strong>}
        {item.original && <div className="tm-review-compare">{[item.original,item.cover===item.original?null:item.cover].map((id,i)=>id &&
          <figure key={i}><PrivatePhoto alt="" path={'/v1/posts/'+item.id+'/media/'+id} onDenied={reload}/><figcaption>{i?'Ảnh đề xuất':item.cover===item.original?'Giữ ảnh đầu':'Ảnh đầu'}</figcaption></figure>)}</div>}
        <p>{item.topics.join(' · ')} · Điểm rủi ro {Math.round(item.risk*100)}/100 · {item.reasons.map(key=>signals[key]??key).join(' · ') || reasons[item.category]}</p>
        <ActivityCheck key={item.revision} item={item} reload={reload}/>
        {item.featureUntil && <small>Hết can thiệp {dates(item.featureUntil)}</small>}
        {item.expires && <small>Hết hạn nguồn {dates(item.expires)}</small>}
        {item.reasons.includes('poster-in-album') && <small>Ảnh phụ có thể là quảng cáo hoặc bảng thông tin. Kiểm tra bài gốc trước khi quyết định.</small>}
        {item.reasons.includes('uncertain-scene') && <small>So ảnh gốc với nội dung bài. Không dùng nhãn cảnh để xác minh địa điểm.</small>}
        <details><summary>Thành phần điểm</summary><p>{item.model??'Quy tắc cục bộ'} · {item.type} · {Object.entries(item.parts).map(([k,n])=>k+' '+n.toFixed(1)).join(' · ')}</p></details>
        <div className="tm-actions">{commands.map(action=><button type="button" className="tm-button" key={action} disabled={disabled || (timed(action) && !validDuration)}
          onClick={()=>void change.run({path:'/review',body:{kind:item.kind,id:item.id,generation:item.generation,revision:item.revision,action,category,
            ...(timed(action)?{until:Math.min(item.expires??Infinity,Math.floor(Date.now()+Number(hours)*3600000))}:{})}})}>{labels[action]}</button>)}</div>
      </article>;
    })}
  </>;
}
export function DiscoveryReview(){
  const hidden=usePageHidden();
  const [query,set]=useState('');
  const result=useResource<Summary>(!hidden && discoveryEnabled?url+query:null);
  const board=hidden?undefined:result.data;
  if(discoveryCloud && !board)return <section className="tm-screen"><header className="tm-page-header"><h1>Duyệt Khám phá</h1></header>
    <div className="tm-screen-body tm-stack">
      {result.error instanceof TripMateError && result.error.status===403?<p>Tài khoản này không có quyền quản trị Khám phá.</p>:
        <Message loading={result.loading} error={result.error} retry={result.refresh}/>}
    </div></section>;
  return <section className="tm-screen">
    <header className="tm-page-header"><h1>Duyệt Khám phá</h1></header>
    <div className="tm-screen-body tm-form tm-stack tm-disc-review">
      {board && <BetaSummary/>}
      <form className="tm-actions" onSubmit={e=>{
        e.preventDefault();const params=new URLSearchParams();
        for(const [name,value] of new FormData(e.currentTarget))if(value)params.set(name,String(value));
        set('?'+params);result.refresh();
      }}>
        <label>Nguồn<select name="kind"><option value="">Tất cả</option><option value="post">Bài viết</option><option value="guide">Cẩm nang</option></select></label>
        <label>Rủi ro<select name="risk"><option value="">Tất cả</option><option value="high">Cao</option><option value="low">Thấp</option></select></label>
        <label>Thời hạn<select name="expiry"><option value="">Tất cả</option><option value="active">Còn hạn</option><option value="expired">Đã hết</option></select></label>
        <label>Trạng thái<select name="state"><option value="">Tất cả</option>
          {['restricted','limited','testing','eligible','featured','recommended','community_only','excluded','verified'].map(k=><option key={k} value={k}>{labels[k]}</option>)}
        </select></label>
        <label>Lý do<select name="reason"><option value="">Tất cả</option>
          {Object.entries({...signals,...reasons}).map(([k,label])=><option key={k} value={k}>{label}</option>)}
        </select></label>
        <button type="submit" className="tm-button">Lọc</button>
      </form>
      <Message loading={result.loading} error={result.error} retry={result.refresh}/>
      {board && <Panel key={board.revision+query} board={board} reload={result.refresh}/>}
      {board?.nextCursor && <button type="button" className="tm-button" onClick={()=>{const p=new URLSearchParams(query);p.set('cursor',board.nextCursor!);set('?'+p)}}>Trang sau</button>}
    </div>
  </section>;
}
