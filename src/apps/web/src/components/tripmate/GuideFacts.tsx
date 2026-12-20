import { useTranslate } from '@/lib/language';
import type { z } from 'zod';
import type { guideCostRange } from '@tripmate/api-contract/social';

const dong = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const abbreviated = new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 });

export function GuideFacts({ travelMonth, costRange, compact = false }: {
  travelMonth?: string; costRange?: z.infer<typeof guideCostRange>; compact?: boolean;
}) {
  const t = useTranslate();
  if (!travelMonth && !costRange) return null;
  const [year, month] = travelMonth?.split('-') ?? [];
  return <p className="tm-muted">
    {travelMonth && <>{t("Đi tháng")} <time dateTime={travelMonth}>{month}/{year}</time></>}
    {travelMonth && costRange && ' · '}
    {costRange && (compact ? <span title={t('Chi phí tham khảo')+' ' + dong.format(costRange.min) + ' – ' + dong.format(costRange.max) + ' '+t('/ chuyến')}>
      {abbreviated.format(costRange.min)} – {abbreviated.format(costRange.max)} {t("₫/chuyến")}
    </span> : <>{t("Chi phí tham khảo")} {dong.format(costRange.min)} – {dong.format(costRange.max)} {t("/ chuyến")}</>)}
  </p>;
}
