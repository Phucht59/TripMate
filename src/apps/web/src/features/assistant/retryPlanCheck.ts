// Make at most one extra read. Writes, denials and server backpressure
// always keep their existing explicit review path.
export async function retryPlanCheck<T>(read:()=>Promise<T>,signal:AbortSignal,
  transient:(reason:unknown)=>boolean,current:()=>boolean){
  signal.throwIfAborted();
  try{return await read()}catch(error){
    if(signal.aborted || !transient(error) || !current())throw error;
    await new Promise<void>((resolve,reject)=>{
      const cancel=()=>{clearTimeout(timer);reject(signal.reason)};
      const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},400);
      signal.addEventListener('abort',cancel,{once:true});
    });
    signal.throwIfAborted();
    if(!current())throw error;
    return read();
  }
}
