import {ChevronDown} from 'lucide-react';
import {api,useMutation,useResource} from '@/lib/api';
import {Message} from '@/components/tripmate/Controls';
import {useTranslate} from '@/lib/language';

export const discoveryLab=import.meta.env.VITE_TRIPMATE_DISC==='on' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation';
export const discoveryCloud=import.meta.env.VITE_TRIPMATE_DISC==='smart' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6';
export const discoveryEnabled=discoveryLab || discoveryCloud || (import.meta.env.VITE_TRIPMATE_DISC==='online' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6');
type State={distribute?:boolean;lockCover?:boolean};
export function Distribution({draft,count,edit}:{draft:State;count:number;edit:(s:State)=>void}){
  const t=useTranslate();
  if(!discoveryEnabled)return null;
  return <details className="tm-disc-consent">
    <summary>{t('Khám phá')} · {t(draft.distribute===false?'Không đề xuất':'Cho phép đề xuất')}<ChevronDown size={17} aria-hidden="true"/></summary>
    <label className="tm-check-row">
      <input type="checkbox" checked={draft.distribute!==false}
        onChange={e=>edit({distribute:e.target.checked,lockCover:true})}/>
      <span>{t('Cho phép đề xuất bài công khai trong Khám phá và Dành cho bạn')}</span>
    </label>
    {(discoveryLab || discoveryCloud) && draft.distribute!==false && count>1 && <label className="tm-check-row">
      <input type="checkbox" checked={draft.lockCover===false} onChange={e=>edit({lockCover:!e.target.checked})}/>
      <span>{t('Cho phép dùng ảnh khác làm bìa trong Khám phá')}</span>
    </label>}
    {discoveryCloud && draft.distribute!==false && count>0 && <small>TripMate phân tích ảnh của bài công khai để chọn gợi ý. Bỏ chọn để ngừng đề xuất.</small>}
    <small>{t('Bỏ chọn vẫn giữ bài trên hồ sơ và bảng tin Đang theo dõi.')}</small>
  </details>;
}

type Status={state:string;category:string;generation:string;appeal:boolean};
const topics:Record<string,string>={quality:'Bài chưa đủ thông tin về trải nghiệm.',promotion:'Nội dung có dấu hiệu quảng bá.',
  duplicate:'Nội dung có thể trùng lặp.',rights:'Cần kiểm tra quyền sử dụng.',misleading:'Thông tin cần được đối chiếu.',
  timing:'Thông tin có thể đã thay đổi.',recheck:'Cần kiểm tra thêm.','place-conflict':'Hãy kiểm tra lại địa điểm gắn trong bài.',
  'commercial-review':'Nội dung có thể liên quan đến quảng bá.'};
export function DistributionStatus({kind,id}:{kind:'post'|'guide';id:string}){
  const t=useTranslate();
  const state=useResource<Status>(discoveryLab || discoveryCloud?'/v1/discovery/mine?kind='+kind+'&id='+id:null);
  const request=useMutation(async()=>{
    await api('/v1/discovery/appeal',{method:'POST',body:{kind,id,generation:state.data?.generation}});
    state.refresh();
  });
  if(!state.data || !['limited','restricted','community_only','excluded'].includes(state.data.state))return null;
  return <div className="tm-stack">
    <p>{t('Chưa đề xuất trong Khám phá.')} {t(topics[state.data.category]??'Cần kiểm tra thêm.')}</p>
    {state.data.appeal?<small role="status">{t('Đã gửi yêu cầu xét lại.')}</small>:
      <button type="button" className="tm-inline-action" disabled={request.pending} onClick={()=>void request.run(undefined)}>{t('Đề nghị xét lại')}</button>}
    <Message error={request.error}/>
  </div>;
}
