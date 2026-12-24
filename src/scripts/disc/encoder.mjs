// This module belongs to the local batch runner. No web server imports ORT.
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
const version='siglip2-dedd1e3500-int8-single-d9760b114d';
const python=fileURLToPath(new URL('../../.local/disc-env/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'),import.meta.url));
const run=fileURLToPath(new URL('encode.py',import.meta.url));
const score=z.number().min(0).max(1);
const result=z.object({rows:z.array(z.object({model:z.literal(version),scene:z.string().regex(/^[a-z-]{1,30}$/),
  confidence:score,travel:score,personal:score,commercial:score}).strict()).max(6),
  startupMs:z.number(),inferenceMs:z.number(),cpuMs:z.number(),peakBytes:z.number()}).strict();
export function encoder(metrics=[]){
  let running=false;
  return {version,async encode(files){
    if(running || !files.length || files.length>6 || files.some(b=>!Buffer.isBuffer(b)||b.length>1048576))throw Error('batch');
    running=true;
    try{
      const output=await new Promise((resolve,reject)=>{
        const child=execFile(python,['-B',run],{timeout:45000,maxBuffer:32768,windowsHide:true,
          env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,TEMP:process.env.TEMP,TMP:process.env.TMP,HF_HUB_OFFLINE:'1'}},
          (error,stdout)=>error?reject(Error('encoder unavailable')):resolve(stdout));
        child.stdin.on('error',reject);
        child.stdin.end(JSON.stringify(files.map(b=>b.toString('base64')))+'\n');
      });
      const {rows,...cost}=result.parse(JSON.parse(output));
      metrics.push({...cost,images:rows.length});
      return rows;
    }finally{running=false}
  }};
}
