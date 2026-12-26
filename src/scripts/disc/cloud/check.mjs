import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {waitUntil} from '@vercel/functions';
import {encode,version} from '../../../services/api/src/disc/native.ts';

assert.equal(typeof waitUntil,'function');
// Publish just the model identifier in the required static output directory.
await mkdir('public',{recursive:true});
// Fetch only public weights at build time if the release did not supply them.
if(!existsSync('vision/model.onnx')){
  const source='https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/dedd1e35000301332db9d8d769b3c0f9d5af72ad/onnx/vision_model_int8.onnx';
  const response=await fetch(source,{signal:AbortSignal.timeout(90000)});
  assert(response.ok && response.body,'Could not obtain pinned public vision weights');
  let total=0;
  const parts=[];
  for await(const chunk of response.body){
    total+=chunk.byteLength;
    assert(total<=94553333);
    parts.push(chunk);
  }
  const raw=Buffer.concat(parts);
  assert.equal(createHash('sha256').update(raw).digest('hex'),'0dd31785a2713f1113ef2272472165c69d580473dae38d7b47568ac587795e70');
  await writeFile('vision/model.onnx',raw,{flag:'wx'});
}
const frame=await sharp({create:{width:224,height:224,channels:3,background:'#699abd'}}).png().toBuffer();
const [row]=await encode([frame]);
assert.equal(row.model,version);
assert(row.scene && Number.isFinite(row.travel));
await writeFile('public/discovery-model.txt',version+'\n');
console.log('CPU inference verified with synthetic input:',version,process.platform,process.arch);
