import assert from 'node:assert/strict';
import {drain} from '../../services/api/src/disc/worker.ts';
import {call} from '../m6-pilot.mjs';
export async function matrixTest({db,p,reader,writer,wait,report,shot,load}){
  await wait(600);await drain(db,{batch:12});
  const hero=p.locator('.tm-discovery-main');
  const more=hero.locator('.tm-disc-options');
  const open=async()=>{
    await p.goto('/explore');
    await more.waitFor({timeout:14000});await wait(650);
  };
  await p.setViewportSize({width:390,height:844});
  await open();
  const url=await hero.locator('a').getAttribute('href');
  const id=url.split('/').at(-1);
  await more.focus();
  await p.keyboard.press('Enter');
  const hide=p.getByRole('button',{name:'Ẩn địa điểm này',exact:true});
  await hide.waitFor();await shot('actions');
  await hide.click();
  const undo=p.getByRole('button',{name:'Hoàn tác',exact:true});
  await undo.waitFor();await more.waitFor();await wait(400);
  const contains=page=>page.items.some(x=>x.kind==='place' && x.id===id);
  assert(!contains(await load()));
  assert(contains(await load(writer)));
  const pref=await call(reader,'/v1/account/discovery');
  assert(pref.dismissed.includes('place:'+id));
  assert(!pref.personalized);
  assert.equal(await p.locator('.tm-discovery-content [href="'+url+'"]').count(),0);
  await undo.click();await undo.waitFor({state:'detached'});
  assert(contains(await load()));
  report.hide={undo:true,otherAccount:true,personalizationOff:true};
  for(const [width,height] of [[320,700],[360,800],[390,844],[768,1024],[1280,800],[1440,900],[1528,647]]){
    await p.setViewportSize({width,height});
    await p.emulateMedia({colorScheme:width===360||width===1280?'dark':'light',reducedMotion:'reduce'});
    await open();
    if(width===320||width===768)await p.addStyleTag({content:'html{font-size:125%!important}'});
    await shot('home-'+width);
    await more.focus();
    await p.keyboard.press('Enter');
    await hide.waitFor();await p.keyboard.press('Escape');
    await hide.waitFor({state:'detached'});
    const card=p.locator('.tm-moment[data-kind="post"]').first();
    await card.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await wait(500);await shot('grid-'+width);
  }
  await p.route('**/assets/catalog/**',route=>route.abort());
  await p.setViewportSize({width:390,height:844});
  await open();await shot('missing');
  assert((await hero.innerText()).trim());
  assert(report.screens.every(s=>s.overflow===0),JSON.stringify(report.screens.filter(s=>s.overflow)));
}
