import {useId} from 'react';
import type {z} from 'zod';
import {postExperience,travelMonth} from '@tripmate/api-contract/social';
import {useTranslate} from '@/lib/language';

export type Experience=z.infer<typeof postExperience>;
export const labelFor={
  tip:'Mẹo du lịch',caution:'Lưu ý khi ghé',review:'Kể trải nghiệm',
};
export function ExperienceFields({value,change}:{value:Experience;change:(value:Experience)=>void}){
  const t=useTranslate();
  const hint=useId();
  const valid=postExperience.safeParse(value).success;
  // Validate the month in isolation so the contract owns the time-zone cutoff.
  const validMonth=valid || postExperience.safeParse({kind:value.kind,month:value.month}).success;
  const message=!value.month?'Chọn tháng bạn có trải nghiệm này.':
    !travelMonth.safeParse(value.month).success?'Nhập tháng theo dạng năm-tháng, ví dụ 2025-03.':
    !validMonth?'Chọn tháng hiện tại hoặc một tháng trước đó.':
    !valid?'Chọn ngày từ tháng trải nghiệm trở đi.':
    'Chỉ chia sẻ tháng. Ngày nên kiểm tra lại là tùy chọn.';
  return <div className="tm-experience-fields">
    <label>{t('Tháng trải nghiệm')}
      <input type="month" name="experienceMonth" value={value.month} placeholder="2025-03" maxLength={7} required
        aria-invalid={!!value.month && !validMonth || undefined} aria-describedby={!validMonth?hint:undefined}
        onChange={event=>change({...value,month:event.target.value})}/>
    </label>
    <label>{t('Nên kiểm tra lại từ')}
      <input type="date" name="experienceRecheck" value={value.recheckOn??''} min={validMonth?value.month+'-01':undefined}
        aria-invalid={validMonth && !valid || undefined} aria-describedby={validMonth?hint:undefined}
        onChange={event=>change({...value,recheckOn:event.target.value||undefined})}/>
    </label>
    <small id={hint} role="status">{t(message)}</small>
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
