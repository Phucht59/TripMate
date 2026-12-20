import assert from 'node:assert/strict';

export async function exercise({page:p,api,call,track,uid}) {
  assert.equal(api,'https://tripmate-stg-api-518b6.vercel.app');
  const byIndex=[];
  const assets = new Set(), photos = [];
  const button = name => p.getByRole('button',{name,exact:true});
  const shot = async name => {
    await p.waitForLoadState('networkidle');
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({animations:'disabled',path:'.local/launch/timed-'+name+'.png'});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
  };
  p.setDefaultTimeout(150000);
  p.on('console',m=>{if(/content security policy|Refused to compile/i.test(m.text()))console.log('CSP',m.text().split(' ').slice(0,5).join(' '))});
  p.on('response',async r=>{
    if(r.url()===api+'/v1/media/upload-intent' && r.request().method()==='POST' && r.ok()){
      const id=(await r.json()).id;
      byIndex[r.request().postDataJSON().index]=id;
      if(!assets.has(id))assets.add(track('beta2Media',id,uid,'uid'));
    }
    if(r.status()>=400) console.log('HTTP',r.status(),new URL(r.url()).pathname.split('/').slice(0,3).join('/'));
  });
  async function created(path,click,collection,field='ownerUid'){
    const [r]=await Promise.all([p.waitForResponse(r=>r.url()===api+path&&r.request().method()==='POST'), click()]);
    const data=await r.json();
    if(!r.ok())throw Error(path+' '+r.status()+' '+data.code);
    return track(collection,data.id,uid,field);
  }

  try {
    const bytes=[];
    p.on('request',r=>{if(r.method()==='POST'&&r.url()===api+'/v1/media/upload-intent')bytes[r.postDataJSON().index]=r.postDataJSON().bytes});
    await button('Chia sẻ ảnh').click();
    await p.locator('.tm-composer-author summary').click();
    await button('Chỉ mình tôi').click();
    const sizes=await selectLargePhotos(p);
    console.log('JPEG inputs',sizes.join(','));
    assert(sizes.length===5 && sizes.every(n=>n>1048576));
    await p.locator('.tm-roll img').nth(4).waitFor();
    if (!process.argv.includes('--immediate')) await shot('five');
    await p.evaluate(()=>{
      document.addEventListener('submit',()=>{
        const time=performance.now();
        function painted() {
          if (document.querySelector('dialog[open]')) return requestAnimationFrame(painted);
          requestAnimationFrame(()=>{ window.returnToFeed=Math.round(performance.now()-time); });
        }
        requestAnimationFrame(painted);
      },{once:true,capture:true});
    });
    const started=Date.now();
    const reqs=new Map();
    p.on('request',r=>{
      const path=new URL(r.url()).pathname;
      const name=r.method()==='PUT' ? 'upload' : path.endsWith('upload-intent') ? 'intent '+r.postDataJSON().index :
        path==='/v1/community' && r.method()==='POST' ? 'publish' : path.includes('/media/') ? 'image' :
        path.startsWith('/v1/posts/') && path.split('/').length===4 ? 'read' : '';
      if(name)reqs.set(r,[name,Date.now()]);
    });
    p.on('requestfinished',r=>{const q=reqs.get(r);if(q)console.log('step',q[0],q[1]-started,Date.now()-q[1])});

    assert.equal(bytes.length,0);
    const post=await created('/v1/community',async()=>{
      await button('Đăng bài').click();
      await p.locator('dialog').waitFor({state:'hidden',timeout:2000});
      await p.waitForFunction(()=>window.returnToFeed!==undefined, null,{timeout:3000});
      console.log('step interactive',Date.now()-started,'submit to paint',await p.evaluate(()=>window.returnToFeed));
      await p.evaluate(()=>scrollTo({top:170,behavior:'instant'}));
      console.log('step scroll',await p.evaluate(()=>[scrollY,document.documentElement.scrollHeight,innerHeight]));
      await p.locator('.tm-mobile-bottom a[href="/explore"]').click();
      await p.getByRole('searchbox').waitFor();
      console.log('step explore',Date.now()-started);
      assert(await p.locator('.tm-outbox').isVisible());
      await p.screenshot({path:'.local/launch/timed-uploading.png',animations:'disabled'});
    },'beta2Posts','uid');
    console.log('step confirmed',Date.now()-started);
    photos.push(post);
    assert.equal(new URL(p.url()).pathname,'/explore');
    await p.locator('.tm-outbox a[href="/posts/'+post+'"]').click();
    await p.waitForURL('**/posts/'+post);
    await p.locator('.tm-detail-photo img').first().waitFor();
    console.log('WebP output',bytes.join(','),'ms to first published photo',Date.now()-started);
    const detail=await call('/v1/posts/'+post);
    assert.equal(detail.mediaIds.length,5);
    assert.deepEqual(detail.mediaIds,byIndex);
    console.log('PASS original order preserved');
    assert.equal(detail.visibility,'private');
    assert(bytes.length===5&&bytes.every(n=>n<1048576));
    assert(![...reqs.values()].some(([name])=>name==='image'),'already uploaded photo downloaded again');
    // Read all images from the actual backend in a fresh document, bypassing local preview.
    const first=p.waitForResponse(r=>r.url()===api+'/v1/posts/'+post+'/media/'+detail.mediaIds[0]);
    await p.reload();
    const firstPhoto=await first;
    assert(firstPhoto.ok() && !(await firstPhoto.body()).includes(Buffer.from('GPS-TEST-SENTINEL')));
    await p.locator('.tm-detail-photo img').first().waitFor();
    for(let i=1;i<5;i++){
      const resp=p.waitForResponse(r=>r.url()===api+'/v1/posts/'+post+'/media/'+detail.mediaIds[i]);
      await button('Ảnh tiếp theo').click();
      const r=await resp;
      assert(r.ok());
      const img=await r.body();
      assert(!img.includes(Buffer.from('GPS-TEST-SENTINEL')));
      await p.locator('.tm-detail-photo img').waitFor();
    }
    await shot('published');
    console.log('PASS five large photos published privately with metadata stripped');
  } catch(e) {
    await p.screenshot({path:'.local/launch/large-error.png'}).catch(()=>{});
    console.error('Journey failure',e.name,e.stack?.split('\n').find(l=>l.includes('check-upload-ui.mjs:'))?.split('mjs:').pop());
    throw e;
  } finally {
    for(const id of photos) await call('/v1/posts/'+id,undefined,200,'DELETE');
    for(const id of assets) await call('/v1/media/'+id,undefined,200,'DELETE');
  }
}

export function selectLargePhotos(p){
  return p.locator('.tm-roll input').evaluate(async input=>{
     const dt=new DataTransfer();
     for(const [idx,asset] of ['hoi-an-evening','da-lat','ha-long','hoi-an-evening','da-lat'].entries()){
    const canvas=document.createElement('canvas');
    canvas.width=4000;canvas.height=3000;
    const ctx=canvas.getContext('2d');
    const photo=new Image();photo.src='/assets/catalog/'+asset+'.webp';
    await photo.decode();ctx.drawImage(photo,0,0,4000,3000);
    const data=ctx.getImageData(0,0,4000,3000);
    let state=42+idx;
    for(let i=0;i<data.data.length;i+=4){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const noise= (state>>>27)-16;
      for(let c=i;c<i+3;c++)data.data[c]+=noise;
    }
    ctx.putImageData(data,0,0);
    const jpg=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.96));
    canvas.width=canvas.height=0;
    const metadata=new TextEncoder().encode('Exif\0\0GPS-TEST-SENTINEL');
    const file=new File([jpg.slice(0,2),new Uint8Array([255,225,0,metadata.length+2]),metadata,jpg.slice(2)],'photo'+idx+'.jpg',{type:'image/jpeg'});

       dt.items.add(file);
     }
     const sizes=Array.from(dt.files).map(f=>f.size);
     input.files=dt.files;
     input.dispatchEvent(new Event('change',{bubbles:true}));
     return sizes;
    });
}
