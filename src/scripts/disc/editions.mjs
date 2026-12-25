import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {itemRef} from '../../services/api/src/disc/outbox.ts';
import {travelText} from '@tripmate/api-contract/search';

const key=()=>randomBytes(10).toString('hex');
export async function editionsTest({reader,writer,db,report,wait}){
  const intro='Đà Lạt buổi sáng. Nên khởi hành lúc 5h, chuẩn bị áo khoác và hỏi trước giờ mở cửa ở từng điểm. Cẩm nang này dành cho nhóm bạn đi lần đầu vào cuối tuần.';
  const title='Một buổi sáng ở Đà Lạt';
  assert(travelText(title+' '+intro).length>120);
  const variants=[
    'Đi bộ ven hồ Xuân Hương lúc 6h, vòng qua cầu rồi ghé ga Đà Lạt. Hỏi giờ tàu chạy trước khi mua vé lên Trại Mát. Ăn bánh mì gần ga, tránh đi vào đường ray để chụp ảnh.',
    'Thuê xe từ trung tâm đi săn mây ở đồi chè Cầu Đất. Trời sương mù thì dừng ở chỗ an toàn. Lên đồi trước bình minh rồi ghé quán cà phê, mang giày có đế bám khi trời mưa.',
  ];
  const ids=[];
  for(const n of [0,1,0]){
    const itinerary=[{label:'Ngày 1',placeIds:n?['cau-dat','ga-da-lat','da-lat']:['da-lat','ga-da-lat','cau-dat']}];
    const row=await call(writer,'/v1/guides',{title,summary:intro,tips:variants[n],visibility:'public',destination:'Đà Lạt',operationId:key(),itinerary});
    ids.push(row.id);
  }
  await wait(650);
  await drain(db,{batch:12});
  const docs=await db.getAll(...ids.map(id=>itemRef(db,'guide',id)));
  assert(docs.every(d=>d.get('rank')>=0));
  const found=[];
  const session=key();
  let cursor;
  do{
    const res=await call(reader,'/v1/discovery?session='+session+(cursor?'&cursor='+cursor:''));
    assert(!/textSketch|contentKey|fingerprint/.test(JSON.stringify(res)));
    for(const entry of res.items)if(ids.includes(entry.id))found.push(ids.indexOf(entry.id));
    cursor=res.nextCursor;
  }while(cursor);
  assert.equal(found.length,2,'same intro must not merge different itineraries');
  assert(found.includes(1));
  assert.notEqual(found.includes(0),found.includes(2));
  report.editions={sources:3,returned:found.length,sharedIntro:true,exactDuplicatesCollapsed:1,internalFieldsVisible:false};
}
