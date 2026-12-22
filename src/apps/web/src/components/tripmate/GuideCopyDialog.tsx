import { DateClash, useTripDates } from './DateClash';
import { CalendarDays } from 'lucide-react';
import { useTranslate } from '@/lib/language';
import { useMemo, useState, type FormEvent } from 'react';
import { pendingCopies } from '@/lib/copyIntent';
import { useSession } from '@/lib/session';
import { useLocation, useNavigate } from 'react-router-dom';
import { Message, Modal } from './Controls';
import { api, operationKey, TripMateError, useMutation } from '@/lib/api';

export function GuideCopyDialog({ guide, close, context, onUnavailable }: { onUnavailable?: () => void; context?:string; guide: { id: string; title?: string; version: number; days?: number; itinerary?: unknown[] }; close: () => void }) {
  const generation = useSession(state => state.generation);
  return <CopyForm key={JSON.stringify([generation, guide.id, guide.version])} guide={guide} close={close} context={context} onUnavailable={onUnavailable} />;
}

function CopyForm({guide,close,context,onUnavailable}: Parameters<typeof GuideCopyDialog>[0]) {
  const t = useTranslate();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [date, setDate] = useState(() => pendingCopies.find(guide)?.startDate ?? '');
  const days = guide.itinerary?.length || guide.days || 1;
  const end = date && new Date(Date.parse(date) + (days - 1) * 86400000).toISOString().slice(0, 10);
  const dates = useTripDates(guide.title ? date : '', end);
  const retry = pendingCopies.find(guide, date);
  const scope = useMemo(() => ({ date }), [date]);
  const copy = useMutation(async ({ startDate, operationId }: { startDate: string | null; operationId: string }) => {
    const generation = useSession.getState().generation;
    try {
      return await api<{ id: string }>('/v1/trips/copy', {
        method: 'POST', body: { operationId, guideId: guide.id, version: guide.version, startDate },
      });
    } catch (error) {
      if (error instanceof TripMateError && [400, 404, 409, 422].includes(error.status)) pendingCopies.finish(operationId);
      if (generation === useSession.getState().generation && error instanceof TripMateError && [403,404,410].includes(error.status))
        onUnavailable?.();
      throw error;
    }
  }, scope);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const startDate = date || null;
    const operationId = pendingCopies.begin(guide, date, operationKey);
    const saved = await copy.run({ startDate, operationId });
    if (saved) { pendingCopies.finish(operationId); close();
      const tripOrigin = pathname.startsWith('/guides/') ? 'guide' : pathname.startsWith('/posts/') ? 'post' : undefined;
      navigate(`/trips/${saved.id}/planner`, { state: { tripOrigin } });
    }
  }
  // Keep the reader's date and any pending request, without rendering
  // the source or a submit control until this exact version is authorized.
  if (!guide.title) return null;
  return <Modal sheet busy={copy.pending} title={t("Tạo chuyến riêng")} close={() => { if (!copy.pending) close(); }}>
    <form className="tm-form" onSubmit={submit}>
      <strong>{guide.title} {t("· Bản")} {guide.version}</strong>
      {context && <strong className="tm-linked-place">{context}</strong>}
      <p>{t("Bạn sẽ có lịch trình riêng, có thể đổi từng điểm dừng mà không ảnh hưởng đến cẩm nang gốc. Ghi chú riêng và chi tiêu của tác giả không được sao chép.")}</p>
      <label>{t("Ngày bắt đầu")}<span className="tm-date-slot">
        {!date && <span aria-hidden="true"><CalendarDays size={16}/> {t("Chọn ngày")}</span>}
        <input name="startDate" type="date" value={date} onChange={event => setDate(event.target.value)} disabled={copy.pending} />
      </span></label>
      <p className="tm-muted">{t("Để trống nếu chưa chốt ngày.")}</p>
      <DateClash result={dates} />
      {retry && !copy.pending && <p role={copy.error ? "alert" : "status"}>{t("Chưa nhận được xác nhận. Thử lại với cùng ngày để tránh tạo chuyến trùng.")}</p>}
      {(!retry || (copy.error instanceof TripMateError && copy.error.status < 500)) && <Message error={copy.error} />}
      <button className="tm-button tm-primary" disabled={copy.pending}>{copy.pending ? t("Đang tạo…") : retry ? t("Kiểm tra & thử lại") : t("Tạo chuyến riêng")}</button>
    </form>
  </Modal>;
}
