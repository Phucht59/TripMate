import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {analyse,canList} from '../../services/api/src/disc/evidence.ts';
import {textSketch,similarText} from '../../services/api/src/disc/text.ts';
import {itemRef,sourceRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {processJob} from '../../services/api/src/disc/worker.ts';
import {call} from '../m6-pilot.mjs';

// Simulated diary prompts for the disposable emulator only. Each has its own action.
// No model labels, fabricated reviews, counters, extra catalog entries or copied articles.
const prompts=[
['hoi-an','Hội An',
'Đi bộ tìm những ô cửa có hoa giấy dọc phố cổ, nên bắt đầu khi bóng còn dài.',
'Thử bánh mì lúc 7h, nên xin để riêng phần nước sốt nếu mang ra bờ sông.',
'Chụp ảnh phản chiếu đèn lồng, nên chờ lúc dòng nước lặng sau khi thuyền qua.',
'Đi nhóm học gấp đèn giấy, nên hỏi trước có hộp để mang sản phẩm về không.',
'Ngắm sân trong một ngôi nhà cổ, nên xin phép trước khi phác họa kiến trúc.',
'Ngồi cafe nhìn phố lúc 8h, nên chọn góc hiên có thể quan sát người đi chợ.'],
['da-lat','Đà Lạt',
'Đi bộ quanh hồ lúc 6h, nên chọn một băng ghế làm mốc để quay về.',
'Ghé quán ăn có bánh căn nóng, nên gọi từng phần để chia nhau thử các loại nhân.',
'Ngắm đồi thông sau mưa, nên thử thu âm tiếng gió một phút thay cho chụp ảnh.',
'Đi nhóm bằng tàu, nên kiểm tra giờ chuyến về trước khi khám phá khu ga.',
'Chọn homestay để đọc sách lúc 16h, nên hỏi trước hướng nắng của ban công.',
'Thử cafe pha lọc và pha máy cùng một loại hạt, nên uống không đường lượt đầu.'],
['ha-long','Hạ Long',
'Chụp ảnh từ bờ lúc bình minh, nên dùng dãy núi xa làm nền cho tàu cá.',
'Tìm món ăn từ mực ở chợ, nên hỏi cách bảo quản trước khi mang về làm quà.',
'Ngắm dấu nước trên vách đảo từ boong tàu, nên mang theo ống nhòm nhỏ.',
'Đi nhóm định thử kayak, nên hỏi cách ghép thuyền đôi trước lúc đăng ký.',
'Chọn lưu trú qua đêm trên vịnh, nên kiểm tra vị trí cabin so với phòng máy.',
'Đi tự túc tới bến tàu, nên xác nhận đúng tên cảng ghi trên vé trước khi đặt xe.'],
['son-tra','Sơn Trà',
'Đi bộ đoạn ngắn ven biển, nên tìm mốc xuất phát có bóng râm để nghỉ cuối vòng.',
'Ngắm rừng từ điểm dừng cho phép, nên quan sát tán cây bằng ống nhòm từ xa.',
'Chụp ảnh đường chân trời lúc 6h, nên thử để một phần mỏm đá trong khung hình.',
'Đi nhóm nhặt rác trên bãi biển, nên hẹn chỗ phân loại trước khi bắt đầu.',
'Đi tự túc ngắm thành phố từ xa, nên kiểm tra tuyến được mở trong ngày.',
'Tìm không gian chùa yên tĩnh lúc 9h, nên đọc biển chỉ dẫn trước khi vào sân.'],
['dai-noi','Đại Nội Huế',
'Đi bộ qua các cổng, nên vẽ sơ đồ hành trình theo trục chính trước khi rẽ ngang.',
'Ngắm chi tiết kiến trúc trên mái, nên so sánh hai hình trang trí ở hai đầu.',
'Chụp ảnh bóng cột lên nền gạch lúc 15h, nên thử khung vuông để thấy nhịp lặp.',
'Đi nhóm có trẻ nhỏ, nên chơi trò tìm hoa văn rồng trên những ô cửa.',
'Đi tự túc với thuyết minh, nên mang tai nghe riêng để dừng ở từng cung điện.',
'Ghé quán ăn sau buổi tham quan, nên thử nhiều loại bánh nhỏ trên một đĩa chung.'],
['hoa-lo','Hỏa Lò, Hà Nội',
'Ghé di tích lịch sử lúc 9h, nên đọc sơ đồ thời gian trước các phòng trưng bày.',
'Đi nhóm đọc thư trong bảo tàng, nên mỗi người chọn một dòng để thảo luận sau chuyến đi.',
'Đi bộ ra phố sau khi xem xong, nên dành một khoảng lặng ghi lại cảm xúc.',
'Ngắm hiện vật từ nhiều góc, nên ghi tên người tặng ở phần chú thích bảo tàng.',
'Đi tự túc nghe kể chuyện lịch sử, nên tải trước bản đồ đường về chỗ nghỉ.',
'Ngồi cafe gần di tích, nên viết một tấm bưu thiếp về câu chuyện mình nhớ nhất.'],
['bai-sao','Bãi Sao, Phú Quốc',
'Đi bộ trên cát lúc 7h, nên đánh dấu điểm ra bằng một mốc dễ nhận biết.',
'Chụp ảnh dấu chân trên bãi biển, nên thử ánh sáng xiên thay vì nắng đứng bóng.',
'Đi nhóm ra đảo, nên thống nhất điểm tập trung khi mất sóng điện thoại.',
'Thử món ăn hải sản, nên hỏi giá tính theo cân hay theo phần trước khi gọi.',
'Ngắm màu biển thay đổi theo mây, nên thử vẽ bảng màu bằng bút chì sáp.',
'Đi tự túc từ khách sạn, nên hỏi giờ xe quay về trước khi xuống bãi.'],
['dinh-doc-lap','Dinh Độc Lập, TP Hồ Chí Minh',
'Ngắm kiến trúc mặt tiền, nên thử phác lại một ô lam che nắng bằng nét đơn.',
'Chụp ảnh hành lang lúc 10h, nên dùng các đường lát sàn để dẫn mắt vào sâu.',
'Đi bộ từ sân tới lối vào, nên dừng lại nhìn tổng thể công trình từ xa.',
'Đi nhóm tham quan di tích, nên để mỗi bạn kể lại chức năng một căn phòng.',
'Đi tự túc tìm hiểu lịch sử, nên chuẩn bị một câu hỏi về các thiết bị liên lạc.',
'Ăn sáng gần dinh, nên chọn món mang đi nếu lịch trình trong ngày khá dày.'],
['thien-mu','Chùa Thiên Mụ, Huế',
'Ngắm tháp từ bậc thấp, nên đếm từng tầng rồi đối chiếu biển giới thiệu lịch sử.',
'Đi thuyền trên sông, nên hỏi trước điểm đón ở bến sau chuyến đi.',
'Chụp ảnh góc mái giữa tán cây, nên tránh đưa người đang hành lễ vào khuôn hình.',
'Đi bộ trong sân chùa, nên dành vài phút nghe âm thanh khu vườn.',
'Đi nhóm ghé chùa, nên hẹn nhau bên ngoài để tránh gọi lớn trong sân.',
'Đi tự túc bằng xe đạp, nên kiểm tra chỗ gửi xe trước khi lên bậc thang.'],
];
const key=()=>randomBytes(10).toString('hex');
export async function fixtures(db){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const batch=db.batch(),rows=[],base=Date.now()-60000;
  const authors=Array.from({length:15},(_,i)=>'demo-review-'+(i+1));
  for(const [i,uid] of authors.entries()){
    batch.create(db.doc('members/'+uid),{enabled:true});
    batch.create(db.doc('beta2Accounts/'+uid),{handle:uid,displayName:'Bạn thử '+(i+1)});
  }
  for(const [place,label,...ideas] of prompts)for(const idea of ideas){
    const i=rows.length,id='demo-trip-'+String(i+1).padStart(2,'0');
    const owner=authors[(i*7+Math.floor(i/15)*2)%authors.length];
    const body='[Mô phỏng] '+label+' · '+idea;
    const summary=analyse({kind:'post',body,places:[place],photos:[]});
    assert(canList(summary.state),JSON.stringify({id,idea,q:summary.q}));
    const sketch=textSketch(body);
    if(sketch)assert(!rows.some(r=>r.sketch && similarText(r.sketch,sketch)),id);
    const createdAt=base-1000*i;
    batch.create(sourceRef(db,'post',id),{uid:owner,body,kind:'status',visibility:'public',placeIds:[place],
      mediaIds:[],heartCount:0,commentCount:0,createdAt,distribute:true});
    batch.create(itemRef(db,'post',id),{kind:'post',id,owner,summary,rank:summary.q,listed:true,mode:'ready',
      revision:0,createdAt,trialStart:base,place,generation:key(),...(sketch?{textSketch:sketch}:{})});
    rows.push({id,place,owner,topics:summary.topics,sketch});
  }
  await batch.commit();
  return rows;
}

const maxFor=(cards,k)=>Math.max(0,...cards.filter(c=>c[k]).map(c=>cards.filter(v=>v[k]===c[k]).length));
const unique=(cards,k)=>new Set(cards.map(c=>c[k]).filter(Boolean)).size;
export const simulatedGuide={title:'[Mô phỏng] Từ Huế đến Hội An',destination:'Miền Trung',
    summary:'Sáng đi bộ trong Đại Nội Huế lúc 8h, ghé chùa Thiên Mụ rồi dành hôm sau cho phố cổ Hội An.',
    tips:'Nên nghỉ trưa giữa hai điểm và hỏi giá xe trước khi đi, dự trù 40k ăn sáng.',visibility:'public',
    itinerary:[{label:'Ngày 1',placeIds:['dai-noi','thien-mu']},{label:'Ngày 2',placeIds:['hoi-an']}]};
export async function supply({p,report,login,db,shot,wait,inspectPage}){
  p.setDefaultTimeout(12000);
  const writer=await login(1);
  const create=async (kind,payload)=>{
    const {id}=await call(writer,kind==='post'?'/v1/community':'/v1/guides',{...payload,operationId:key(),distribute:true});
    await wait(580);
    const job=await processJob(db,jobRef(db,kind,id).id);
    assert.equal(job.result,'ready',JSON.stringify({job,kind}));
    return id;
  };
  const guideId=await create('guide',simulatedGuide);
  const rows=await fixtures(db);
  const meta=new Map(rows.map(r=>[r.id,r]));
  const pendingHeader=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.bringToFront();await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await pendingHeader).headers().authorization}};
  const log=report.supply={community:rows.length,authors:unique(rows,'owner'),places:unique(rows,'place'),guideId,
    topics:[...new Set(rows.flatMap(r=>r.topics))],pages:[]};
  assert.equal((await call(reader,'/v1/account/discovery')).personalized,false);
  const seed='disc-test-supply-071';
  const request='/v1/discovery?round=0&session='+seed;
  const direct=await call(reader,request);
  log.seed=seed;
  log.stable=direct.items.map(x=>x.id);
  assert.deepEqual((await call(reader,request)).items.map(x=>x.id),log.stable);
  const responses=[];
  p.on('response',r=>{if(new URL(r.url()).pathname==='/v1/discovery' && r.ok())responses.push(r)});
  await p.setViewportSize({width:1440,height:900});await p.goto('/explore');
  const grid=p.locator('.tm-moment');
  const state=()=>grid.evaluateAll(els=>els.map(el=>el.dataset.result));
  const served=new Set(),seen=new Set();
  let earlierCovers=[];
  for(let i=0;i<4;i++){
    if(i===1)await p.getByRole('button',{name:'Xem thêm gợi ý'}).click();
    if(i>=2)await p.getByRole('button',{name:'Làm mới gợi ý'}).click();
    const start=i===1?20:0;
    for(let n=0;n<100 && responses.length<=i;n++)await wait(100);
    const res=responses[i];assert(res,'missing page '+i);
    const {items}=await res.json();
    const cards=items.map(({kind,id,value,topic})=>({id,kind,topic,place:kind==='place'?value.id:meta.get(id)?.place,
      author:kind==='place'?undefined:value.author.handle,image:kind==='place'?value.photo||undefined:undefined}));
    const stats={cards,vsAll:cards.filter(c=>!served.has(c.id)).length,vsSeen:cards.filter(c=>!seen.has(c.id)).length,
      vsLast:cards.filter(c=>!log.pages.at(-1)?.cards.some(v=>v.id===c.id)).length,seen:[],
      maxAuthor:maxFor(cards,'author'),maxPlace:maxFor(cards,'place'),topics:unique(cards,'topic'),places:unique(cards,'place'),
      sources:unique(cards,'kind'),adjacent:cards.filter((c,k)=>k && ((c.place && cards[k-1].place===c.place) ||
        (c.author && cards[k-1].author===c.author))).map(c=>c.id)};
    log.pages.push(stats);
    console.log('Round',i,JSON.stringify({...stats,cards:cards.map(c=>c.id)}));
    assert.equal(cards.length,20);
    await p.waitForFunction(({start,id})=>document.querySelectorAll('.tm-moment')[start]?.dataset.result===id,
      {start,id:cards[0].kind+'-'+cards[0].id});
    assert.deepEqual((await state()).slice(start),cards.map(c=>c.kind+'-'+c.id));
    // A shared pin illustration is a fallback asset. Check what was actually
    // rendered, including guide covers, and keep the catalog photo invariant.
    const visibleCovers=await grid.evaluateAll(els=>els.map(el=>el.querySelector('.tm-moment-photo img')?.getAttribute('src')??null));
    if(start)assert.deepEqual(visibleCovers.slice(0,start),earlierCovers);
    earlierCovers=visibleCovers;
    assert.equal(new Set(visibleCovers.filter(Boolean)).size,visibleCovers.filter(Boolean).length);
    for(const [n,card] of cards.entries()){
      if(card.image && !card.image.startsWith('/assets/pins/'))card.catalogImage=card.image;
      card.image=visibleCovers[n+start]??undefined;
    }
    if(inspectPage)await inspectPage({i,items,res,reader,start,grid,stats,rows});
    if(!i)await shot('first');
    for(let k=0;k<cards.length;k++){
      const el=grid.nth(start+k);
      await el.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
      const visible=()=>el.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return !document.hidden && Math.min(r.bottom,innerHeight)-Math.max(0,r.top)>=r.height*.5 &&
          n.contains(document.elementFromPoint(r.left+r.width/2,Math.min(innerHeight-1,Math.max(1,r.top+r.height/2))));
      });
      if(await visible()){
        await wait(1030);
        if(await visible()){seen.add(cards[k].id);stats.seen.push(cards[k].id)}
      }
      served.add(cards[k].id);
    }
    if(i===1){
      const before=await state(),card=grid.nth(37).locator('a').first(),href=await card.getAttribute('href');
      await card.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await wait(350);
      const y=async()=>Math.round((await card.boundingBox()).y);
      const position=await y();await shot('deep');await card.click();await wait(780);
      assert(p.url().includes(href));await p.goBack();await grid.nth(39).waitFor();await wait(850);
      assert.deepEqual(await state(),before);
      log.back={href,shift:Math.abs(await y()-position),focus:await card.evaluate(el=>document.activeElement===el)};
      await shot('back');responses.splice(2);
    }
  }
  const first=log.pages[0],pair=log.pages.slice(0,2).flatMap(r=>r.cards);
  const {editorial}=await import('../../services/api/src/disc/feed.ts');
  log.eligible=editorial({session:seed}).size+rows.length+1;
  assert(first.topics>=4 && first.places>=4 && first.sources===3 && first.maxAuthor<=2 && first.maxPlace<=3 && !first.adjacent.length);
  assert.equal(unique(pair,'catalogImage'),pair.filter(c=>c.catalogImage).length);
  assert.equal(unique(pair,'id'),40);assert.equal(unique(pair,'image'),pair.filter(c=>c.image).length);
  assert(log.pages.every(r=>r.seen.length===20 && r.maxPlace<=3 && r.maxAuthor<=2));
  assert(log.pages.slice(2).every(r=>r.vsAll>=12 && r.vsSeen>=12));
  assert(log.back.shift<=4 && log.back.focus,JSON.stringify(log.back));
  const search=async q=>{
    await p.goto('/explore');
    await p.locator('.tm-explore-search input').fill(q);
    await wait(900);await grid.first().waitFor();
    return state();
  };
  const bread=await search('bánh mì');
  log.bread={before:bread};
  const postId=await create('post',{kind:'status',body:'Bánh mì Hội An cho chuyến đi sớm. Mình ghé lúc 6h, nên hỏi nhân trước khi đặt để có phần chay và xin để riêng rau khi mang theo.',visibility:'public',placeIds:['hoi-an'],mediaIds:[],guideId:null});
  for(const q of ['banh mi','bánh mì']){
    const after=await search(q);log.bread[q]=after;
    console.log('Bread',q,after);assert(after.includes('post-'+postId));
    const match=p.locator('[data-result="place-hoi-an"]');
    if(await match.locator('.tm-mention').count())assert(after.indexOf('post-'+postId)<after.indexOf('place-hoi-an'));
    else assert.equal(await match.locator('a').first().getAttribute('href'),'/places/hoi-an?note=banh-mi');
  }
  await shot('bread');
  // Bánh mì now has a dedicated article. Preserve the former incidental-mention
  // regression with two expressions found only in the body of those articles.
  log.incidental=[];
  for(const q of ['rau','mang theo']){
    const after=await search(q);
    assert(after.includes('post-'+postId));
    assert(after.includes('place-hoi-an'));
    assert(after.indexOf('post-'+postId)<after.indexOf('place-hoi-an'));
    await p.locator('[data-result="place-hoi-an"] .tm-mention').first().waitFor();
    log.incidental.push({q,post:after.indexOf('post-'+postId),mention:after.indexOf('place-hoi-an')});
  }
  await shot('mention');
  await call(writer,'/v1/posts/'+postId,{operationId:key(),baseRevision:0,visibility:'private',body:'Rút khỏi bảng chung'},'PATCH');
  assert(!(await search('banh mi')).includes('post-'+postId));
  log.bread.revoked=true;
}
