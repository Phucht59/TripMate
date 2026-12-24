import type {z} from 'zod';
import {postExperience} from '@tripmate/api-contract/social';
import {useTranslate} from '@/lib/language';

export type Experience=z.infer<typeof postExperience>;
export const labelFor={
  tip:'Mẹo du lịch',caution:'Lưu ý khi ghé',review:'Đánh giá địa điểm',
};
export function ExperienceFields({value,change}:{value:Experience;change:(value:Experience)=>void}){
  const t=useTranslate();
  const valid=postExperience.safeParse(value).success;
  return <div className="tm-experience-fields">
    <label>{t('Tháng trải nghiệm')}
      <input type="month" name="experienceMonth" value={value.month}
        onChange={event=>change({...value,month:event.target.value})}/>
    </label>
    <label>{t('Nên kiểm tra lại từ')}
      <input type="date" name="experienceRecheck" value={value.recheckOn??''} min={value.month?value.month+'-01':undefined}
        onChange={event=>change({...value,recheckOn:event.target.value||undefined})}/>
    </label>
    <small role="status">{t(!value.month?'Chọn tháng bạn có trải nghiệm này.':
      !valid?'Kiểm tra lại tháng trải nghiệm và ngày cần xem lại.':
      'Chỉ chia sẻ tháng. Ngày nên kiểm tra lại là tùy chọn.')}</small>
  </div>;
}
export function ExperienceNote({value}:{value?:Experience}){
  const t=useTranslate();
  if(!value)return null;
  const stale=value.recheckOn && value.recheckOn<=new Date().toLocaleDateString('sv-SE');
  return <div className="tm-experience-note">
    {value.kind!=='review' && <strong>{t(labelFor[value.kind])}</strong>}
    <span>{t('Trải nghiệm cá nhân')} · {value.month.split('-').reverse().join('/')}</span>
    {value.recheckOn && <span data-stale={!!stale}>
      {t(stale?'Cần kiểm tra lại thông tin từ':'Nên kiểm tra lại từ')} {value.recheckOn.split('-').reverse().join('/')}
    </span>}
  </div>;
}
