import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, rmdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { MediaRejected } from './images.mjs';
import {maxVideoBytes} from './limits.mjs';

export {maxVideoBytes};
const maxSeconds = 30;
const maxRenditionBytes = 12 * 1024 * 1024;
const run = promisify(execFile);

export function localVideoTools() {
  const { TRIPMATE_FFMPEG_PATH: encode, TRIPMATE_FFPROBE_PATH: probe } = process.env;
  if (!encode && !probe) return null;
  if (!encode || !probe || !isAbsolute(encode) || !isAbsolute(probe)) {
    throw new Error('Configure absolute paths to both local video tools');
  }
  return { encode, probe };
}

function videoContainer(bytes, mime) {
  const mp4 = bytes.toString('ascii', 4, 8) === 'ftyp';
  const webm = bytes.length > 4 && bytes.readUInt32BE(0) === 0x1a45dfa3;
  if (mp4 && mime === 'video/mp4') return 'mov';
  if (webm && mime === 'video/webm') return 'matroska';
  throw new MediaRejected('unsupported-video');
}

async function mediaTool(binary, args, cwd) {
  const result = await run(binary, args, {
    cwd, timeout: 20_000, maxBuffer: 64 * 1024, windowsHide: true,
  });
  return result.stdout;
}

export async function prepareVideo(bytes, mime, tools) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > maxVideoBytes) {
    throw new MediaRejected('video-size');
  }
  const format = videoContainer(bytes, mime);
  const scratch = await mkdtemp(join(tmpdir(), 'tripmate-video-'));
  try {
    await writeFile(join(scratch, 'upload'), bytes, { flag: 'wx' });
    const read = ['-protocol_whitelist', 'file', '-f', format, '-i', 'upload'];
    const details = JSON.parse(await mediaTool(tools.probe, [
      '-v', 'error', ...read, '-show_entries',
      'format=duration:stream=codec_type,codec_name,width,height,r_frame_rate:stream_disposition=attached_pic',
      '-of', 'json',
    ], scratch));
    const video = details.streams?.find(stream => stream.codec_type === 'video');
    const duration = Number(details.format?.duration);
    const [numerator, denominator] = (video?.r_frame_rate ?? '').split('/').map(Number);
    const fps = numerator / denominator;
    const supportedCodec = format === 'mov' ? ['h264', 'hevc', 'av1'] : ['vp8', 'vp9', 'av1'];
    if (!video || !supportedCodec.includes(video.codec_name) || video.disposition?.attached_pic === 1 ||
        details.streams.length > 4 || !Number.isFinite(fps) || fps <= 0 || fps > 60 ||
        !Number.isFinite(duration) || duration < 0.25 || duration > maxSeconds ||
        video.width < 16 || video.height < 16 || video.width * video.height > 8_300_000) {
      throw new MediaRejected('unsupported-video');
    }
    await mediaTool(tools.encode, [
      '-v', 'error', '-xerror', '-nostdin', '-max_alloc', '134217728', '-threads', '2', ...read,
      '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1',
      '-t', String(maxSeconds), '-vf', "scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
      '-r', String(Math.min(30, fps)), '-filter_threads', '2', '-c:v', 'libx264', '-threads', '2',
      '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '24', '-maxrate', '2600k', '-bufsize', '5200k',
      '-c:a', 'aac', '-ac', '2', '-b:a', '96k', '-movflags', '+faststart', 'display.mp4',
    ], scratch);
    const result = join(scratch, 'display.mp4');
    if ((await stat(result)).size > maxRenditionBytes) throw new MediaRejected('video-size');
    await mediaTool(tools.encode, [
      '-v', 'error', '-nostdin', '-protocol_whitelist', 'file', '-i', 'display.mp4',
      '-map', '0:v:0', '-frames:v', '1', '-threads', '1', 'poster.png',
    ], scratch);
    const display = await readFile(result);
    const poster = sharp(await readFile(join(scratch, 'poster.png')));
    const { width, height } = await poster.metadata();
    const thumb = await poster.resize(360, 360, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76 }).toBuffer();
    const id = createHash('sha256').update(display).digest('hex');
    return { id, kind: 'video', width, height, display, thumb };
  } catch (error) {
    if (error instanceof MediaRejected) throw error;
    throw new MediaRejected('malformed-video');
  } finally {
    await Promise.all(['upload', 'display.mp4', 'poster.png'].map(name => rm(join(scratch, name), { force: true })));
    await rmdir(scratch);
  }
}
