import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';

export const op=()=>randomBytes(10).toString('hex');
export const get=(actor,path)=>actor.tab.request.get('/v1/admin'+path,{headers:actor.headers});
export const send=(actor,path,data)=>actor.tab.request.post('/v1/admin'+path,{headers:actor.headers,data});
export const button=(page,name)=>page.getByRole('button',{name,exact:true});
export const reason='Đối chiếu dữ liệu của môi trường thử';
export const action=(actor,id,action,expectedVersion,payload={})=>send(actor,'/cases/'+id+'/actions',{
  operationId:op(),reason,action,expectedVersion,...payload});
export const payload=async request=>{
  const response=await request;
  assert.equal(response.status(),200,new URL(response.url()).pathname);
  return response.json();
};
export async function onboard(login,verify,index){
  const actor=await login(index);
  const page=actor.tab;
  const dev=await page.context().newCDPSession(page);
  await dev.send('WebAuthn.enable');
  await dev.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',
    hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  await page.goto('/admin');await verify(page,'Đăng ký khóa truy cập');
  return actor;
}
export async function act(page,label,proof){
  await button(page,label).click();
  await page.getByLabel('Lý do').fill(reason);
  if(proof)await page.getByLabel('Mã bằng chứng').fill(proof);
  await button(page,'Xác nhận · '+label).click();
  await page.getByText('Đã ghi nhận · '+label,{exact:true}).waitFor();
}
export async function fits(page){
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'viewport overflow');
}
