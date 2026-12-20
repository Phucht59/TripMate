import encode from '@jsquash/webp/encode.js';

self.onmessage = async ({ data }) => {
  try {
    const result = await encode(data.pixels, { quality: data.quality });
    self.postMessage(result, { transfer: [result] });
  } catch { self.postMessage(null); }
};
