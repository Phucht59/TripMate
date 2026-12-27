import assert from 'node:assert/strict';
import {firefox,webkit} from 'playwright-core';
const sizes=[[320,700],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1280,720],[1440,900],[1528,643],[1920,1080]];
export async function run({browser,baseURL,f,record,shot,wait}){
 const failures=[];
 for(const engine of ['edge','webkit','firefox']){
  const host=engine==='edge'?browser:await (engine==='webkit'?webkit:firefox).launch({headless:true});
  const ctx=await host.newContext({baseURL,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',ignoreHTTPSErrors:true,serviceWorkers:'block',viewport:{width:390,height:844}});
  await ctx.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  const tab=await ctx.newPage();tab.setDefaultTimeout(12500);
  const errors=[];tab.on('pageerror',e=>errors.push({name:e.name,message:e.message.replace(/https?:\/\/\S+/g,'[local]').slice(0,130),route}));
  let route='login';
  try{
   await tab.goto('/trips');await tab.locator('[name=email]').fill(f.accounts[0]);await tab.locator('[name=password]').fill(f.password);
   await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();await tab.waitForURL('**/trips');await tab.locator('.tm-trip-hub-card').first().waitFor();
   for(const [name,path,ready] of [['explore','/explore','.tm-moment'],['planner','/trips/'+f.tripId+'/planner','.tm-plan-line .tm-plan-row'],['today','/today','.tm-today-rail'],['following','/community?feed=following','.tm-discover-authors']]){
    route=name;await tab.goto(path);await tab.locator(ready+':visible').first().waitFor();await wait(560);
    if(name==='following')await tab.locator('.tm-discover-authors article a[href^="/u/"]').first().waitFor();
    const readings=[];
    for(const [width,height] of sizes){
     await tab.setViewportSize({width,height});await wait(320);
     // In the planner, the primary action creates an activity for this day.
     const onPlan=name==='planner' && width<1024;
     const trigger=tab.locator(onPlan?'.tm-add-day-stop:visible':'[data-create-trigger]:visible');
     const box=await trigger.boundingBox();
     if(onPlan) {
      assert.equal(await tab.locator('[data-create-trigger]:visible').count(),0);
      await tab.getByRole('button',{name:'Xem bản đồ',exact:true}).click();
      await wait(280);
      const visible=await trigger.evaluate(button=>{
       const b=button.getBoundingClientRect(), nav=document.querySelector('.tm-mobile-bottom nav').getBoundingClientRect();
       return b.left>=nav.right && b.right<=innerWidth && b.bottom<=innerHeight &&
        [[.1,.5],[.5,.5],[.9,.5]].every(([x,y])=>button.contains(document.elementFromPoint(b.x+b.width*x,b.y+b.height*y))) &&
        [...document.querySelectorAll('.tm-mobile-bottom nav a')].every(a=>a.offsetWidth>=44 && a.offsetHeight>=44);
      });
      if(!visible)failures.push(engine+'-map-controls-'+width);
      await shot(tab,engine+'-map-'+width);
      if(width===390){
       await trigger.click();await tab.locator('.tm-activity-note').waitFor();
       await tab.keyboard.press('Escape');await tab.locator('.tm-activity-note').waitFor({state:'hidden'});
      }
      await tab.getByRole('button',{name:'Ẩn bản đồ',exact:true}).click();
      await wait(180);
     }
     const showMenu=name==='following';
     const following=showMenu ? await tab.locator('.tm-discover-authors').evaluate(node=>{
       const top=node.getBoundingClientRect().top;
       const firstAuthor=node.querySelector('article a[href^="/u/"]')?.getBoundingClientRect();
       return {top,authorTop:firstAuthor?.top??null,visible:top>=0 && top<innerHeight-64 && !!firstAuthor && firstAuthor.top<innerHeight-48};
     }):undefined;
     if(showMenu){await trigger.click();await tab.locator('#tm-create-actions:not([inert])').waitFor();await wait(270)}
     const measure=await tab.evaluate(()=>{
      const tiles=Array.from(document.querySelectorAll('.tm-moments > .tm-moment > div'),node=>node.getBoundingClientRect());
      const overlaps=tiles.filter((box,i)=>tiles.slice(0,i).some(prev=>Math.min(prev.right,box.right)-Math.max(prev.left,box.left)>1 && Math.min(prev.bottom,box.bottom)-Math.max(prev.top,box.top)>1)).length;
      const menu=document.querySelector('#tm-create-actions:not([inert])')?.getBoundingClientRect();
      return {overlaps,tiles:tiles.length,width:innerWidth,overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),outside:menu?Math.max(0,-menu.x,menu.right-document.documentElement.clientWidth,-menu.y,menu.bottom-innerHeight):0,
       preparation:Array.from(document.querySelectorAll('.tm-prep-open')).filter(e=>e.getClientRects().length).length};
     });
     const stamp=engine+'-'+name+'-'+width;
     const failed=following?.visible===false||measure.overlaps>0||(name==='explore'&&measure.tiles!==20)||measure.overflow>1||measure.outside>1||!box||box.width<43.9||box.height<43.9||(name==='today'&&measure.preparation!==1);
     if(failed)failures.push(stamp);
     readings.push({...measure,following,height,trigger:[box?.width,box?.height]});
     if(failed||[390,1440].includes(width)||(engine==='edge'&&[320,768,1528].includes(width)))await shot(tab,stamp);
     if(showMenu){await tab.keyboard.press('Escape');await tab.locator('#tm-create-actions:not([inert])').waitFor({state:'hidden'});await wait(180)}
    }
    await record({engine,version:host.version(),name,readings,errors:[...errors]});
   }
   if(errors.length)failures.push(engine+'-errors');
  }catch(e){
   if(route!=='login')await shot(tab,engine+'-failure');
   failures.push(engine+'-'+route);await record({engine,route,failure:e.name,error:String(e.message).split('\n')[0].slice(0,140),errors});
  }finally{await ctx.close();if(host!==browser)await host.close()}
 }
 await record({failures});assert.deepEqual(failures,[]);
}
