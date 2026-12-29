import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {firstAlbumAccept,leadFeedRepresentation,feedPhotoRepresentation} from '@tripmate/api-contract/social';

// Exercise the real login, reader, card and image decoder. Only the opening
// post, media and shelf entries are synthetic. Times include two paint frames
// and do not represent production storage latency.
export async function run({p,browser,baseURL,record,shot}){
  const image=await readFile(new URL('../../apps/web/public/assets/catalog/bai-sao.webp',import.meta.url));
  const size=await sharp(image).metadata();
  const post={id:'cover-post-001',kind:'photo',visibility:'public',body:'Bãi Sao buổi sáng',
    author:{displayName:'Minh Anh',handle:'minh_anh'},createdAt:Date.now(),canDelete:false,
    mediaIds:['cover-photo-001'],placeIds:[],heartCount:0,hearted:false,trip:null,feedHint:'recent'};
  const feed={items:[post],nextCursor:null};
  const catalog='/assets/catalog/';
  const places=['bai-sao','da-lat','dai-noi','ha-long'].map(id=>({
    id,name:id,destination:id,category:'Thiên nhiên',photo:catalog+id+'.webp',
  }));
  const guides=['hoi-an','dinh-doc-lap'].map(id=>({
    id,title:id,handle:'minh_anh',days:2,cover:catalog+id+'.webp',
  }));
  const text={...post,id:'cover-text-001',kind:'status',mediaIds:[],body:'Chào cả nhà!',purpose:'question'};
  const afterText={...feed,items:[text,post]};
  const photoPath='/v1/posts/'+post.id+'/media/'+post.mediaIds[0];
  const guest=await browser.newContext({baseURL,locale:'vi-VN',ignoreHTTPSErrors:true});
  const errors=[];
  try{
    for(const [tab,member] of [[p,true],[await guest.newPage(),false]]){
      await tab.bringToFront();
      tab.setDefaultTimeout(13000);
      tab.on('pageerror',err=>errors.push(err.message));
      let mode,requests,media,hold;
      const headers={'access-control-allow-origin':baseURL,'cache-control':'no-store'};
      await tab.route('**/v1/**',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(req.method()!=='GET')return route.fallback();
        if(url.pathname==='/v1/places')return route.fulfill({headers,json:{items:places,nextCursor:null}});
        if(url.pathname==='/v1/guides')return route.fulfill({headers,json:{items:guides}});
        if(url.pathname===photoPath){
          media++;
          if(hold)await hold.promise;
          return route.fulfill({headers,contentType:feedPhotoRepresentation,body:image});
        }
        const account=url.pathname==='/v1/account' && url.searchParams.get('feed')==='for-you';
        const community=url.pathname==='/v1/community' && url.searchParams.get('mode')==='for-you';
        if(!account && !community)return route.fallback();
        requests.push({account,accept:req.headers().accept});
        const openingFeed=mode==='after-text'?afterText:feed;
        let body=openingFeed;
        if(account){
          const raw=await route.fetch({headers:{...req.headers(),accept:'application/json'}});
          const data=await raw.json();
          body={...data,openingFeed,openingFeedBusy:undefined};
        }
        if(mode==='json')return route.fulfill({headers,json:body});
        const frame=mode==='after-text'?'feed@1':'feed';
        const prefix=Buffer.from(JSON.stringify(body)+'\n'+frame+' '+image.length+'\n');
        return route.fulfill({headers,contentType:leadFeedRepresentation,
          body:Buffer.concat([prefix,mode==='truncated'?image.subarray(0,-8):image])});
      });
      for(const width of [390,1440]){
        await tab.setViewportSize({width,height:width===390?844:900});
        for(mode of ['attached','after-text','json','truncated']){
          requests=[];media=0;
          const start=performance.now();
          // Keep a real image pending until the accessible status can be inspected.
          // The deferred JSON case includes this wait, so don't time it as delivery.
          hold=mode==='json'?Promise.withResolvers():undefined;
          try{
            await tab.goto('/community',{waitUntil:'domcontentloaded'});
            if(hold){
              const pending=tab.locator('.tm-feed [data-slide-id="cover-photo-001"] .tm-photo-status[role=status]');
              await pending.waitFor({state:'visible'});
              assert.match(await pending.innerText(),/Đang tải ảnh/);
              assert.equal(await pending.evaluate(el=>getComputedStyle(el,'::before').content),'none');
            }
          }finally{hold?.resolve()}
          const cover=tab.locator('.tm-feed .tm-post [data-slide-id="cover-photo-001"] img');
          await cover.waitFor({state:'visible'});
          if(mode==='after-text')assert.equal(await tab.locator('.tm-feed .tm-post').first().getAttribute('data-kind'),'status');
          const dimensions=await cover.evaluate(async img=>{
            await img.decode();
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const style=getComputedStyle(img);
            if(img.parentElement.querySelector('.tm-photo-tone') || style.filter!=='none')
              throw new Error('First photo should paint once, without a blurred duplicate');
            if(img.getAttribute('fetchpriority')!=='high' || img.loading!=='eager' ||
               style.animationName.includes('tm-photo-arrive') || Number(style.opacity)<.99)
              throw new Error('Lead photo was deferred or faded');
            const rect=img.getBoundingClientRect();
            return {width:img.naturalWidth,height:img.naturalHeight,inView:rect.top<innerHeight && rect.bottom>0};
          });
          const ms=Math.round(performance.now()-start);
          await tab.waitForTimeout(300);
          if(mode==='attached' && width===1440){
            const covers=tab.locator('.tm-community-rail :is(.tm-rail-thumb,.tm-guide-teaser img)');
            // A signed-in reader can get matching people in place of the directory.
            await covers.nth(member?1:5).waitFor();
            const urls=await covers.evaluateAll(async list=>{
              await Promise.all(list.map(img=>img.decode()));
              return list.map(img=>[new URL(img.currentSrc).pathname,img.naturalWidth>=img.clientWidth &&
                img.naturalHeight>=img.clientHeight,img.fetchPriority]);
            });
            const expected=['hoi-an','cards/dinh-doc-lap'];
            if(!member || urls.length>2)expected.push('cards/bai-sao','cards/da-lat','cards/dai-noi','ha-long-thumb');
            assert.deepEqual(urls.map(row=>row[0]),expected.map(name=>catalog+name+'.webp'));
            assert(urls.every(([,fits,priority])=>fits && priority==='low'));
            const fonts=await tab.locator('.tm-community-rail section h2').first().evaluate(async title=>{
              await document.fonts.ready;
              const family=getComputedStyle(title).fontFamily;
              const loaded=[...document.fonts].some(face=>face.family==='Newsreader' && face.status==='loaded');
              const files=performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname)
                .filter(path=>path.startsWith('/assets/fonts/Newsreader'));
              return {family,loaded,files};
            });
            assert.match(fonts.family,/Newsreader/);
            assert(fonts.loaded);
            assert.deepEqual(fonts.files,['/assets/fonts/Newsreader-400-800.woff2']);
          }
          const result={member,width,mode,ms,requests,media,dimensions,pendingChecked:!!hold};
          await record(result);
          if(mode==='attached')await shot(tab,(member?'member-':'guest-')+width);
          assert.deepEqual(dimensions,{width:size.width,height:size.height,inView:true});
          assert.deepEqual(requests,[{account:member,accept:firstAlbumAccept}]);
          assert.equal(media,mode==='attached'||mode==='after-text'?0:1,JSON.stringify(result));
          assert.deepEqual(errors,[]);
        }
      }
    }
  }finally{await guest.close();}
}
