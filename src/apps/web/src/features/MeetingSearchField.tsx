import { useAddressField } from './useAddressField';
import { Search, X } from 'lucide-react';
import { useTranslate } from '@/lib/language';
import type { useMeetingSearch } from './useMeetingSearch';

export function MeetingSearchField({ meeting, chat, initialFocus, change }: {
  meeting: ReturnType<typeof useMeetingSearch>;
  chat?: boolean;
  initialFocus?: boolean;
  change: (value: string) => void;
}) {
  const t = useTranslate();
  const { search, query } = meeting;
  const address = useAddressField(query, change);
  const prompt = t('Tìm hoặc nhập địa chỉ');
  return <>
    <div className={chat ? 'tm-meeting-search' : 'tm-comment-search'}>
      <label className="tm-address-query">
        <Search size={17} aria-hidden="true"/>
        <input ref={search} type="search" autoComplete="off" data-initial-focus={initialFocus || undefined}
          aria-label={prompt} placeholder={prompt} {...address.input}
          onKeyDown={event => {
            if (event.key === 'Home' || event.key === 'End') event.stopPropagation();
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
          }}/>
      </label>
      {query && <button type="button" className="tm-icon-button tm-clear-address" aria-label={t('Xóa địa chỉ')}
        onClick={event => {
          event.stopPropagation();
          change('');
          search.current?.focus({ preventScroll: true });
        }}><X size={17} aria-hidden="true"/></button>}
    </div>
    {meeting.centre === null && <small className="tm-gps-area" role="status">
      {t('Vị trí gần đúng. Chọn nơi cụ thể hoặc nhập địa chỉ.')}
    </small>}
    {address.notice}
  </>;
}
