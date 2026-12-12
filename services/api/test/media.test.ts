import { expect, it } from 'vitest';
import sharp from 'sharp';
import { cleanWebp } from '../src/media.ts';

it('decodes only bounded, single-frame WebP images without metadata', async () => {
  const sample = (width: number) => sharp({ create: { width, height: 32, channels: 4, background: '#11223366' } });
  const image = await sample(64).webp().toBuffer();
  expect(await cleanWebp(image)).toBe(true);
  expect(await cleanWebp(await sample(64).webp({ lossless: true }).toBuffer())).toBe(true);
  expect(await cleanWebp(await sample(1601).webp().toBuffer())).toBe(false);
  expect(await cleanWebp(await sample(64).withExif({ IFD0: { Artist: 'Test' } }).webp().toBuffer())).toBe(false);
  expect(await cleanWebp(await sample(64).png().toBuffer())).toBe(false);
  expect(await cleanWebp(image.subarray(0, 24))).toBe(false);
  const invalid = Buffer.from('RIFF\x0c\0\0\0WEBPVP8 \0\0\0\0','binary');
  expect(await cleanWebp(invalid)).toBe(false);
});
