import { ChevronDown, Languages } from 'lucide-react';
import { useLanguage, useTranslate } from '@/lib/language';

export function LanguagePicker() {
  const { language, select, pending, failed } = useLanguage();
  const t = useTranslate();
  return <><label className="tm-language">
    <Languages size={17} aria-hidden="true"/>
    <select aria-label={t('Ngôn ngữ')} aria-busy={pending} value={pending ? 'en' : language}
      onChange={event => select(event.target.value === 'en' ? 'en' : 'vi')}>
      <option value="vi" lang="vi">Tiếng Việt</option>
      <option value="en" lang="en">English</option>
    </select>
    <ChevronDown size={16} aria-hidden="true"/>
  </label>
    {pending && <small role="status" lang="en">Loading English…</small>}
    {failed && <small role="alert" lang="en">Could not load English. Check your connection and reload.</small>}
  </>;
}
