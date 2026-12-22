import type { inspectSlot } from '@tripmate/api-contract';
import { useTranslate } from '@/lib/language';

export function ClockNotice({issue}:{issue:ReturnType<typeof inspectSlot>['clockIssue']}) {
  const t=useTranslate();
  if(!issue)return null;
  return <small className="tm-clock-notice" role={issue==='gap'?'alert':'status'}>
    {t(issue==='gap'?'Giờ này không tồn tại ở múi giờ chuyến đi. Hãy chọn giờ khác.':
       issue==='repeated'?'Giờ này xuất hiện hai lần. Hãy xác nhận với nhóm trước khi đi.':
       'Chưa kiểm tra được giờ địa phương.')}
  </small>;
}

export function SlotNotice({check, change, disabled}: {
  check: ReturnType<typeof inspectSlot<{title:string; time:string|null; visit?:{minutes:number}}>>;
  change: (time:string)=>void;
  disabled?: boolean;
}) {
  const t = useTranslate();
  if (!check.overlaps.length || check.clockIssue==='gap')return <ClockNotice issue={check.clockIssue}/>;
  const direct = check.next(0);
  const transfer = check.next(15);
  return <div className="tm-overlap tm-stack">
    <ClockNotice issue={check.clockIssue}/>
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
