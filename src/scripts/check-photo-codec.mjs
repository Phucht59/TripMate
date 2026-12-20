import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { cleanWebp } from '../services/api/src/media.ts';
import { createServer } from 'vite';

const vite = await createServer({root:'apps/web',envDir:false,server:{host:'127.0.0.1',port:4219,strictPort:true}});
await vite.listen();
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium ? {channel:'msedge'} : {});
    try {
      const page = await browser.newPage({baseURL:'http://127.0.0.1:4219'});
      await page.goto('/');
      for (const fallback of [false,true]) {
      const result = await page.evaluate(async fallback => {
        const {webp} = await import('/src/lib/media.ts');
        const image = new Image();
        image.src = '/assets/catalog/hoi-an-evening.webp';
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 3600;
        canvas.height = 2700;
        canvas.getContext('2d').drawImage(image,0,0,3600,2700);
        const source = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        canvas.width = 0;
        // Exercise Safari's PNG fallback deterministically on both engines.
        const native = HTMLCanvasElement.prototype.toBlob;
        if (fallback) HTMLCanvasElement.prototype.toBlob = function(cb){ native.call(this, cb, 'image/png'); };
        const output = await webp(new File([source], 'large.png',{type:'image/png'}));
        const decoded = await createImageBitmap(output);
        const binary = await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(output)});
        return [source.size,output.type,output.size,decoded.width,decoded.height,binary];
      },fallback);
      assert(await cleanWebp(Buffer.from(result.pop().split(',')[1],'base64')));
      assert(result[0] > 1048576);
      assert.equal(result[1],'image/webp');
      assert(result[2] > 0 && result[2] <= 1048576);
      assert.deepEqual(result.slice(3),[1600,1200]);
      console.log(engine.name(),fallback?'fallback':'native',result);
      }
    } finally { await browser.close(); }
  }
} finally {await vite.close();}
