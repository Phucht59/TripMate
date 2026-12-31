import assert from 'node:assert/strict'
import {makePhotoPost,call} from '../m6-pilot.mjs'
export async function photoActor(lab,i){
 const tab=await lab.open()
 const req=tab.waitForRequest(r=>r.url().includes('/v1/trips')&&r.headers().authorization)
 await lab.login(tab,i)
 const actor={tab,headers:{authorization:(await req).headers().authorization}}
 assert.equal(new URL(tab.url()).hostname,'127.0.0.1')
 return actor
}
export const credit='Cửa Vạn · David Stanley · WebP · https://commons.wikimedia.org/wiki/File:Example.jpg · https://creativecommons.org/licenses/by/4.0/ · CC BY 4.0'
export async function photos(lab,actor){
 const items=[]
 for(const [file,description,key] of [['m6-boat','Cửa Vạn · David Stanley · CC BY 4.0',1],['m6-rock','Đảo · Radek Kucharski · CC BY 2.0',2]]){
  const item=await makePhotoPost(actor,{body:key===1?'Ra khơi từ lúc bình minh. '+('Ghé bến rồi cùng đi thuyền xem vịnh. '.repeat(9)).trim()+'\n\n📷 '+credit+' · Ảnh đại diện cắt vuông 128×128':'Mặt nước cuối chiều.',
    files:[[file,description]],visibility:'public',location:'Hạ Long',placeIds:['ha-long']})
  items.push(item)
 }
 return items
}
export const remove=async(a,items)=>{
 for(const item of items)await call(a,'/v1/posts/'+item.id,null,'DELETE')
 await a.tab.context().close()
}
