import {useTranslate} from '@/lib/language';

export const discoveryEnabled=import.meta.env.VITE_TRIPMATE_DISC==='on' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation';
type State={distribute?:boolean;lockCover?:boolean};
export function Distribution({draft,count,edit}:{draft:State;count:number;edit:(s:State)=>void}){
  const t=useTranslate();
  if(!discoveryEnabled)return null;
  return <details className="tm-disc-consent">
    <summary>{t('Khám phá')} · {t(draft.distribute===false?'Không đề xuất':'Cho phép đề xuất')}</summary>
    <label className="tm-check-row">
      <input type="checkbox" checked={draft.distribute!==false}
        onChange={e=>edit({distribute:e.target.checked,lockCover:true})}/>
      <span>{t('Cho phép đề xuất bài công khai trong Khám phá')}</span>
    </label>
    {draft.distribute!==false && count>1 && <label className="tm-check-row">
      <input type="checkbox" checked={draft.lockCover===false} onChange={e=>edit({lockCover:!e.target.checked})}/>
      <span>{t('Cho phép dùng ảnh khác làm bìa trong Khám phá')}</span>
    </label>}
    <small>{t('Thứ tự ảnh và người xem bài trong Cộng đồng được giữ nguyên.')}</small>
  </details>;
}
