import type { z } from 'zod';
import type { guideCostRange } from '@tripmate/api-contract/social';

const dong = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function GuideFacts({ travelMonth, costRange }: { travelMonth?: string; costRange?: z.infer<typeof guideCostRange> }) {
  if (!travelMonth && !costRange) return null;
  const [year, month] = travelMonth?.split('-') ?? [];
  return <p className="tm-muted">
    {travelMonth && <>Đi tháng <time dateTime={travelMonth}>{month}/{year}</time></>}
    {travelMonth && costRange && ' · '}
    {costRange && <>Chi phí tham khảo {dong.format(costRange.min)} – {dong.format(costRange.max)} / chuyến</>}
  </p>;
}
