import {paintStory,frameW,frameH,type StoryScene} from './storyScene';
function encodePixels(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, quality: number) {
  const worker = new Worker(new URL('./encode.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Blob>((resolve, reject) => {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const fail = () => reject(new Error('Chưa thể xử lý ảnh. Kiểm tra kết nối và thử lại.'));
    worker.onmessage = event => event.data ? resolve(new Blob([event.data], { type: 'image/webp' })) : fail();
    worker.onerror = event => { event.preventDefault(); fail(); };
    worker.onmessageerror = fail;
    worker.postMessage({ pixels, quality }, [pixels.data.buffer]);
  }).finally(() => worker.terminate());
}

async function decode(file: File) {
  try { return await createImageBitmap(file); }
  catch {
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try { await image.decode(); return image; }
    catch { throw new Error('Không đọc được ảnh này. Hãy thử bản JPEG hoặc PNG.'); }
    finally { URL.revokeObjectURL(image.src); }
  }
}

// The opaque sRGB canvas has no alpha or source metadata to retain. Browsers
// may still wrap its VP8 frame with a display profile (VP8X + ICCP).
export async function plainFrame(blob: Blob) {
  const bytes = await blob.arrayBuffer();
  const view = new DataView(bytes);
  for (let at = 12; at + 8 <= bytes.byteLength;) {
    const length = view.getUint32(at + 4, true);
    const end = at + 8 + length + (length & 1);
    if (end > bytes.byteLength) break;
    const kind = view.getUint32(at);
    if (kind === 0x56503820 || kind === 0x5650384c) { // VP8 / VP8L
      if (at === 12 && end === bytes.byteLength) return blob;
      view.setUint32(4, 4 + end - at, true);
      return new Blob([bytes.slice(0, 12), bytes.slice(at, end)], { type:'image/webp' });
    }
    at = end;
  }
  throw new Error('Ảnh này bị lỗi khi xử lý. Hãy chọn ảnh khác.');
}

// Some engines perform native WebP encoding synchronously inside toBlob.
// Detect blocking work only (not async encoding time), then use the existing
// worker for subsequent frames without relying on the browser's user agent.
let blockingEncoder = false;

function nativeWebP(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>(resolve => {
    const start = performance.now();
    canvas.toBlob(resolve, 'image/webp', quality / 100);
    if (performance.now() - start > 50) blockingEncoder = true;
  });
}

// Drawing can be deferred until getImageData or toBlob. Move both the
// resize and the first encode off the UI thread for large camera photos.
async function cameraPreview(image: ImageBitmap) {
  const worker = new Worker(new URL('./camera.worker.ts', import.meta.url), {type:'module'});
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<Blob | null>(resolve => {
      timer = setTimeout(() => resolve(null), 15_000);
      worker.onmessage = event => resolve(event.data);
      worker.onerror = event => { event.preventDefault(); resolve(null); };
      worker.onmessageerror = () => resolve(null);
      worker.postMessage(image,[image]);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function webp(file: File, storyFocus?: number | StoryScene) {
  let image = await decode(file);
  if (storyFocus === undefined && typeof OffscreenCanvas !== 'undefined' && 'close' in image &&
      file.type === 'image/jpeg' && image.width * image.height >= 6_000_000) {
    const result = await cameraPreview(image).catch(() => null);
    if (result?.type === 'image/webp' && result.size && result.size <= 1024 * 1024) return await plainFrame(result);
    // Transfer detaches the bitmap. Preserve the existing quality ladder
    // when the worker is unavailable or its first output is too large.
    if (!image.width) image = await decode(file);
  }
  const canvas = document.createElement('canvas');
  const crop = storyFocus !== undefined;
  const scene=typeof storyFocus==='object'?storyFocus:undefined;
  const focus = typeof storyFocus==='number' ? storyFocus/100 : .5;
  const sourceWidth = scene ? frameW : crop ? Math.min(image.width, image.height * 9 / 16) : image.width;
  const sourceHeight = scene ? frameH : crop ? Math.min(image.height, image.width * 16 / 9) : image.height;
  const x = (image.width - sourceWidth) * focus;
  const y = (image.height - sourceHeight) * focus;
  const longest = Math.max(sourceWidth, sourceHeight);
  // Some engines undersample high-frequency detail when drawing a 12 MP
  // original straight to 1600 px. Filter through a bounded intermediate
  // surface before the final draw. Neither step is a lossy file encode.
  const intermediate = longest > 3200 && typeof OffscreenCanvas === 'undefined'
    ? document.createElement('canvas') : null;
  try {
    if (intermediate) {
      const ratio = Math.min(.5, 2400 / longest);
      intermediate.width = Math.max(1,Math.round(sourceWidth * ratio));
      intermediate.height = Math.max(1,Math.round(sourceHeight * ratio));
      const half = intermediate.getContext('2d');
      if (!half) throw new Error('Không thể xử lý ảnh này.');
      half.imageSmoothingQuality = 'high';
      half.drawImage(image,x,y,sourceWidth,sourceHeight,0,0,intermediate.width,intermediate.height);
    }
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Không thể xử lý ảnh này.');
    let workerUnavailable = false;
    for (const width of [1600, 1360, 1120, 896, 640]) {
      const scale = Math.min(1, width / longest);
      const units = Math.max(1, Math.floor(sourceHeight * scale / 16));
      canvas.width = crop ? 9 * units : Math.max(1, Math.round(image.width * scale));
      canvas.height = crop ? 16 * units : Math.max(1, Math.round(image.height * scale));
      context.imageSmoothingQuality = 'high';
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      if(scene)paintStory(context,image,scene);
      else if (intermediate) context.drawImage(intermediate, 0, 0, canvas.width, canvas.height);
      else context.drawImage(image, x, y, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
      const camera = image.width * image.height >= 6_000_000 && file.type === 'image/jpeg';
      for (const quality of [camera ? 84 : 88, 80, 72]) {
        const large = canvas.width * canvas.height >= 400_000;
        const preferWorker = large && !workerUnavailable && (blockingEncoder || typeof OffscreenCanvas === 'undefined');
        let blob: Blob | null = null;
        if (preferWorker) {
          try { blob = await encodePixels(canvas,context,quality); }
          catch { workerUnavailable = true; } // e.g. offline without the WASM asset
        }
        blob ??= await nativeWebP(canvas,quality);
        if (blob?.type !== 'image/webp') blob = await encodePixels(canvas,context,quality);
        if (blob.size > 0 && blob.size <= 1024 * 1024) return await plainFrame(blob);
      }
    }
    throw new Error('Không thể tối ưu ảnh này. Hãy chọn ảnh khác.');
  } finally {
    if ('close' in image) image.close();
    canvas.width = canvas.height = 0;
    if (intermediate) intermediate.width = intermediate.height = 0;
  }
}

// Reuse already processed draft photos. A second lossy pass would degrade
// quality and invalidate the checksum when retrying a pending publication.
const processed = new WeakSet<File>();
export function rememberPhoto(file: File) { processed.add(file); }
// Draft copies have already been re-encoded without camera metadata.
export function isDraftPhoto(file: File) { return processed.has(file); }
// Caption editing, drafts and sending share one encode. Never decode two
// camera originals at once, even when composing again during an upload.
const encodings = new WeakMap<File, Promise<Blob>>();
let idle = Promise.resolve();
export function prepareStory(file: File, focus: number | StoryScene) {
  const task = idle.then(() => webp(file, focus));
  idle = task.then(() => {}, () => {});
  return task;
}

export function preparePhoto(file: File) {
  if (processed.has(file)) return Promise.resolve(file);
  const cached = encodings.get(file);
  if (cached) return cached;
  const task = idle.then(() => webp(file));
  encodings.set(file, task);
  idle = task.then(() => {}, () => { encodings.delete(file); });
  return task;
}

export async function warmPhotos(files: File[], signal: AbortSignal) {
  const failed: number[] = [];
  for (const [index,file] of files.entries()) {
    if (signal.aborted) break;
    // Only failed conversions leave the shared encode cache. A retry will
    // preserve the remaining images, their captions and display order.
    try { await preparePhoto(file); }
    catch { failed.push(index); }
  }
  return failed;
}

export async function prepareDraftPhotos(files: File[]) {
  const photos: File[] = [];
  for (const file of files) {
    if (processed.has(file)) { photos.push(file); continue; }
    const encoded = await preparePhoto(file);
    const photo = new File([encoded], 'tripmate-' + (photos.length + 1) + '.webp', {type:'image/webp'});
    rememberPhoto(photo);
    photos.push(photo);
  }
  return photos;
}
