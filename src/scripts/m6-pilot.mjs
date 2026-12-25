// Disposable actors, real media tickets and Hono checks. Only localhost.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
const key=()=>randomBytes(10).toString('hex');
export async function call({tab,headers},url,body,method=body?'POST':'GET',expected=200){
  assert.equal(new URL(tab.url()).origin,'https://127.0.0.1:4173');
  assert(url.startsWith('/v1/'));
  const res=await tab.request.fetch(url,{headers,method,data:body});
  assert.equal(res.status(),expected,method+' '+url+' returned '+res.status());
  return res.json();
}
export async function makePhotoPost(actor,{body,files,placeIds,sharedVisit,location,visibility='public'}){
  const operationId=key(),mediaIds=[];
  for(const [index,[name]] of files.entries()){
    const data=Buffer.isBuffer(name)?name:await readFile('apps/web/public/assets/catalog/'+name+'.webp');
    const ticket=await call(actor,'/v1/media/upload-intent',{scope:'post',targetId:operationId,index,mime:'image/webp',
      sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length});
    assert.equal(new URL(ticket.uploadUrl).origin,process.env.TRIPMATE_MEDIA_SUPABASE_URL);
    assert.equal(new URL(ticket.uploadUrl).hostname,'127.0.0.1');
    const res=await actor.tab.request.put(ticket.uploadUrl,{headers:{Origin:'https://127.0.0.1:4173','Content-Type':'image/webp'},data});
    assert.equal(res.status(),201,'upload');
    mediaIds.push(ticket.id);
  }
  const {id}=await call(actor,'/v1/community',{operationId,kind:'photo',body,visibility,placeIds,sharedVisit,location,mediaIds,
    photoDescriptions:files.map(([,caption])=>caption),guideId:null});
  return {id,mediaIds};
}

export async function pilot({p,login}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const writer=await login(1);
  assert.notEqual(writer.tab.context(),reader.tab.context());
  const story=await makePhotoPost(writer,{
    body:'Sáng sớm trên boong tàu\nBài thử nghiệm · Hạ Long\n\nMình cứ tưởng ra tới vịnh là phải giơ máy lên ngay. Cuối cùng tấm mình thích nhất lại là lúc một chiếc thuyền đi ngang khoảng sáng hẹp giữa hai dãy núi.\n\nĐổi chỗ ngồi sang mạn bên kia, mình mới thấy chân đảo dựng đứng ngay sát nước. Nếu đi cùng nhóm, mình sẽ hỏi trước tàu dừng ở đâu, có chèo kayak được không và hẹn nhau mấy giờ lên lại tàu.',
    placeIds:['ha-long'],sharedVisit:process.env.TRIPMATE_M6_BASELINE==='1'?undefined:'ha-long',files:[
      ['m6-boat','Thuyền ở Cửa Vạn · David Stanley · CC BY 4.0'],
      ['m6-rock','Sát chân đảo · Radek Kucharski · CC BY 2.0'],
      ['ha-long','Khoảng sáng giữa các đảo · lumoplank · CC0 1.0'],
    ],
  });
  const {id:question}=await call(writer,'/v1/community',{operationId:key(),kind:'status',purpose:'question',body:'[Thử nghiệm] Cần hỏi gì trước khi chọn tuyến có chèo kayak?',visibility:'public',placeIds:['ha-long'],mediaIds:[],guideId:null});
  await call(reader,'/v1/posts/'+question+'/comments',{operationId:key(),body:'[Thử nghiệm] Nhớ hỏi cả thời gian chèo và điểm hẹn đón lại.',placeIds:[]});
  await call(writer,'/v1/places/ha-long/review',{baseUpdatedAt:null,stars:4,text:'[Thử nghiệm] Mình thích ngắm vịnh từ boong. Lúc về hơi vội vì chưa hỏi trước giờ tàu cập bến.',visitLength:'2to4h'},'PUT');
  const {id:multi}=await call(writer,'/v1/community',{operationId:key(),kind:'status',body:'[Thử nghiệm] Từ hồ Xuân Hương, chúng mình hẹn nhau ở Ga Đà Lạt. Nhớ hỏi cả giờ tàu về.',visibility:'public',placeIds:['da-lat','ga-da-lat'],mediaIds:[],guideId:null});
  const {id:secret}=await call(writer,'/v1/community',{operationId:key(),kind:'status',body:'[Thử nghiệm] Nhật ký riêng trên vịnh · m6private',visibility:'private',placeIds:['ha-long'],mediaIds:[],guideId:null});
  return {reader,writer,story,question,multi,secret};
}
