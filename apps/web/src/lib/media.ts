import { api } from './api';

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

export async function uploadPhoto(file: File, scope: 'post' | 'trip', targetId: string, index: number) {
  const blob = await webp(file);
  const { id, uploadUrl } = await api<{ id: string; uploadUrl: string | null }>('/v1/media/upload-intent', {
    method: 'POST', body: { scope, targetId, index, bytes: blob.size, mime: 'image/webp' },
  });
  if (uploadUrl) {
    const result = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'image/webp' }, body: blob, signal: AbortSignal.timeout(20_000) });
    if (!result.ok) throw new Error('Ảnh tải lên chưa hoàn tất. Hãy thử lại với cùng ảnh.');
  }
  return id;
}
