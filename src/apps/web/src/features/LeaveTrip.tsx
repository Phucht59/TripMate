import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { ConfirmRemoval } from '@/components/tripmate/Controls';
import { api, operationKey, TripMateError, useMutation } from '@/lib/api';
import { useTranslate } from '@/lib/language';
import { useTrip } from './Trips';
import { useTripDenial } from './useTripDenial';

type Intent = { operationId: string; grantVersion: string };

export function LeaveTrip() {
  const { data, recheck } = useTrip();
  const navigate = useNavigate();
  if (data.role === 'OWNER' || !data.grantVersion) return null;
  return <LeaveMembership key={data.trip.id} type="trip" id={data.trip.id} title={data.trip.title}
    version={data.grantVersion} recheck={recheck} onLeft={() => navigate('/trips', { replace: true })} />;
}

export function LeaveMembership({ type, id, version, recheck, onLeft, title }: {
  type: 'trip' | 'chat'; id: string; version: string; recheck: () => void; onLeft: () => void; title: string;
}) {
  const t = useTranslate();
  const chat = type === 'chat';
  const path = chat ? '/v1/inbox/' : '/v1/trips/';
  const action = chat ? t('Rời nhóm chat') : t('Rời chuyến đi');
  const [intent, setIntent] = useState<Intent | null>(null);
  const leave = useMutation((body: Intent) => api<{ ok: boolean }>(path + id + '/leave', {
    method: 'POST', body,
  }), intent ?? undefined);
  useTripDenial(recheck, leave.error);
  const stale = intent?.grantVersion !== version || (leave.error instanceof TripMateError && leave.error.status === 409);
  return <>
    <button type="button" className="tm-inline-action tm-leave-trip"
      onClick={() => setIntent({ operationId: operationKey(), grantVersion: version })}>
      <LogOut size={17} aria-hidden="true" />{action}
    </button>
    {intent && <ConfirmRemoval title={action} pending={leave.pending} error={stale ? undefined : leave.error}
      label={stale ? 'Kiểm tra lại' : chat ? 'Xác nhận rời nhóm' : 'Xác nhận rời chuyến'} keep="Hủy" progress="Đang xử lý…"
      cancel={() => setIntent(null)} confirm={async () => {
        if (stale) { setIntent(null); recheck(); return; }
        if ((await leave.run(intent))?.ok) onLeft();
      }}>
      <strong>{title}</strong><br/>
      {stale ? t('Quyền tham gia đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.') :
        chat ? t('Bạn sẽ mất quyền xem tin nhắn và bài viết nhóm. Nội dung đã gửi vẫn ở lại. Quyền truy cập chuyến đi không thay đổi.') :
        t('Bạn sẽ mất quyền xem chuyến đi và cần lời mời mới để quay lại. Các khoản chi vẫn được lưu. Bạn vẫn ở trong các nhóm chat đã tham gia.')}
    </ConfirmRemoval>}
  </>;
}
