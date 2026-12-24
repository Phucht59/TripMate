import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

export async function run(context) {
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const mode=process.env.TRIPMATE_NEXT,stage=process.env.TRIPMATE_STAGE??'after';
  assert(/^[a-z0-9-]+$/.test(stage));
  const test={disc:()=>import('./disc/check.mjs'),chapters:()=>import('./m12-chapters.mjs'),solo:()=>import('./m12-solo.mjs'),journey:()=>import('./m12-journey.mjs'),album:()=>import('./m12-album.mjs'),suggest:()=>import('./m12-suggest.mjs'),tasks:()=>import('./m10-tasks.mjs'),audit:()=>import('./m10-audit.mjs'),overnight:()=>import('./m9-overnight.mjs'),alternative:()=>import('./m8-alternative.mjs'),booking:()=>import('./m8-booking.mjs'),delay:()=>import('./m8-delay.mjs'),day:()=>import('./m8-day.mjs'),outage:()=>import('./m7-choice-outage.mjs'),sequence:()=>import('./m7-sequence.mjs'),advice:()=>import('./m7-advice.mjs'),topics:()=>import('./m7-topics.mjs'),watch:()=>import('./m7-watch.mjs'),costs:()=>import('./m7-costs.mjs'),reading:()=>import('./m7-reading.mjs'),choices:()=>import('./m7-choices.mjs'),area:()=>import('./m7-area.mjs'),decisions:()=>import('./m62-decisions.mjs'),visits:()=>import('./m62-visits.mjs'),intent:()=>import('./m62-intent.mjs'),gestures:()=>import('./m61-gestures.mjs'),reader:()=>import('./m61-reader.mjs')}[mode];
  assert(test);
  const dir='.local/next/'+mode+'/'+stage+'/';
  await mkdir(dir,{recursive:true});
  const {p,wait}=context;
  const report={stage,browser:p.context().browser().version(),screens:[],errors:[]};
  p.setDefaultTimeout(7000);
  p.on('pageerror',e=>report.errors.push(e.name));
  const shot=async(name,tab=p)=>{
    await tab.evaluate(()=>document.fonts.ready.then(()=>true));await wait(180);
    report.screens.push({name,...await tab.evaluate(()=>{
      const rect=sel=>{
        const r=document.querySelector(sel)?.getBoundingClientRect();
        return r&&[r.x,r.y,r.width,r.height].map(Math.round);
      };
      return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
        lead:rect('.tm-discovery-main'),grid:rect('.tm-moments'),hero:rect('.tm-place-hero img'),bar:rect('.tm-place-index')};
    })});
    await tab.screenshot({path:dir+name+'.png'});
  };
  try{
    await (await test()).check({...context,report,shot,dir,stage});
    assert.deepEqual(report.errors,[]);
  }catch(error){console.error(error.stack?.slice(0,900));await shot('failure');throw error}
  finally{await writeFile(dir+'report.json',JSON.stringify(report,null,2)+'\n')}
}
