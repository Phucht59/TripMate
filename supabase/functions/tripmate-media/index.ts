// Only public verification keys. Separate projects on Vercel hold the two signing keys.
// There are no routes for listing objects, choosing other buckets or overwriting a file.
const verifiers: Record<string,string> = {
  'tripmate-staging': '5caLRBCl7-6zw5sVMk3lJXfPw3tLUFmBlifa5WuiRFk',
  'tripmate-private': 'xTRWA0wVf7stDAqoxqv53-jMFEIYGqlzseZpAYHkRZk',
};
const decode = (s:string) => Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0));
const fail = (status:number) => new Response(null,{status, headers:{'cache-control':'no-store'}});
Deno.serve(async (req:Request) => {
  const bucket=req.headers.get('x-tm-bucket')??'';
  const issued=req.headers.get('x-tm-issued')??'';
  const id=req.headers.get('x-tm-id')??'';
  const signature=req.headers.get('x-tm-proof')??'';
  if(!Object.hasOwn(verifiers,bucket) || !/^[0-9a-f]{32}$/.test(id) || !/^\d{13}$/.test(issued) ||
     Math.abs(Date.now()-Number(issued))>30000 || !/^[A-Za-z0-9_-]{86}$/.test(signature) ||
     !['GET','POST','DELETE'].includes(req.method)) return fail(401);
  try {
    const pub=await crypto.subtle.importKey('raw',decode(verifiers[bucket]),'Ed25519',false,['verify']);
    const payload=new TextEncoder().encode(['tm-media-v1',bucket,req.method,id,issued].join('\n'));
    if(!await crypto.subtle.verify('Ed25519',pub,decode(signature),payload))return fail(401);
    const origin=Deno.env.get('SUPABASE_URL');
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!key||!origin)return fail(503);
    const headers={apikey:key,authorization:'Bearer '+key,'content-type':'application/json'};
    const path=req.method==='GET'?'authenticated/':req.method==='POST'?'upload/sign/':'';
    const file=id+'.webp';
    const url=origin+'/storage/v1/object/'+path+bucket+(req.method==='DELETE'?'':'/'+file);
    const upstream=await fetch(url,{method:req.method,headers,redirect:'error',signal:AbortSignal.timeout(7000),
      body:req.method==='GET'?undefined:req.method==='POST'?'{}':JSON.stringify({prefixes:[file]})});
    if(!upstream.ok){
      console.warn('Storage response',req.method,upstream.status);
      return fail([400,404].includes(upstream.status)&&req.method==='GET'?404:503);
    }
    if(req.method==='DELETE')return fail(204);
    if(req.method==='POST'){
      const {url}=await upstream.json();
      return Response.json({url},{headers:{'cache-control':'no-store'}});
    }
    if(!upstream.headers.get('content-type')?.startsWith('image/webp'))return fail(422);
    return new Response(upstream.body,{headers:{'cache-control':'private, no-store','content-type':'image/webp'}});
  } catch { return fail(503); }
});
