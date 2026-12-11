import type { z } from 'zod';
import type { savedItem, savedKind } from '@tripmate/api-contract/social';
import { api, useMutation, useResource } from '@/lib/api';
import { useSession } from '@/lib/session';
import { BrandIcon } from './Brand';
import { Message } from './Controls';

type Kind = z.infer<typeof savedKind>;
const labels: Record<Kind, string> = { place: 'Lưu địa điểm', guide: 'Lưu Living Guide', post: 'Lưu bài viết' };

export function SaveButton({ kind, id }: { kind: Kind; id: string }) {
  const user = useSession(state => state.user);
  const path = `/v1/saved/${kind}/${id}`;
  const saved = useResource<z.infer<typeof savedItem> | null>(user ? path : null);
  const toggle = useMutation(async () => api(path, { method: 'PUT', body: { enabled: !saved.data } }));
  if (!user) return null;
  return <>
    <button type="button" className="tm-button" disabled={saved.loading || toggle.pending || Boolean(saved.error)} onClick={async () => {
      if (await toggle.run(undefined)) saved.refresh();
    }}><BrandIcon name="bookmark" /> {saved.data ? 'Bỏ lưu' : labels[kind]}</button>
    <Message error={saved.error ?? toggle.error} retry={saved.refresh} />
  </>;
}
