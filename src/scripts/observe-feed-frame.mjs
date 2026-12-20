export function observeFeedFrame(mode){
  if(mode==='signed'&&location.pathname!=='/community')return;
  // Track the actual object URL shown, even when a later album finishes first.
  const blobs=new WeakMap(),urls=new Map();
  const read=Response.prototype.blob,create=URL.createObjectURL;
  Response.prototype.blob=async function(){
    const blob=await read.call(this);
    blobs.set(blob,{source:this.url,small:blob.size<128*1024});
    return blob;
  };
  URL.createObjectURL=function(blob){
    const url=create.call(URL,blob);
    if(blobs.has(blob))urls.set(url,blobs.get(blob));
    return url;
  };
  const metrics=window.feedTiming={};
  // Intercepted requests can have zero Resource Timing duration in Firefox.
  // Time dispatch through response headers on the frame clock in all engines.
  if(mode==='signed'||mode==='session'){
    const dispatch=window.fetch;
    metrics.reads=[];
    window.fetch=async(...args)=>{
      const startTime=performance.now();
      const response=await dispatch(...args);
      const headers=performance.now();
      if(!metrics.photo&&response.url&&/^\/v1\/(account$|community$|posts\/[^/]+\/media\/)/.test(new URL(response.url).pathname))
        metrics.reads.push({name:response.url,startTime,headers});
      return response;
    };
  }
  // Record only threshold categories for the actual visible file, not
  // its dimensions, content, or the sizes of other requests on the page.
  function identify(img){
    const file=urls.get(img.src);
    if(!file)return {};
    const fit=img.naturalWidth<=960&&img.naturalHeight<=1280;
    return {source:file.source,category:file.small?'below-byte-threshold':fit?'fits-dimensions':'large-original'};
  }
  requestAnimationFrame(function measure(){
    const first=document.querySelector('.tm-feed .tm-post');
    const visible=img=>{
      const box=img.getBoundingClientRect();
      return img.naturalWidth&&box.height&&box.top<innerHeight&&box.bottom>0&&box.left<innerWidth&&box.right>0;
    };
    const image=[...document.querySelectorAll('.tm-feed .tm-photo-story img')].find(visible);
    const lead=document.querySelector('.tm-feed .tm-photo-story')?.querySelector('a:first-child img');
    if(first?.getBoundingClientRect().height)metrics.post??=performance.now();
    if(image&&!metrics.photo){
      metrics.photo=performance.now();
      const file=identify(image);
      metrics.source=file.source;
      metrics.firstCategory=file.category;
    }
    if(lead&&visible(lead)){
      metrics.lead=performance.now();
      const file=identify(lead);
      metrics.leadSource=file.source;
      metrics.leadCategory=file.category;
    }
    if(!metrics.lead||!metrics.post)requestAnimationFrame(measure);
  });
}

export function feedVariant(request,compact,category){
  if(!request||!category)return 'unobserved';
  if(compact)return 'compact';
  if(request.headers().accept!=='image/webp;variant=feed')return 'not-requested';
  return category;
}

// Execute inside the observed document. Keep resource URLs, post content and
// account data out of the returned evidence. Local trials start at sign-in,
// staging starts at navigation and includes restoring the session.
export function signedFeedStages({origin,start=0}){
  const metrics=window.feedTiming;
  const resources=metrics.reads.filter(entry=>
    entry.startTime>=start&&entry.name.startsWith(origin+'/v1/'));
  const accounts=resources.filter(entry=>new URL(entry.name).pathname==='/v1/account');
  const feeds=resources.filter(entry=>new URL(entry.name).pathname==='/v1/community');
  const images=resources.filter(entry=>entry.name===metrics.source);
  const ms=time=>Math.round(time-start);
  const span=entry=>entry?[ms(entry.startTime),ms(entry.headers)]:null;
  return {
    combinedRequested:accounts.some(entry=>new URL(entry.name).search==='?feed=for-you'),
    account:span(accounts[0]),feed:span(feeds[0]),media:span(images[0]),
    counts:[accounts.length,feeds.length,images.length],
    post:ms(metrics.post),photo:ms(metrics.photo),
  };
}
