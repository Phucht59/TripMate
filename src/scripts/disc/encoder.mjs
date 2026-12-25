// This module belongs to the local batch runner. No web server imports ORT.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
const version='siglip2-dedd1e3500-int8-single-d9760b114d';
const python=fileURLToPath(new URL('../../.local/disc-env/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'),import.meta.url));
const run=fileURLToPath(new URL('encode.py',import.meta.url));
const score=z.number().min(0).max(1);
const result=z.object({rows:z.array(z.object({model:z.literal(version),scene:z.string().regex(/^[a-z-]{1,30}$/),
  confidence:score,travel:score,personal:score,commercial:score}).strict()).max(6),
  startupMs:z.number(),inferenceMs:z.number(),cpuMs:z.number(),peakBytes:z.number()}).strict();
export function encoder(metrics=[],{idleMs=15000}={}){
  if(!Number.isInteger(idleMs)||idleMs<0||idleMs>60000)throw Error('idle limit');
  let worker,timeout,running=false,closed=false;
  let stopped=Promise.resolve();
  function stop(){
    clearTimeout(timeout);
    const current=worker;
    if(!current)return stopped;
    worker=undefined;
    current.child.stdin.end();
    const kill=setTimeout(()=>current.child.kill(),1500);
    stopped=current.done.finally(()=>clearTimeout(kill));
    return stopped;
  }
  function launch(){
    const child=spawn(python,['-B','-u',run,'--pipe'],{windowsHide:true,stdio:['pipe','pipe','ignore'],
      env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,TEMP:process.env.TEMP,TMP:process.env.TMP,HF_HUB_OFFLINE:'1'}});
    const current={child,done:new Promise(resolve=>child.once('close',resolve))};
    const fail=()=>{
      current.reject?.(Error('encoder unavailable'));
      if(worker===current)stop();
    };
    child.once('close',fail);child.on('error',fail);
    child.stdin.on('error',fail);child.stdout.on('error',fail);
    return current;
  }
  return {version,async close(){closed=true;await stop()},async encode(files){
    if(closed)throw Error('encoder closed');
    if(running || !files.length || files.length>6 || files.some(b=>!Buffer.isBuffer(b)||b.length>1048576))throw Error('batch');
    running=true;
    clearTimeout(timeout);
    try{
      await stopped;
      if(closed)throw Error('encoder closed');
      const warm=!!worker;
      const current=worker??=launch(),{child}=current;
      const output=await new Promise((resolve,reject)=>{
        let buffer='';
        const onData=chunk=>{
          buffer+=chunk.toString('utf8');
          if(buffer.length>32768)finish(Error('encoder output too large'));
          else if(buffer.includes('\n'))finish(null,buffer);
        };
        const timer=setTimeout(()=>finish(Error('encoder timeout')),45000);
        function finish(error,text){
          child.stdout.off('data',onData);
          clearTimeout(timer);current.reject=undefined;
          if(error)reject(error);else resolve(text);
        }
        current.reject=finish;
        child.stdout.on('data',onData);
        child.stdin.write(JSON.stringify(files.map(b=>b.toString('base64')))+'\n');
      });
      const {rows,...cost}=result.parse(JSON.parse(output));
      if(rows.length!==files.length)throw Error('encoder row count');
      metrics.push({...cost,images:rows.length,warm});
      if(idleMs && !closed)timeout=setTimeout(stop,idleMs);
      else await stop();
      return rows;
    }catch(error){
      await stop();throw error;
    }finally{running=false}
  }};
}
