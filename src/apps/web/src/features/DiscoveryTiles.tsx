import './place-reader.css';
import './travel-search.css';
import { hasCoordinates } from '@/lib/placeCoordinates';
import { useTranslate } from '@/lib/language';
import { GuideCopyDialog } from '@/components/tripmate/GuideCopyDialog';
import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { z } from 'zod';
import { type guideDetail } from '@tripmate/api-contract/social';
import { Empty,Message } from '@/components/tripmate/Controls';
import { GuideFacts } from '@/components/tripmate/GuideFacts';
import { TripMateError,usePaged } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

type Guide = z.infer<typeof guideDetail>;
export function PlaceTile({ place, focusPin, active }: { place: CatalogPlace; focusPin?:(id:string)=>void;active?:boolean }) {
  const t = useTranslate();
  const [failed, setFailed] = useState('');
  const tile=<Link className="tm-place-card" to={`/places/${place.id}`}>
    {place.photo && failed !== place.photo ? <img src={place.photo} alt="" loading="lazy" onError={() => setFailed(place.photo)} /> : <span className="tm-place-placeholder" aria-hidden="true"><MapPin size={28} /></span>}
    <div data-photo-caption><strong>{place.name}</strong><span>{place.destination} · {t(place.category)}</span></div>
  </Link>;
  return focusPin && hasCoordinates(place.coordinates) ? <div className="tm-atlas-row">
    {tile}
    <button type="button" title={t("Xem trên bản đồ")} aria-label={t("Xem trên bản đồ")+' · '+place.name} aria-pressed={active}
      onClick={()=>focusPin(place.id)}><MapPin size={18}/></button>
  </div> : tile;
}

export function GuideTile({ guide, featured = false, placeKey }: { guide: Guide; featured?: boolean; placeKey?: string }) {
  const t = useTranslate();
  const [copy, setCopy] = useState(false);
  const user = useSession(state => state.verified ? state.user : null);
  const [denied, setDenied] = useState<Guide>();
  if (denied === guide) return <Empty>{t("Lịch trình này hiện không khả dụng.")}</Empty>;
  if (featured && guide.cover) return <article className="tm-guide-card tm-card tm-guide-featured">
    <img src={guide.cover} alt="" fetchPriority="high" />
    <div data-photo-caption>
      <p className="tm-photo-eyebrow">{t("Cẩm nang nổi bật")}{guide.travelMonth && ' · ' + t('Đi tháng') + ' ' + guide.travelMonth.slice(5) + '/' + guide.travelMonth.slice(0, 4)}</p>
      <h3>{guide.title}</h3>
      <div className="tm-guide-facts-line">
        <GuideFacts compact costRange={guide.costRange} />
        <p className="tm-guide-byline">{guide.itinerary.length} {t("ngày", guide.itinerary.length)} · @{guide.author.handle}</p>
      </div>
      <div className="tm-actions">
        {user ? <button type="button" className="tm-button tm-primary" onClick={() => setCopy(true)}>{t("Tạo chuyến riêng")}</button>
          : <Link className="tm-button tm-primary" to="/auth" state={{ returnTo: '/guides/' + guide.id }}>{t("Tạo chuyến riêng")}</Link>}
        <Link className="tm-button tm-photo-action" to={'/guides/' + guide.id}>{t("Xem cẩm nang")}</Link>
      </div>
    </div>
    {copy && <GuideCopyDialog guide={guide} onUnavailable={() => { setDenied(guide); setCopy(false); }} close={() => setCopy(false)} />}
  </article>;
  return <Link state={placeKey ? { placeKey } : undefined} className={`tm-guide-card tm-card ${featured && guide.cover ? 'tm-guide-featured' : ''}`} to={`/guides/${guide.id}`}>
    {guide.cover && <img src={guide.cover} alt="" loading="lazy" />}
    <div>
      <p className="tm-muted">{guide.destination} · {guide.itinerary.length} {t("ngày", guide.itinerary.length)}</p>
      <h3>{guide.title}</h3>
      <GuideFacts travelMonth={guide.travelMonth} costRange={guide.costRange} />
      <p className="tm-clamped">{guide.summary}</p>
      <span className="tm-muted">@{guide.author.handle}</span>
    </div>
  </Link>;
}

// Keep a pagination failure next to the last result. Retrying the first
// request would discard earlier pages and move the reader back to the top.
export function MoreResults<T>({ page, run, label }: { label?: string; page: ReturnType<typeof usePaged<T>>; run?: () => void }) {
  const t = useTranslate();
  const next = run ?? (() => void page.more.run(undefined));
  if (!page.cursor) return null;
  const { error, pending } = page.more;
  if (error instanceof TripMateError && error.status === 401) return <Message error={error} />;
  return <div className="tm-result-next">
    {error && <span role="alert">{error instanceof TripMateError && error.status === 503
      ? t("Chưa tải thêm được kết quả.") : t(error.message)}</span>}
    <button type="button" className="tm-inline-action" aria-disabled={pending}
      onClick={() => { if (!pending) next(); }}>
      {pending ? t("Đang tải…") : error ? t("Thử lại") : label ?? t("Tải thêm")}
    </button>
  </div>;
}
