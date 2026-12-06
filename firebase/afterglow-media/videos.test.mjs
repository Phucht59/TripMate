import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import sharp from 'sharp';
import { localVideoTools, prepareVideo } from './videos.mjs';

const tools = localVideoTools();

test('video formats are verified and normalised to an MP4 and a private WebP poster', { skip: !tools }, async () => {
  const input = execFileSync(tools.encode, [
    '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=432x256:rate=24',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '1',
    '-metadata', 'title=Original private metadata', '-c:v', 'libx264', '-c:a', 'aac',
    '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ], { windowsHide: true, timeout: 5000 });
  await assert.rejects(prepareVideo(input, 'video/webm', tools), { code: 'unsupported-video' });
  const media = await prepareVideo(input, 'video/mp4', tools);
  assert.equal(media.display.toString('ascii', 4, 8), 'ftyp');
  assert.equal(media.display.includes(Buffer.from('Original private metadata')), false);
  assert.equal(media.kind, 'video');
  assert.equal(media.width, 432);
  assert.equal(media.height, 256);
  assert.equal((await sharp(media.thumb).metadata()).width, 360);
  assert.equal((await prepareVideo(input, 'video/mp4', tools)).id, media.id);
});
