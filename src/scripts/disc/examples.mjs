import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {call,makePhotoPost} from '../m6-pilot.mjs';
const key=()=>randomBytes(10).toString('hex');
const image=async(name,alt)=>[await readFile('scripts/disc/fixtures/'+name+'.webp'),alt];
export const portraits=async writer=>makePhotoPost(writer,{body:'Có em rồi thì đi đâu cũng được',placeIds:['da-lat'],
    files:await Promise.all([1,2,3,4,5].map(n=>image('composition-'+n,'Chân dung tổng hợp '+n)))});
export const clouds=async writer=>makePhotoPost(writer,{body:'Lần đầu cùng nhau thức dậy lúc 4h',location:'Tà Xùa',placeIds:[],
    files:[await image('ta-xua','Tà Xùa · Linh Pham · CC0')]});
export const noodles=async writer=>makePhotoPost(writer,{body:'35k mà ngon hết nước chấm',location:'Huế',placeIds:[],
    files:[await image('hue','Bún bò tại Huế · Chainwit. · CC BY 4.0')]});
export async function scenicAlbum(writer,mixed){
  const files=['hoi-an-evening','hoi-an-cho','bai-sao','hai-cafe','m6-cao-lau'].map((f,i)=>[f,'Ảnh trong chuyến đi · '+(i+1)]);
  if(mixed){
    for(const [i,name] of [[0,'composition-1'],[1,'composition-2'],[4,'coffee']])
      files[i]=[await readFile('scripts/disc/fixtures/'+name+'.webp'),i===4?'Cà phê phin · Souradeep.Dasgupta · CC BY 4.0':'Ảnh chân dung tổng hợp'];
  }
  const body='Biển sáng ở Bãi Sao. Nhiều chặng từ Hội An đến Phú Quốc. Nên đi bộ ra chợ lúc 6h, hỏi giá trước khi ăn sáng rồi ghé quán cà phê.';
  const item=await makePhotoPost(writer,{files,body,placeIds:['hoi-an','bai-sao']});
  return {item,body};
}

export async function seedExamples({db,reader,writer}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const settings='/v1/account/discovery';
  const profiles=[];
  for(const [actor,topic] of [[reader,'Biển đảo'],[writer,'Ẩm thực']]){
    await call(actor,settings,{...await call(actor,settings),operationId:key(),personalized:true,prefer:[topic]},'PUT');
    const saved=await call(actor,settings);
    assert(saved.personalized && saved.prefer.includes(topic));
    profiles.push(topic);
  }
  const personal=await portraits(writer);
  await db.doc('beta2Posts/'+personal.id).update({heartCount:500});
  const mountain=await clouds(writer);
  const dish=await noodles(writer);
  await call(reader,'/v1/posts/'+dish.id+'/comments',{operationId:key(),body:'Xin địa chỉ quán',placeIds:[]});
  const {item,body}=await scenicAlbum(writer,true);
  await call(writer,'/v1/posts/'+item.id,{operationId:key(),baseRevision:0,visibility:'public',body,lockCover:false},'PATCH');
  const before=await call(reader,'/v1/community');
  assert(before.items.some(i=>i.id===personal.id && i.heartCount===500));
  assert(!(await db.doc('discItems/post_'+item.id).get()).exists);
  return async()=>{
    const rows=await db.getAll(...[personal,mountain,dish,item].map(row=>db.doc('discItems/post_'+row.id)));
    const [portrait,ridge,food,album]=rows.map(row=>row.get('summary'));
    return {profiles,communityBeforeAnalysis:true,portrait:portrait?.state,ridge:ridge?.state,food:food?.state,
      album:album?.state,cover:item.mediaIds.indexOf(album?.cover)+1};
  };
}
