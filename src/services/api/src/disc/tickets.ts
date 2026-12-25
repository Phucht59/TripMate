import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import type {Display} from './learning.ts';

// Stateless server-issued attribution. No raw user identifiers in URLs or
// browser-visible tokens. Authorization and preferences are rechecked on use.
function key(){
  const raw=process.env.TRIPMATE_DISC_TICKETS??'';
  if(!/^[a-f0-9]{64}$/.test(raw))throw Error('DISC tickets disabled');
  return Buffer.from(raw,'hex');
}
function seal(scope:string,data:string){
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key(),nonce);
  cipher.setAAD(Buffer.from(scope));
  const body=Buffer.concat([cipher.update(data,'utf8'),cipher.final()]);
  return Buffer.concat([nonce,cipher.getAuthTag(),body]).toString('base64url');
}
function unseal(scope:string,text:string){
  try{
    const raw=Buffer.from(text,'base64url');
    if(raw.length<29 || raw.length>1024 || raw.toString('base64url')!==text)return;
    const decipher=createDecipheriv('aes-256-gcm',key(),raw.subarray(0,12));
    decipher.setAAD(Buffer.from(scope));
    decipher.setAuthTag(raw.subarray(12,28));
    return Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString('utf8');
  }catch{return}
}
export function issueDisplay(value:Display){
  const {uid,...data}=value;
  return seal('display:'+uid,JSON.stringify(data));
}
export function readDisplay(uid:string,ticket:string,now=Date.now()){
  const raw=unseal('display:'+uid,ticket);
  if(!raw)return;
  const value=JSON.parse(raw) as Display;
  if(now-value.at<1000 || now-value.at>900000)return;
  return {...value,uid};
}
export const issueBoundary=(surface:string,scope:string,after:string,now=Date.now())=>
  seal(surface+':'+scope,now.toString(36)+'.'+after);
export function readBoundary(surface:string,scope:string,value:string,now=Date.now()){
  const raw=unseal(surface+':'+scope,value);
  if(!raw)return null;
  const [time,after]=raw.split('.');
  const elapsed=now-parseInt(time,36);
  return elapsed>=0 && elapsed<300000 && after?after:null;
}
