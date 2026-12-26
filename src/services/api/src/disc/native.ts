import {createRequire} from 'node:module';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import type {Encoder} from './photos.ts';

// Keep label order, normalization and score margins aligned with scripts/disc/encode.py.
// Only the vision weights and the fixed 20 x 768 prompt centers are deployed.
const labels=['nature','sea','architecture','landmark','food','cafe','drink','hotel','road','transport',
  'activity','scenic-person','group','portrait','menu','map','poster','screen','meme','other'];
export const version='siglip2-dedd1e3500-int8-single-d9760b114d';
const width=768,size=224*224;
const checksum=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const clip=(n:number)=>Math.round(Math.max(0,Math.min(1,n))*10000)/10000;
type Runtime={Tensor:new(type:string,input:Float32Array,shape:number[])=>unknown;
  InferenceSession:{create:(bytes:Buffer,settings:object)=>Promise<{
    run:(input:object,names:string[])=>Promise<Record<string,{data:Float32Array}>>}>}};
async function load(){
  const root=process.cwd();
  const ort=createRequire(join(root,'package.json'))('onnxruntime-node') as Runtime;
  const [weights,raw]=await Promise.all([readFile(join(root,'vision/model.onnx')),readFile(join(root,'vision/centers.npy'))]);
  if(checksum(weights)!=='0dd31785a2713f1113ef2272472165c69d580473dae38d7b47568ac587795e70' ||
     checksum(raw)!=='b41026f5c4464ccfae14363763c33abea26d0f05f1c564cf445d37681e6fc791')throw Error('model-integrity');
  const centers=new Float32Array(raw.buffer,raw.byteOffset+128,width*labels.length);
  const session=await ort.InferenceSession.create(weights,{executionProviders:['cpu'],intraOpNumThreads:2,
    interOpNumThreads:1,logSeverityLevel:3});
  return {ort,centers,session};
}
let loader:ReturnType<typeof load>|undefined;
export const encode:Encoder=async photos=>{
  if(photos.length<1 || photos.length>5)throw Error('batch');
  const {default:sharp}=await import('sharp');
  const {ort,centers,session}=await (loader??=load().catch(e=>{loader=undefined;throw e}));
  const results=[];
  for(const photo of photos){
    const rgb=await sharp(photo,{limitInputPixels:size}).removeAlpha().toColourspace('srgb').raw().toBuffer();
    if(rgb.length!==size*3)throw Error('input-size');
    const input=new Float32Array(size*3);
    for(let i=0;i<size;i++)for(let c=0;c<3;c++)input[c*size+i]=rgb[3*i+c]/127.5-1;
    const output=await session.run({pixel_values:new ort.Tensor('float32',input,[1,3,224,224])},['pooler_output']);
    const vector=output.pooler_output.data;
    const norm=Math.hypot(...vector);
    if(!Number.isFinite(norm) || norm<1e-8 || vector.length!==width)throw Error('model-output');
    const scores=labels.map((_,i)=>vector.reduce((sum,v,j)=>sum+v*centers[i*width+j],0)/norm);
    const sorted=scores.slice().sort((a,b)=>b-a);
    const top=scores.indexOf(sorted[0]),pos=Math.max(...scores.slice(0,12)),neg=Math.max(...scores.slice(12));
    results.push({model:version,scene:labels[top],travel:clip(.5+12*(pos-neg)),
      confidence:clip((sorted[0]-(sorted[9]+sorted[10])/2)*10),
      personal:clip(.5+12*(Math.max(scores[12],scores[13])-pos)),
      commercial:clip(.5+12*(scores[16]-Math.max(pos,top===16?pos:neg)))});
  }
  return results;
};
export const cpu={version,encode};
