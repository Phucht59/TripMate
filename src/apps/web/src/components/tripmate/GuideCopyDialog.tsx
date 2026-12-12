import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Message, Modal } from './Controls';
import { api, operationKey, useMutation } from '@/lib/api';

export function GuideCopyDialog({ guide, close }: { guide: { id: string; title: string; version: number }; close: () => void }) {
  const navigate = useNavigate();
  const [operationId] = useState(operationKey);
  const copy = useMutation(async (startDate: string | null) => api<{ id: string }>('/v1/trips/copy', {
    method: 'POST', body: { operationId, guideId: guide.id, version: guide.version, startDate },
  }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const startDate = String(new FormData(event.currentTarget).get('startDate')) || null;
    const saved = await copy.run(startDate);
    if (saved) { close(); navigate(`/trips/${saved.id}/planner`); }
  }
  return <Modal sheet busy={copy.pending} title="Dùng làm chuyến đi" close={() => { if (!copy.pending) close(); }}>
    <form className="tm-form" onSubmit={submit}>
      <p>{guide.title} · V{guide.version}</p>
      <label>Ngày bắt đầu<input name="startDate" type="date" disabled={copy.pending} /></label>
      <p className="tm-muted">Để trống nếu chưa chốt ngày.</p>
      <Message error={copy.error} />
      <button className="tm-button tm-primary" disabled={copy.pending}>{copy.pending ? 'Đang tạo…' : 'Tạo chuyến đi'}</button>
    </form>
  </Modal>;
}
