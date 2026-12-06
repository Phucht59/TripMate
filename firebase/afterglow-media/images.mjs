import { createHash } from 'node:crypto';
import sharp from 'sharp';
import {maxImageBytes} from './limits.mjs';

export {maxImageBytes};
const maxPixels = 24_000_000;
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpeg = Buffer.from([0xff, 0xd8, 0xff]);

export class MediaRejected extends Error {
  constructor(code) {
    super(code);
    this.name = 'MediaRejected';
    this.code = code;
  }
}

function sniff(bytes) {
  if (bytes.subarray(0, jpeg.length).equals(jpeg)) return 'jpeg';
  if (bytes.subarray(0, png.length).equals(png)) return 'png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  throw new MediaRejected('unsupported-image');
}

export async function prepareImage(bytes, contentType) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > maxImageBytes) {
    throw new MediaRejected('image-size');
  }
  const kind = sniff(bytes);
  if (contentType && contentType !== `image/${kind}`) {
    throw new MediaRejected('content-type-mismatch');
  }

  const source = sharp(bytes, { limitInputPixels: maxPixels, failOn: 'warning' });
  try {
    const metadata = await source.metadata();
    if (metadata.format !== kind || !metadata.width || !metadata.height ||
        metadata.width < 16 || metadata.height < 16 || (metadata.pages ?? 1) !== 1) {
      throw new MediaRejected('malformed-image');
    }
    const { data: display, info } = await source.rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .toColourspace('srgb').webp({ quality: 83 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await sharp(display)
      .resize({ width: 360, height: 360, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 74 }).toBuffer();
    const id = createHash('sha256').update(display).digest('hex');
    return { id, width: info.width, height: info.height, display, thumb };
  } catch (error) {
    if (error instanceof MediaRejected) throw error;
    throw new MediaRejected('malformed-image');
  }
}
