// Discussion data only. There are no passwords, login identities or external messages.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const stories=[
 ['Mai An','mai-an','Điều phối','Đi bộ từ 6 giờ, cả nhóm thấy ổn không? Mình muốn chừa khoảng trống giữa các điểm để ai cũng theo kịp.','Mình chốt hai mốc sáng và chiều. Khoảng giữa để mọi người tự đi nhé.','Mọi người muốn ghé đâu trước?'],
 ['Hải Bình','hai-binh','Sắp lịch','Nếu bạn đi cùng trẻ nhỏ, đừng xếp hai điểm sát nhau. Mình dự tính đi bộ nửa giờ rồi nghỉ ăn sáng.','Mình đẩy giờ ăn sáng sang 7 giờ. Đi thong thả vẫn kịp.','Nửa tiếng đi bộ là vừa với nhóm mình.'],
 ['Quỳnh Chi','quynh-chi','Theo dõi chi phí','Mình tách tiền ăn riêng và tiền xe chung. Mỗi người chỉ cần xác nhận phần đã trả trước khi về.','Bữa sáng ai ăn gì tự trả, tiền xe mình tổng hợp cuối ngày nhé.','Cho mình xin tổng tiền xe sau khi chốt số người nhé.'],
 ['Minh Duy','minh-duy','Đọc lịch','Lần đầu đến Hội An, mình muốn xem trước một lịch trình gọn trên điện thoại. Có điểm hẹn nào dễ nhận ra không?','Mình xem được lịch trên điện thoại rồi. Hẹn cả nhóm buổi sáng!','Gửi giúp mình điểm hẹn trên bản đồ nhé.'],
 ['Thu Hà','thu-ha','Chụp ảnh','Mình định đợi đến lúc đèn lồng vừa sáng để thử chụp chân dung. Ai thích chụp thì đi cùng mình nhé.','Mình mang máy ảnh. Lúc lên đèn ai muốn chụp chung thì gọi mình.','Mình đăng ký một tấm ảnh nhóm lúc lên đèn.'],
 ['Anh Khôi','anh-khoi','Lưu điểm đến','Mình hay lưu địa điểm trước, sau đó về nhà mới chia theo ngày. Hội An lần này mình chỉ chọn một khu để đi bộ.','Mình gửi địa điểm phố cổ để mọi người lưu lại.','Lưu trước rồi xếp lịch sau cũng đỡ rối thật.'],
 ['Bảo Lan','bao-lan','Viết cẩm nang','Lịch gợi ý của mình là sáng dạo phố, trưa nghỉ và cuối chiều quay lại ven sông. Mang theo chai nước nhỏ là đủ.','Mình sẽ gom các gợi ý thành một cẩm nang sau chuyến đi.','Nhớ thêm chỗ nghỉ trưa vào cẩm nang nhé.'],
 ['Đức Minh','duc-minh','Đi cùng gia đình','Mình đi cùng bố mẹ nên muốn giữ buổi trưa thật thoáng. Có lẽ mình sẽ tách một lịch riêng cho gia đình.','Nhà mình đi chậm hơn một chút. Hẹn lại lúc ăn sáng nhé.','Gia đình mình cũng muốn đi chậm, có thể ghép cùng nhau.'],
 ['Thanh Nga','thanh-nga','Hỏi đáp','Nếu trời chuyển mưa thì nhóm mình đổi sang ngồi cà phê hay dời buổi đi bộ? Mình có mang theo một chiếc ô.','Nếu mưa mình sẽ đợi ở quán cà phê gần điểm hẹn.','Nếu mưa nhỏ mình vẫn muốn thử đi dạo một đoạn.'],
 ['Tuấn Phong','tuan-phong','Riêng tư','Mọi người cho mình xin ảnh qua nhóm kín thôi nhé. Nếu định đăng ảnh có mặt mình thì hỏi mình trước.','Mình gửi nhận xét trong nhóm này thôi nhé. Cảm ơn mọi người!','Mình đồng ý. Trước khi đăng ảnh chung cứ hỏi cả nhóm.'],
];
export function makeCircle(owner,stamp=Date.now()){
 assert(/^[a-zA-Z0-9_-]{1,128}$/.test(owner));
 const hash=(...v)=>createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,32);
 const batch=hash(owner,'private-pilot-01'),trip=hash(batch,'trip'),thread=hash(owner,'trip-chat:'+trip);
 const uid=i=>'qa_'+hash(batch,i), tag=i=>'qa-'+stories[i][1]+'-'+batch.slice(0,4);
 const docs=new Map(),posts=[];
 const add=(path,fields)=>{assert(!docs.has(path));docs.set(path,{...fields,qaBatch:batch})};
 const summary={id:trip,title:'Hội An cuối tuần · QA',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',revision:1,state:'OPEN',startDate:null,endDate:null};
 const activities=['Dạo phố cổ','Ăn sáng cùng nhóm','Đi bộ ven sông'].map((title,i)=>({title,id:hash(batch,'stop',i),placeId:i===0?'hoi-an':null,date:null,dayIndex:1,time:['06:00','07:00','17:30'][i]}));
 add('beta2Trips/'+trip,{...summary,ownerUid:owner});
 add('beta2Trips/'+trip+'/plans/current',{activities,revision:1});
 add('beta2Trips/'+trip+'/projections/current',{activities,revision:1,trip:summary});
 add('beta2Accounts/'+owner+'/trips/'+trip,{id:trip});
 const group='beta2Threads/'+thread;
 add(group,{seedAt:stamp,people:[owner,...stories.map((_,i)=>uid(i))],tripId:trip,startedBy:owner,hasPosts:true});
 add('beta2Accounts/'+owner+'/threads/'+thread,{box:'main'});
 add('beta2Accounts/'+owner+'/notifications/'+hash(thread,'message'),{type:'message',targetId:thread,read:false,createdAt:stamp});
 const sorted=(time,...key)=>String(9999999999999-time).padStart(13,'0')+'-'+hash(batch,...key);
 for(const [i,[name,,role,body,text,reply]] of stories.entries()){
  const id=uid(i),handle=tag(i),profile={handle,displayName:name+' · QA',tastes:[['Đi bộ','Văn hóa','Cà phê','Đi tự túc','Nhiếp ảnh','Thiên nhiên','Ẩm thực','Nghỉ dưỡng','Cà phê','Đi bộ'][i]]};
  add('members/'+id,{sandboxSynthetic:true,enabled:true,status:'active',profileId:handle,groupId:thread});
  add('beta2Profiles/'+handle,{...profile,uid:id,groupId:thread});
  add('beta2Accounts/'+id,{...profile,qaRole:role});
  const at=stamp-(20-i)*90000;
  const post=sorted(at,'p',i);posts.push(post);
  add('beta2Posts/'+post,{groupId:thread,uid:id,body,kind:'status',visibility:'private',withdrawn:false,placeIds:[0,3,5,6].includes(i)?['hoi-an']:[],mediaIds:[],guideId:null,createdAt:at});
  const when=at+45000;
  add('beta2Posts/'+post+'/comments/'+sorted(when,'c',i),{uid:uid((i+1)%10),body:reply,placeIds:[],createdAt:when});
  const createdAt=stamp-(10-i)*58000;
  const messageId=hash(batch,'chat',i);
  add(group+'/messages/'+sorted(createdAt,'m',i),{uid:id,messageId,text,createdAt,attachment:i===5?{type:'place',id:'hoi-an'}:i===0?{type:'trip',id:trip}:null});
 }
 assert.equal(docs.size,67);
 return {batch,docs,thread,trip,posts,handle:tag(0)};
}
