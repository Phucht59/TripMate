import {execFileSync} from 'node:child_process';
export const keyboardPlugin=(variant,baseline)=>({
 name:'local-insets',enforce:'pre',
 load(id){
  if(variant==='before'&&id.endsWith('/src/journal.css'))return execFileSync('git',['show',baseline+':src/apps/web/src/journal.css'],{encoding:'utf8'});
 },
 transform(code,id){
  if(id.endsWith('.css'))return code.replace(/env\(safe-area-inset-(top|bottom|left|right)[^)]*\)/g,'var(--qa-$1,0px)');
 }
});
export async function simulateViewport(page,w,h,top,bottom,side,offset,visible){
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(({top,bottom,side,offset,visible})=>{
      for(const [key,n] of Object.entries({top,bottom,left:side,right:side}))document.documentElement.style.setProperty('--qa-'+key,n+'px');
      Object.defineProperties(visualViewport,{height:{configurable:true,value:visible},offsetTop:{configurable:true,value:offset}});
      visualViewport.dispatchEvent(new Event('resize'));
    },{top,bottom,side,offset,visible});
    await page.waitForTimeout(180);
}
