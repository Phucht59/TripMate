import type { z } from 'zod';
import type { savedItem, savedKind } from '@tripmate/api-contract/social';
import { api, useMutation, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { BrandIcon } from './Brand';
import { Message } from './Controls';

type Kind = z.infer<typeof savedKind>;
const labels: Record<Kind, string> = { place: 'Lưu địa điểm', guide: 'Lưu Living Guide', post: 'Lưu bài viết' };

export function SaveButton({ kind, id, compact = false, short = false }: { kind: Kind; id: string; compact?: boolean; short?: boolean }) {
  const user = useSession(state => state.verified ? state.user : null);
  const path = `/v1/saved/${kind}/${id}`;
  const saved = useResource<z.infer<typeof savedItem> | null>(user ? path : null);
  const toggle = useMutation(async () => api(path, { method: 'PUT', body: { enabled: !saved.data } }));
  if (!user) return null;
  const label = saved.data ? 'Bỏ lưu' : labels[kind];
  return <>
    <button type="button" className={compact ? 'tm-icon-button tm-post-action-icon' : 'tm-button'} aria-pressed={Boolean(saved.data)}
      aria-label={label} title={compact ? label : undefined} disabled={saved.loading || toggle.pending || Boolean(saved.error)} onClick={async () => {
      if (await toggle.run(undefined)) saved.refresh();
    }}><BrandIcon name="bookmark" />{!compact && (short ? saved.data ? 'Bỏ lưu' : 'Lưu' : label)}</button>
    <Message error={saved.error ?? toggle.error} retry={saved.refresh} />
  </>;
}
