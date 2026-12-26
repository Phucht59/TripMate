import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
export async function run(env){
 const {p,baseURL,wait}=env;
 assert.equal(baseURL,process.env.TRIPMATE_TM94==='admin'?'https://localhost:4173':'https://127.0.0.1:4173');
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
 const suite=process.env.TRIPMATE_TM94, dir='.local/tm94/'+suite;
 await mkdir(dir,{recursive:true});
 const report={suite,base:process.env.TRIPMATE_TM94_REFERENCE || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),date:new Date().toISOString(),engine:p.context().browser().version(),observations:[]};
 const record=async row=>{
   report.observations.push(row);
   await writeFile(dir+'/results.json',JSON.stringify(report,null,2));
 };
 const shot=async(page,name)=>page.screenshot({path:dir+'/'+name+'.png',animations:'disabled'});
 const ctx={...env,dir,record,shot};
 if(suite!=='baseline')return (await import('./'+suite+'.mjs')).run(ctx);
 const go=async path=>{await p.goto(path);await p.locator('.tm-shell').waitFor();await wait(900)};
 const desk={width:1440,height:900},phone={width:390,height:844};
 await p.setViewportSize(desk);
 await go('/community?feed=following');
 await record({id:'Community-following',text:(await p.locator('main').innerText()).slice(0,120),top:await p.locator('main').evaluate(e=>e.getBoundingClientRect().top)});
 await shot(p,'following-1440');
 await go('/today');
 const count=async()=>p.getByRole('button',{name:/Chuẩn bị · Hành lý và đặt chỗ/}).count();
 const samples=[await count()];
 await shot(p,'today-1440');
 for(let i=0;i<10;i++){
   const refresh=p.getByRole('button',{name:'Tải lại lịch',exact:true});
   if(!await refresh.count())break;
   await refresh.first().click();await wait(320);samples.push(await count());
 }
 await record({id:'TM-076/077',samples,height:await p.locator('.tm-today-rail').first().evaluate(e=>e.offsetHeight).catch(()=>null)});
 await shot(p,'today-refresh');
 await p.setViewportSize(phone);await wait(550);await shot(p,'today-390');
 await p.setViewportSize(desk);
 for(const [route,name] of [['/explore','explore'],['/trips/'+env.f.tripId+'/planner','planner']]){
   await go(route);await shot(p,name+'-1440');
   await p.setViewportSize(phone);await wait(650);await shot(p,name+'-390');
   await p.setViewportSize(desk);
 }
 await go('/settings');
 const notices=p.locator('a[href="/notifications"]:visible').filter({hasText:'Thông báo'}).last();
 if(await notices.count()){
   await notices.click();await wait(500);await p.keyboard.press('Escape');await wait();
   await record({id:'TM-088',returned:new URL(p.url()).pathname});await shot(p,'notification-return');
 }
 await go('/trips/new');
 await shot(p,'new');
 const w=p.getByRole('button',{name:'Cuối tuần tới',exact:true});
 if(await w.count()){
   await w.click();await wait();await shot(p,'weekend');
   await record({id:'TM-048',dates:await p.locator('.tm-date-pair input').evaluateAll(xs=>xs.map(x=>x.value))});
 }
 await p.route('**/v1/account/discovery',r=>r.fulfill({status:503,json:{code:'authority-unavailable',requestId:'qa-preferences'}}));
 await go('/explore');await shot(p,'choices');
 await record({id:'TM-034',alert:await p.locator('[role=alert]').allTextContents(),cards:await p.locator('.tm-moment').count()});
}
