import { api, TripMateError } from './api';
import { useSession } from './session';

async function webp(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không thể xử lý ảnh này.');
    for (const width of [1600, 1200, 800, 500]) {
      const scale = Math.min(1, width / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
      if (blob?.type === 'image/webp' && blob.size <= 1024 * 1024) return blob;
    }
    throw new Error('Không thể nén ảnh thành WebP dưới 1 MB.');
  } finally { bitmap.close(); }
}

export async function uploadPhoto(file: File, scope: 'post' | 'trip', targetId: string, index: number,
  generation = useSession.getState().generation) {
  const blob = await webp(file);
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const sha256 = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('');
  let ticket: { id: string; uploadUrl: string | null } | undefined;
  for (let slot = index; slot < (scope === 'trip' ? 20 : index + 1); slot++) {
    try {
      ticket = await api('/v1/media/upload-intent', {
        method: 'POST', generation, body: { scope, targetId, index: slot, bytes: blob.size, mime: 'image/webp', sha256 },
      });
      break;
    } catch (error) {
      if (scope !== 'trip' || !(error instanceof TripMateError) || error.status !== 409) throw error;
    }
  }
  if (!ticket) throw new Error('Chuyến đi đã đạt giới hạn 20 ảnh.');
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
  const { id, uploadUrl } = ticket;
  if (uploadUrl) {
    const result = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/webp' }, body: blob, signal: AbortSignal.timeout(20_000) });
    if (!result.ok) throw new Error('Ảnh tải lên chưa hoàn tất. Hãy thử lại với cùng ảnh.');
  }
  return id;
}
