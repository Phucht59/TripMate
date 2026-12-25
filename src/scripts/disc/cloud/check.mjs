import sharp from 'sharp';
import assert from 'node:assert/strict';
import {waitUntil} from '@vercel/functions';
import {encode,version} from '../../../services/api/src/disc/native.ts';

assert.equal(typeof waitUntil,'function');
const frame=await sharp({create:{width:224,height:224,channels:3,background:'#699abd'}}).png().toBuffer();
const [row]=await encode([frame]);
assert.equal(row.model,version);
assert(row.scene && Number.isFinite(row.travel));
console.log('CPU inference verified with synthetic input:',version,process.platform,process.arch);
