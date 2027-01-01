import { useNearTile } from '@/lib/useNearTile';
import { useTranslate } from '@/lib/language';
import type { z } from 'zod';
import type { savedKind } from '@tripmate/api-contract/social';
import { useSavedAction } from '@/lib/useSharedAction';
import { useSession } from '@/lib/session';
import { BrandIcon } from './Brand';
import { TripMateError } from '@/lib/api';
import { RefreshCw } from 'lucide-react';
import { Message } from './Controls';

type Kind = z.infer<typeof savedKind>;
const labels: Record<Kind, string> = { place: 'Lưu địa điểm', guide: 'Lưu cẩm nang', post: 'Lưu bài viết' };

export function SaveButton({ kind, id, context, compact = false, short = false, onMap = false, marker, grouped=false }: { kind: Kind; id: string; context?:string; compact?: boolean; short?: boolean; onMap?: boolean; marker?:{id:string;viewerSaved?:boolean}; grouped?:boolean }) {
  const t = useTranslate();
  const user = useSession(state => state.verified ? state.user : null);
  const path = `/v1/saved/${kind}/${id}`;
  // A compact action can belong to a long feed, message thread or plan.
  // Admit it just ahead of scrolling or keyboard focus, once per mount.
  const defer = compact && typeof IntersectionObserver !== 'undefined';
  const { tile, visible } = useNearTile<HTMLButtonElement>(Boolean(user) && defer,true);
  const ready = !defer || visible;
  const saved = useSavedAction(path, Boolean(user) && ready, marker,grouped);
  if (!user) return null;
  const waiting = saved.value === undefined && !saved.error;
  const unavailable = !ready || waiting || saved.pending || Boolean(saved.error);
  const object = kind==='post'?t('Bỏ lưu bài viết'):kind==='place'?t('Bỏ lưu địa điểm'):t('Bỏ lưu cẩm nang');
  const label = waiting ? t('Đang tải…') : t(saved.value ? 'Bỏ lưu' : labels[kind]);
  return <>
    <button ref={tile} type="button" className={compact ? 'tm-icon-button tm-post-action-icon tm-save-action' : 'tm-button'} aria-pressed={waiting || saved.error ? undefined : Boolean(saved.value)}
      aria-busy={waiting || !!saved.pending} aria-disabled={unavailable}
      data-save-kind={kind} aria-label={(saved.value?object:label)+(context?' · '+context:'')} title={compact ? (saved.value?object:label) : undefined} onClick={event=>{
        if (unavailable) return;
        const card=event.currentTarget.closest<HTMLElement>('[data-display]');
        saved.toggle(card?.dataset.qualified===card?.dataset.display?card?.dataset.display:undefined);
      }}><BrandIcon name="bookmark" />{!compact && (short && !waiting ? t(saved.value ? 'Bỏ lưu' : 'Lưu') : label)}</button>
    {onMap && saved.error && !(saved.error instanceof TripMateError && saved.error.status === 401)
      ? <div className="tm-pin-problem" role="alert">
          <span>{saved.error instanceof TripMateError && [403, 404, 410].includes(saved.error.status)
            ? t('Địa điểm không còn khả dụng.') : t('Chưa xác nhận trạng thái lưu.')}</span>
          <button type="button" disabled={saved.pending} onClick={() => {
            // Re-read the bookmark only. A missing acknowledgement is not a failed write.
            tile.current?.focus({ preventScroll: true });
            void saved.refresh();
          }}><RefreshCw size={15} aria-hidden="true"/>{t('Kiểm tra lại')}</button>
        </div>
      : <Message error={saved.error} retry={() => {
          tile.current?.focus();
          void saved.refresh();
        }} />}
  </>;
}
