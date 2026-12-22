import type { inspectSlot } from '@tripmate/api-contract';
import { useTranslate } from '@/lib/language';

export function SlotNotice({check, change, disabled}: {
  check: ReturnType<typeof inspectSlot<{title:string; time:string|null; visit?:{minutes:number}}>>;
  change: (time:string)=>void;
  disabled?: boolean;
}) {
  const t = useTranslate();
  if (!check.overlaps.length) return null;
  const direct = check.next(0);
  const transfer = check.next(15);
  return <div className="tm-overlap tm-stack">
    <div role="status">
      {check.overlaps.map(({item,minutes},i) => <div key={i}>
        <strong>{t('Trùng giờ')} · {minutes} {t('phút')}</strong> — {item.time} {item.title}
      </div>)}
      <small>{t('Nếu chưa đặt thời lượng, tạm tính 60 phút.')}</small>
    </div>
    <div className="tm-actions">
      {direct && <button disabled={disabled} type="button" className="tm-inline-action" onClick={()=>change(direct)}>
        {direct} · {t('Không di chuyển')}</button>}
      {transfer && transfer !== direct && <button disabled={disabled} type="button" className="tm-inline-action" onClick={()=>change(transfer)}>
        {transfer} · {t('Giả sử di chuyển 15 phút')}</button>}
      {!direct && <small>{t('Không còn khung giờ phù hợp sau giờ này.')}</small>}
    </div>
  </div>;
}
