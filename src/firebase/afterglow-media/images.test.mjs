import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import sharp from 'sharp';
import { maxImageBytes, prepareImage } from './images.mjs';

test('photos are decoded, bounded, stripped of metadata and converted into two renditions', async () => {
  const source = await sharp({
    create: { width: 2200, height: 1200, channels: 3, background: '#ff7a59' },
  }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const prepared = await prepareImage(source, 'image/jpeg');
  assert.equal(prepared.height, 1600);
  assert.ok(prepared.width < prepared.height);
  const display = await sharp(prepared.display).metadata();
  const thumb = await sharp(prepared.thumb).metadata();
  assert.equal(display.format, 'webp');
  assert.equal(display.exif, undefined);
  assert.equal(display.orientation, undefined);
  assert.equal(thumb.height, 360);
  assert.equal((await prepareImage(source)).id, prepared.id);
});

test('a Singapore photograph produces a smaller thumbnail without changing its aspect ratio', async () => {
  const photo = await readFile(new URL('../../app/assets/coastal/bay.webp', import.meta.url));
  const prepared = await prepareImage(photo, 'image/webp');
  const thumb = await sharp(prepared.thumb).metadata();
  assert.ok(prepared.thumb.length < photo.length);
  assert.ok(Math.abs(thumb.width / thumb.height - prepared.width / prepared.height) < .01);
});

test('reject mismatched, oversized and truncated input', async () => {
  await assert.rejects(prepareImage(Buffer.alloc(maxImageBytes + 1)), { code: 'image-size' });
  await assert.rejects(prepareImage(Buffer.from('<svg/>'), 'image/png'), { code: 'unsupported-image' });
  await assert.rejects(prepareImage(Buffer.from([0xff, 0xd8, 0xff, 0xff]), 'image/jpeg'), { code: 'malformed-image' });
  await assert.rejects(prepareImage(Buffer.from([0xff, 0xd8, 0xff, 0xff]), 'image/png'), { code: 'content-type-mismatch' });
});
