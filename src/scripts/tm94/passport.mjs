import assert from 'node:assert/strict';
import {ownerOf,key} from './trip-fixture.mjs';
import {call} from '../m6-pilot.mjs';

export async function run({p,login,shot,record,wait}){
 const actor=await ownerOf(p);
 const {tab:other}=await login(6);
 const publicId='ha-long',privateId='world-g1880252',wish='world-g1850147';
 const errors=[];
 for(const tab of [p,other]){
   tab.setDefaultTimeout(15000);
   tab.on('pageerror',e=>errors.push(e.message));
 }
 const checkpoint=async(tab,name)=>{
   await wait(500);
   await shot(tab,name);
   assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' overflow');
 };
 const display=()=>call(actor,'/v1/profiles/demo-owner/display');
 const face={version:1,tone:0,layout:'paper',variation:1,layers:[]};
 try{
   for(const placeId of [publicId,privateId]){
     const {revision}=await call(actor,'/v1/check-ins/'+placeId,{});
     await call(actor,'/v1/postcards/stamp/'+placeId+'?book=1',{
       operationId:key(),expected:revision,placeId,shared:placeId===publicId,
       audience:placeId===publicId?'public':'private',design:face,inside:{...face,variation:2},pages:[],
     });
   }
   const prefs=await call(actor,'/v1/footprints');
   await call(actor,'/v1/footprints',{action:'list',operationId:key(),expected:prefs.version,placeId:wish,list:'want',enabled:true});
   await p.setViewportSize({width:390,height:844});
   await p.goto('/profile');
   await p.locator('.tm-studio-arrange').click();
   const sheet=p.locator('.tm-order-sheet');
   await sheet.getByRole('button',{name:'Hộ chiếu',exact:true}).click();
   await sheet.getByRole('button',{name:'Biển',exact:true}).click();
   await checkpoint(p,'setup');
   await sheet.locator('.tm-order-save').click();
   await sheet.waitFor({state:'hidden'});
   assert.equal((await display()).passportTheme,'ocean');
   for(const width of [390,1440,320]){
     for(const tab of [p,other]){
       const own=tab===p,name=(own?'owner':'fellow')+width;
       await tab.setViewportSize({width,height:width===320?680:900});
       await tab.goto(own?'/profile':'/u/demo-owner');
       const passport=tab.locator('.tm-passport[data-paper=ocean]');
       await passport.locator('.tm-pass-book').waitFor();
       await tab.locator('.tm-keepsakes article').first().waitFor();
       await passport.evaluate(el=>el.scrollIntoView({block:'center'}));
       if(own){
         await passport.locator('.tm-pass-wishes summary').click();
         await passport.locator('a[href="/places/'+wish+'"]').waitFor();
         await passport.locator('.tm-pass-wishes summary').click();
         await passport.locator('select[aria-label="Quốc gia"]').selectOption('SG');
         await wait(240);
         assert.equal(await tab.locator('.tm-keepsakes article').count(),1);
         await passport.locator('select[aria-label="Quốc gia"]').selectOption('');
       }else{
         assert.equal(await passport.locator('.tm-pass-wishes').count(),0);
         assert(!/Singapore|Tokyo/.test(await passport.innerText()));
         assert.equal(await passport.locator('select option[value=SG]').count(),0);
       }
       await checkpoint(tab,name);
       await record({width,own,passport:true,errors});
     }
   }
   assert.deepEqual(errors,[]);
 }catch(error){await shot(p,'failure');await shot(other,'other');throw error}
 finally{await other.context().close()}
}
