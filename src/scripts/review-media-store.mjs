// Loopback-only storage for the full journey. Real HTTPS PUTs and disk reads,
// with a fresh namespace for each emulator run. No production credentials.
import {createServer} from 'node:https';
import {setDefaultCACertificates,getCACertificates} from 'node:tls';
import {mkdir,mkdtemp,readFile,writeFile,unlink} from 'node:fs/promises';
import {lstatSync,realpathSync,rmdirSync,unlinkSync} from 'node:fs';
import {createHash,generateKeyPairSync,randomUUID,verify} from 'node:crypto';
import assert from 'node:assert/strict';
import {usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

export async function startMediaStore(pfx,web,signed=false){
  assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
  assert.equal(web,process.env.TRIPMATE_TM94==='admin'?'https://localhost:4173':'https://127.0.0.1:4173');
  await mkdir('.local/t25',{recursive:true});
  const root=await mkdtemp('.local/t25/objects-');
  // check-m1 deliberately calls process.exit, so cleanup must be synchronous.
  // Remove only files this invocation created. Never sweep sibling stores.
  const directory=realpathSync(root),created=new Set();
  process.once('exit',()=>{
    try{
      if(lstatSync(root).isSymbolicLink() || realpathSync(root)!==directory)return;
      for(const file of created){
        try{unlinkSync(file);}catch(error){if(error.code!=='ENOENT')throw error;}
      }
      rmdirSync(root);
    }catch(error){console.warn('Temporary media left in',root,error.code);}
  });
  if(signed && process.env.TRIPMATE_NEXT==='disc'){
    const id=createHash('sha256').update('demo-hoi-an-photo').digest('hex').slice(0,32);
    const photo=await readFile(new URL('../apps/web/public/assets/catalog/hoi-an-evening.webp',import.meta.url));
    await writeFile(root+'/'+id+'.webp',photo,{flag:'wx'});
    created.add(root+'/'+id+'.webp');
  }
  const secret=randomUUID(),tickets=new Map();
  const bucket='tripmate-private';
  const pair=signed?generateKeyPairSync('ed25519'):null;
  const server=createServer({pfx,passphrase:''},async(req,res)=>{
    const url=new URL(req.url,'https://127.0.0.1');
    const done=(status,body)=>{res.statusCode=status;res.end(body)};
    if(req.headers.origin===web){
      res.setHeader('access-control-allow-origin',web);
      res.setHeader('access-control-allow-methods','PUT');
      res.setHeader('access-control-allow-headers','Content-Type');
    }
    if(pair && url.pathname==='/functions/v1/tripmate-media'){
      const id=req.headers['x-tm-id'],issued=req.headers['x-tm-issued'];
      const proof=Buffer.from(req.headers['x-tm-proof']??'','base64url');
      if(req.headers['x-tm-bucket']!==bucket || !/^[a-f0-9]{32}$/.test(id) ||
        !/^\d+$/.test(issued) || Math.abs(Number(issued)-Date.now())>60000 ||
        !verify(null,Buffer.from(['tm-media-v1',bucket,req.method,id,issued].join('\n')),pair.publicKey,proof))return done(403);
      if(req.method==='DELETE'){
        try{await unlink(root+'/'+id+'.webp');}catch(e){if(e.code!=='ENOENT')return done(500);}
        return done(200);
      }
      req.headers.apikey=secret;
      url.pathname='/storage/v1/object/'+(req.method==='GET'?'authenticated':'upload/sign')+'/'+bucket+'/'+id+'.webp';
    }
    if(req.method==='GET' && url.pathname==='/storage/v1/object/authenticated/tripmate-private/demo-hoi-an-photo.webp' &&
       req.headers.apikey===secret){
      const bytes=await readFile(new URL('../apps/web/public/assets/catalog/hoi-an-evening.webp',import.meta.url));
      res.setHeader('content-length',String(bytes.length));res.setHeader('content-type','image/webp');
      return done(200,bytes);
    }
    const match=/^\/storage\/v1\/object\/(authenticated|upload\/sign)\/tripmate-private\/([a-f0-9]{32})\.webp$/.exec(url.pathname);
    if(!match)return done(404);
    const [,kind,id]=match;
    const path=root+'/'+id+'.webp';
    try{
      if(kind==='upload/sign' && req.headers.origin===web){
        if(req.method==='OPTIONS')return done(204);
        const token=url.searchParams.get('token'),grant=tickets.get(token);
        if(req.method!=='PUT'|| !grant || grant.id!==id || grant.until<Date.now())return done(403);
        if(req.headers['content-type']!=='image/webp')return done(415);
        tickets.delete(token);
        const chunks=[];let size=0;
        for await(const chunk of req){
          size+=chunk.length;if(size>12*1024*1024)return done(413);
          chunks.push(chunk);
        }
        await writeFile(path,Buffer.concat(chunks),{flag:'wx'});
        created.add(path);
        return done(201);
      }
      if(req.headers.apikey!==secret)return done(403);
      if(req.method==='POST' && kind==='upload/sign'){
        const token=randomUUID();
        tickets.set(token,{id,until:Date.now()+120000});
        return done(200,JSON.stringify({url:url.pathname+'?token='+token}));
      }
      if(req.method==='GET' && kind==='authenticated'){
        const bytes=await readFile(path);
        res.setHeader('content-length',String(bytes.length));
        res.setHeader('content-type','image/webp');
        return done(200,bytes);
      }
      done(405);
    }catch(error){done(error.code==='ENOENT'?404:error.code==='EEXIST'?409:500)}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const cert=process.env.TRIPMATE_REVIEW_CERT;
  const pem='-----BEGIN CERTIFICATE-----\n'+cert.match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----';
  setDefaultCACertificates([...getCACertificates(),pem]);
  if(pair)process.env.TRIPMATE_MEDIA_SIGNING_KEY=pair.privateKey.export({type:'pkcs8',format:'der'}).toString('base64');
  else delete process.env.TRIPMATE_MEDIA_SIGNING_KEY;
  Object.assign(process.env,{TRIPMATE_MEDIA_SUPABASE_URL:'https://127.0.0.1:'+server.address().port,
    TRIPMATE_MEDIA_SUPABASE_KEY:secret,TRIPMATE_MEDIA_BUCKET:bucket});
}
