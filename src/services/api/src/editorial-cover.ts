import {createCipheriv,createHash,createHmac,randomBytes} from 'node:crypto';

// The static host receives ciphertext only. A fresh, authorized feed request
// must still select exactly the same published editorial cover. No author,
// location, media path or post ID is part of the asset or its filename.
export function editorialCover(offer:string,postId:string,mediaId:string,preview:Buffer){
  const secret=process.env.TRIPMATE_PREVIEW_KEY?.trim();
  if(process.env.TRIPMATE_EDITORIAL_COVER==='off' || !secret || !/^[a-f0-9]{64}$/.test(secret) ||
    preview.length<20 || preview.length>192*1024)return;
  const scope=JSON.stringify(['tripmate/edition-cover/v1',process.env.TRIPMATE_FIREBASE_PROJECT,
    process.env.TRIPMATE_RELEASE,postId,mediaId]);
  // Domain separation from the regional cache. A grant is valid only for
  // these bytes on this release, even if an attachment is replaced in place.
  const key=createHmac('sha256',Buffer.from(secret,'hex')).update(scope).update(preview).digest();
  const tag=createHash('sha256').update(key).digest().subarray(0,16);
  if(offer===tag.toString('hex'))return {type:'unlock',data:key};
  if(offer!=='seal')return;
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,nonce);
  cipher.setAAD(tag);
  const data=Buffer.concat([tag,nonce,cipher.update(preview),cipher.final(),cipher.getAuthTag()]);
  return {type:'sealed',data};
}
