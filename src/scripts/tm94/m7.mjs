import assert from 'node:assert/strict';
import {ownerOf,newPlan,joinPlan} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';
import {run as inbox} from './inbox.mjs';

export async function run(env){
 const {p,shot,record}=env;
 const actor=await ownerOf(p), errors=[];
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>errors.push(e.message));
 const snap=async name=>{
   await p.waitForTimeout(360);
   await shot(p,name);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
 };
 try{
 for(const width of [390,1440]){
   await p.setViewportSize({width,height:width===390?844:900});
   await p.emulateMedia({colorScheme:width===390?'light':'dark'});
   const plan=await newPlan(actor,{title:'Singapore',destination:'Singapore',timezone:'Asia/Singapore'});
   const friend=await joinPlan(actor,env.login,plan.trip,1,'COMPANION');
   await friend.tab.context().close();
   await p.goto('/trips/'+plan.id+'/expenses');
   const panel=p.locator('.tm-fund'),dialog=p.locator('.tm-fund-dialog');
   const target=panel.getByRole('button',{name:'Mức đóng mỗi người',exact:true});
   await panel.locator('summary').click();
   await target.click();
   await dialog.locator('[name=vnd-display]').fill('23000');
   await dialog.locator('[name=currency]').selectOption('SGD');
   const input=dialog.locator('input[name=amount]');
   assert.equal(await input.inputValue(),'');
   await input.fill('12.345');
   const save=dialog.getByRole('button',{name:'Lưu mức đóng'});
   assert(await save.isDisabled());
   await input.fill('12.35');
   await snap('fund-'+width);
   const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/finance/fund')&&r.request().method()==='POST'),save.click()]);
   assert.equal(response.status(),200);
   await dialog.waitFor({state:'hidden'});
   const totals=await call(actor,plan.trip+'/expenses/overview');
   assert.equal(totals.finance.fund.target,1235);
   assert.equal(totals.finance.fund.currency,'SGD');
   await p.reload();
   if((await panel.getAttribute('open'))===null)await panel.locator('summary').click();
   await target.click();
   assert.equal(await input.inputValue(),'12.35');
   assert.equal(await dialog.locator('[name=currency]').count(),0);
   await p.keyboard.press('Escape');
   await p.goto('/explore');
   const search=p.locator('.tm-explore-search input:visible').first();
   await search.fill('Singapore');
   await p.locator('.tm-world-hit:visible').filter({hasText:'Singapore'}).first().waitFor();
   const toggle=p.locator('.tm-atlas-toggle:visible').first();
   if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
   await p.locator('.tm-atlas:visible').first().waitFor();
   await snap('map-'+width);
   if(width>1000)assert(await p.locator('.tm-world-hit:visible').first().evaluate(el=>el.clientWidth>=240),'search row too narrow');
   await toggle.click();
   assert.equal(await search.inputValue(),'Singapore');
   await record({width,currency:'SGD',persistedMinor:1235,openAndCloseSingaporeMap:true,errors});
 }
 assert.deepEqual(errors,[]);
 await inbox(env);
 }catch(error){await shot(p,'failure');throw error}
}
