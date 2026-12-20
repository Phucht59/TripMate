import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

// The caller has verified the demo Auth and Firestore emulators. Serve
// history and writes on the real loopback socket, outside Playwright routes.
export function chatTransport(api){
  const committed=Promise.withResolvers(),disconnected=Promise.withResolvers();
  const arrived=Promise.withResolvers(),cancelled=Promise.withResolvers();
  const writes=[];
  let leaving,activePath;
  // WebKit reports cancelled loopback fetches as access-control diagnostics.
  // Count only the exact in-flight message POST or emulator channel on the
  // departing document. All other page errors still fail the test.
  function interrupted(page,error,engine){
    if(page!==leaving||engine!=='webkit'||error.name!=='Fetch API cannot load http')return false;
    const detail=error.message.match(/127[.]0[.]0[.]1:(\d+)(\/[^ ]+) due to access control checks[.]$/);
    if(!detail)return false;
    const [,port,path]=detail;
    const kind=port==='4389'&&path===activePath?'message':
      port==='19830'&&path.startsWith('/google.firestore.v1.Firestore/Listen/channel?')?'signal':undefined;
    if(!kind)return false;
    console.log('TRANSPORT WebKit cancelled during reload',kind);
    return true;
  }
  async function reload(page){
    leaving=page;
    try{await page.reload({waitUntil:'commit'})}finally{leaving=undefined}
    await page.waitForLoadState('domcontentloaded');
  }
  const plugin={name:'hold-chat-response',configurePreviewServer(server){
    server.middlewares.use(async(req,res,next)=>{
      if(!/^\/v1\/inbox\/[^/]+\/messages(?:\?|$)/.test(req.url))return next();
      try{
        const chunks=[];
        for await(const chunk of req)chunks.push(chunk);
        const write=req.method==='POST';
        if(write)writes.push(JSON.parse(Buffer.concat(chunks).toString()));
        if(write&&writes.length===2){
          // This request has reached the server but has not entered Firestore.
          res.on('close',()=>cancelled.resolve(!res.headersSent));
          arrived.resolve();
          return;
        }
        const result=await api.request(req.url,{method:req.method,headers:req.headers,
          body:write?Buffer.concat(chunks):undefined});
        if(write&&writes.length===1){
          assert.equal(result.status,200);
          const {id}=await result.json();
          res.on('close',()=>disconnected.resolve(!res.headersSent));
          committed.resolve(id);
          return;
        }
        res.writeHead(result.status,Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
      }catch(error){committed.reject(error);next(error)}
    });
  }};
  const within=(promise,label)=>Promise.race([promise,delay(9000,null,{ref:false}).then(()=>{throw Error(label)})]);
  async function verify(a,b,room,engine){
    const page=a.page;
    activePath='/v1/'+room+'/messages';
    await page.goto('/'+room);
    const input=page.locator('.tm-chat-composer textarea');
    const checkLive=async text=>{
      await input.waitFor();
      const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
      const start=Date.now();
      const {id}=await b.call(room+'/messages',{messageId:key(),operationId:key(),text,attachment:null});
      await page.locator('[data-message-id="'+id+'"]').waitFor({timeout:4000});
      console.log('PASS incoming message after',Date.now()-start,'ms',engine);
    };
    await checkLive('Đã đến nơi');
    const note='Cổng phía đông, 7 giờ';
    const next='Mình sẽ mang nước';
    await input.fill(note);
    await page.locator('.tm-attachment-trigger').click();
    const id=await within(committed.promise,'write not received');
    await input.fill(next);
    assert.equal(await page.locator('.tm-chat-composer [role=status]').count(),1);
    await reload(page);
    assert.equal(await within(disconnected.promise,'request not disconnected'),true);
    await page.locator('[data-message-id="'+id+'"]').waitFor();
    await page.locator('.tm-send-failure').waitFor({state:'detached'});
    assert.equal(await input.inputValue(),next);
    assert(await page.locator('.tm-attachment-trigger').isEnabled());
    assert.equal(writes.length,1);
    const received=(await b.call(room+'/messages')).items.filter(row=>row.text===note);
    assert.equal(received.length,1);
    assert.equal(received[0].id,id);
    assert.equal(received[0].clientMessageId,undefined);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.tab.chat.v1')?.includes('Cổng phía đông')),false);
    console.log('PASS real socket closed before headers, one committed message, preserved draft',engine);

    await checkLive('Bạn đang ở cổng nào?');
    const send=page.locator('.tm-attachment-trigger');
    await send.click();
    await within(arrived.promise,'second request not received');
    await reload(page);
    assert.equal(await within(cancelled.promise,'second request not disconnected'),true);
    await page.locator('.tm-send-failure').waitFor();
    await page.locator('[data-message-id="'+id+'"]').waitFor();
    assert.equal(await input.inputValue(),next);
    assert.equal(writes.length,2);
    const count=async()=> (await b.call(room+'/messages')).items.filter(row=>row.text===next).length;
    assert.equal(await count(),0);
    await send.click();
    await page.locator('[data-message-id]').getByText(next,{exact:true}).waitFor();
    assert.equal(writes.length,3);
    assert.deepEqual(writes[2],writes[1]);
    assert.equal(await count(),1);
    assert.equal(await input.inputValue(),'');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('tripmate.tab.chat.v1')),null);
    await checkLive('Mình thấy bạn rồi');
    console.log('PASS disconnected before commit, only manual retry, receipt IDs unchanged',engine);
  }
  return {plugin,verify,interrupted};
}
