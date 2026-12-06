const endpoint = 'http://127.0.0.1:9199';
const bucket = 'demo-tripmate-media.appspot.com';
const allowed = /^(?:display|thumb)$/;
const uidPattern = /^[A-Za-z0-9_-]{1,128}$/;
export const assetPattern = /^[a-f0-9]{64}$/;

export function renditionMime(variant, kind) {
  return variant === 'display' && kind === 'video' ? 'video/mp4' : 'image/webp';
}

function objectName(uid, id, variant, kind) {
  if (!uidPattern.test(uid) || !assetPattern.test(id) || !allowed.test(variant)) {
    throw new Error('Invalid media path');
  }
  const ext = renditionMime(variant, kind) === 'video/mp4' ? 'mp4' : 'webp';
  return `v5/${uid}/${id}/${variant}.${ext}`;
}

function request(path, options = {}) {
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST !== '127.0.0.1:9199') {
    throw new Error('Afterglow media requires the local Storage emulator');
  }
  const { headers, ...rest } = options;
  return fetch(endpoint + path, {
    ...rest,
    headers: { Authorization: 'Bearer owner', ...headers },
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  });
}

export async function storeImage(uid, image) {
  await Promise.all(['display', 'thumb'].map(async variant => {
    const name = encodeURIComponent(objectName(uid, image.id, variant, image.kind));
    const result = await request(`/upload/storage/v1/b/${bucket}/o?uploadType=media&name=${name}`, {
      method: 'POST',
      headers: { 'Content-Type': renditionMime(variant, image.kind) },
      body: image[variant],
    });
    if (!result.ok) throw new Error('Object storage did not confirm the upload');
    await result.json();
  }));
}

export async function readImage(uid, id, variant, kind) {
  const name = encodeURIComponent(objectName(uid, id, variant, kind));
  const result = await request(`/storage/v1/b/${bucket}/o/${name}?alt=media`);
  if (!result.ok) throw new Error('Media object is unavailable');
  return Buffer.from(await result.arrayBuffer());
}

export async function removeImage(uid, id, kind) {
  await Promise.all(['display', 'thumb'].map(async variant => {
    const name = encodeURIComponent(objectName(uid, id, variant, kind));
    const result = await request(`/storage/v1/b/${bucket}/o/${name}`, { method: 'DELETE' });
    if (!result.ok && result.status !== 404) throw new Error('Could not remove the media object');
  }));
}
