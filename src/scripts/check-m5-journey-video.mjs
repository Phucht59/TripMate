// Replay the three local QA files in an unauthenticated browser. No Firebase required.
import assert from 'node:assert/strict';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const dir='.local/m1/journey/';
const {checks,errors}=JSON.parse(await readFile(dir+'result.json','utf8'));
assert.deepEqual(errors,[]);
assert.deepEqual(checks.clips.map(c=>c.name),['01-idea','02-schedule','03-today']);
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
  const playback=[];
  for(const {name,width,height} of checks.clips){
    const file=dir+name+'.webm',bytes=(await stat(file)).size;
    const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    await page.route(/^https?:/,route=>route.abort());
    await page.goto(pathToFileURL(file).href);
    const video=page.locator('video');
    await video.waitFor();
    const result=await video.evaluate(async v=>{
      v.controls=false;
      v.muted=true;
      v.currentTime=0;
      v.playbackRate=2;
      const ended=new Promise((resolve,reject)=>{
        v.onended=resolve;
        v.onerror=()=>reject(Error('Playback failed'));
        setTimeout(()=>reject(Error('Playback stalled')),30000);
      });
      await v.play();
      await ended;
      const {totalVideoFrames,droppedVideoFrames}=v.getVideoPlaybackQuality();
      return {width:v.videoWidth,height:v.videoHeight,seconds:v.currentTime,ended:v.ended,
        totalVideoFrames,droppedVideoFrames};
    });
    assert.equal(result.width,width);
    assert.equal(result.height,height);
    assert(result.ended && result.seconds>4 && result.totalVideoFrames-result.droppedVideoFrames>40);
    for(const part of [1,2,3]){
      await video.evaluate((v,t)=>new Promise((resolve,reject)=>{
        v.onseeked=()=>resolve(true);
        setTimeout(()=>reject(Error('Seek stalled')),5000);
        v.currentTime=t;
      }),result.seconds*part/4);
      await page.screenshot({path:dir+name+'-sample-'+part+'.png'});
    }
    console.log(name,result);
    playback.push({name,bytes,...result});
    await page.close();
  }
  await writeFile(dir+'playback.json',JSON.stringify({browser:browser.version(),speed:2,playback},null,2)+'\n');
}finally{await browser.close();}
