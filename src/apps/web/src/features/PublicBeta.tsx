import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import './public-beta.css';
import type {z} from 'zod';
import type {betaReport,BetaState} from '@tripmate/api-contract/social';
import {usedModule} from '@/lib/betaEvents';
import {Message} from '@/components/tripmate/Controls';
import {api,useMutation,useResource} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {adoptBeta,betaEndpoint,reloadBeta,useBeta} from '@/lib/useBeta';
import {useSession} from '@/lib/session';

type Module=BetaState['used'][number];
const names:Record<Module,[string,string]>={
  community:['Cộng đồng','Community'],explore:['Khám phá','Explore'],place:['Địa điểm','Places'],guides:['Cẩm nang','Guides'],
  trips:['Chuyến đi','Trips'],planner:['Lịch trình','Itinerary'],today:['Hôm nay','Today'],expenses:['Chi phí','Expenses'],
  profile:['Hồ sơ','Profile'],passport:['Hộ chiếu','Passport'],stories:['Khoảnh khắc','Moments'],inbox:['Tin nhắn','Messages'],
  notifications:['Thông báo','Notifications'],settings:['Cài đặt','Settings'],saved:['Đã lưu','Saved'],
};
export function PublicBeta({dedicated=false}:{dedicated?:boolean}){
  const en=useLanguage(s=>s.language==='en');
  const generation=useSession(s=>s.generation);
  const member=useSession(s=>Boolean(s.verified && s.user));
  const state=useBeta();
  const data=member && state.generation===generation?state.data:undefined;
  useEffect(()=>{if(data?.joined)usedModule('settings')},[data?.joined]);
  const [chosen,choose]=useState<Module>();
  const [status,notify]=useState('');
  const update=useMutation((request:object)=>api<BetaState>(betaEndpoint,{method:'POST',generation,body:{...request,version:data?.version}}));
  const save=async(request:{action:'leave'|'join'}|{action:'rate';module:Module;score:number})=>{
    notify('');
    const next=await update.run(request);
    if(!next){await reloadBeta();return}
    adoptBeta(generation,next);
    if(request.action==='leave'){choose(undefined);notify(en?'Your beta data was deleted.':'Đã xóa dữ liệu thử nghiệm của bạn.')}
    if(request.action==='rate')notify(en?'Rating saved.':'Đã lưu đánh giá.');
    if(request.action==='join')notify(en?'Thank you for joining.':'Cảm ơn bạn đã tham gia.');
  };
  if(data?.ineligible)return dedicated?<p role="status">{en?'This account is not eligible to join or submit ratings.':'Tài khoản này không thể tham gia hoặc chấm điểm thử nghiệm.'}</p>:null;
  const selected=chosen && data?.used.includes(chosen)?chosen:data?.used[0];
  const score=data?.ratings.find(row=>row.module===selected)?.score;
  const label=en?'TripMate public beta':'Trải nghiệm thử TripMate';
  return <section id={dedicated?undefined:'beta'} className="tm-stack tm-beta" data-invitation={dedicated} aria-label={label}>
    {!dedicated && <h2>{label}</h2>}
    {dedicated && !data?.joined && <div className="tm-beta-photo">
      <img src="/assets/catalog/hoi-an-evening.webp" alt="" />
      <span>Hội An</span>
    </div>}
    <div className="tm-stack tm-card">
      {!data?.joined && <p>{en?'Try TripMate for 30 days. Plan a trip, save a place or make a postcard, then rate the features you used. Joining is optional.':
        'Trong 30 ngày, bạn có thể thử lên lịch, lưu địa điểm hoặc làm bưu thiếp rồi chấm điểm từng tính năng đã dùng. Tham gia hoàn toàn tự nguyện.'}</p>}
      <small className="tm-muted">{en?
        'The study records participation dates, active days, features used, ratings and whether you saved or scheduled a place within 30 minutes of seeing it in For You. It receives no post text, photos or place IDs. Leaving deletes your results.':
        'Khảo sát lưu thời hạn tham gia, ngày quay lại, mục đã dùng, điểm bạn chấm và việc lưu hoặc thêm địa điểm vào lịch trong 30 phút sau khi xem trên Dành cho bạn. Khảo sát không nhận nội dung bài, ảnh hay mã địa điểm. Bạn có thể rời bất cứ lúc nào để xóa kết quả.'}</small>
      {!member ? <>
        <Link to="/auth" state={{returnTo:'/settings/privacy#beta'}} className="tm-button tm-primary">
          {en?'Sign in to continue':'Đăng nhập để tiếp tục'}
        </Link>
        <small className="tm-muted">{en?'You decide whether to join after signing in.':'Sau khi đăng nhập, bạn vẫn có thể chọn tham gia hoặc bỏ qua.'}</small>
      </>:<Message error={state.error??update.error} loading={!data && !state.error} retry={()=>void reloadBeta()}/>}
      {data && (data.joined && data.expires ? <>
        <strong>{en?'Participating until ':'Đang tham gia đến '}{new Date(data.expires).toLocaleDateString(en?'en-GB':'vi-VN')}</strong>
        {selected?<form className="tm-form" onSubmit={event=>{
          event.preventDefault();
          void save({action:'rate',module:selected,score:Number(new FormData(event.currentTarget).get('rating'))});
        }}>
          <label>{en?'Feature':'Tính năng'}<select name="area" value={selected} disabled={update.pending}
            onChange={event=>{choose(event.target.value as Module);notify('')}}>
            {data.used.map(module=><option key={module} value={module}>{names[module][en?1:0]}</option>)}
          </select></label>
          <label>{en?'Your rating, 1–10':'Bạn chấm bao nhiêu điểm trên 10?'}
            <select key={selected+'-'+score} name="rating" defaultValue={score??''} required disabled={update.pending}>
              <option disabled value="">{en?'Select a score':'Chọn điểm'}</option>
              {Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1}/10</option>)}
            </select>
          </label>
          <button type="submit" disabled={update.pending} className="tm-button tm-primary">{en?'Save rating':'Gửi đánh giá'}</button>
        </form>:<small>{en?'Visit a feature before rating it here.':'Dùng thử một tính năng rồi quay lại đây để chấm điểm.'}</small>}
        <button type="button" className="tm-text-button" disabled={update.pending} onClick={()=>void save({action:'leave'})}>
          {en?'Leave and delete my beta data':'Rời chương trình và xóa kết quả'}</button>
      </>:<button type="button" className="tm-button tm-primary" disabled={update.pending}
        onClick={()=>void save({action:'join'})}>{en?'Join the beta':'Tham gia thử nghiệm'}</button>)}
      {status && <small role="status">{status}</small>}
    </div>
  </section>;
}
const rate=(number:number|null,denominator:number)=>number===null||!denominator?'Chưa đủ mẫu':number+'/'+denominator+' · '+(100*number/denominator).toFixed(1)+'%';
export function BetaSummary(){
  const [open,expand]=useState(false);
  const state=useResource<z.infer<typeof betaReport>>(open?'/v1/beta/summary':null);
  const data=state.data;
  return <details className="tm-card" onToggle={event=>expand(event.currentTarget.open)}>
    <summary>Thử nghiệm công khai · 30 ngày</summary>
    <Message loading={state.loading} error={state.error} retry={state.refresh}/>
    {data && <div className="tm-stack">
      <p>{data.participants} người đang tham gia{data.partial?' · 500 người gần nhất':''}. Tỷ lệ và điểm chỉ hiển thị khi có ít nhất 5 người trong từng nhóm.</p>
      <p>Quay lại ngày thứ 7 · {rate(data.d7,data.mature)} · {data.mature} người đủ 8 ngày</p>
      <p>{data.viewed} người đã xem bài có địa điểm trên Dành cho bạn</p>
      <p>Lưu điểm · {rate(data.saved,data.viewed)}<br/>Thêm vào lịch · {rate(data.planned,data.viewed)}
        <br/>Lưu rồi thêm cùng điểm vào lịch · {rate(data.savedThenPlanned,data.viewed)}</p>
      <small>Đo trong 30 phút sau khi xem bài, trên cùng một thẻ trình duyệt. Tính mỗi người một lần.</small>
      {data.ratings.map(r=><div key={r.module}>{names[r.module][0]} · {r.count} đánh giá · {r.average===null?'Chưa đủ mẫu':r.average.toFixed(1)+'/10'}</div>)}
      <button type="button" className="tm-text-button" onClick={state.refresh}>Cập nhật</button>
    </div>}
  </details>;
}
