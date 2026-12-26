import {verifySplit} from '../check-m2-split.mjs';
export async function run({p,record,shot,login,wait}){
 const c={},data={metrics:[]};
 p.setDefaultTimeout(9800);
 const go=async(path)=>{await p.goto(path);await p.locator('.tm-shell').waitFor()};
 try{
  await go('/trips');await p.locator('main').waitFor();await wait(350);
  await verifySplit({p,c,login,wait,shot:name=>shot(p,name),go,data});
  await record({id:'TM-063',...c,...data});
 }catch(e){await record({id:'partial',...c});await shot(p,'failure');throw e}
}
