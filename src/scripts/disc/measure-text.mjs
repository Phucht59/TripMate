// Offline stress sample for ordering cost. No images, user data or Firestore.
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {textSketch,similarText} from '../../services/api/src/disc/text.ts';
import {diversify} from '../../services/api/src/disc/rank.ts';
const seed='disc-k04-intro';
const viewer={version:0,personalized:false,prefer:[],less:[],hidden:[],authors:[]};
function sample(size){
  let n=917;
  const words='mưa đồi rừng sớm chiều xe máy sông hồ Cầu Đất đường mòn bờ biển nhà ga bến tàu buổi sáng ghé quán cà phê đi bộ chợ phố bánh canh ăn trưa khách sạn điểm ngắm vịnh chụp ảnh giá vé cầu thang di chuyển lưu ý xe đạp gió mây thuê tham quan'.split(' ');
  const base=Array.from({length:size/4},()=>Array.from({length:84},()=>{
    n=(n*16807)%2147483647;
    return words[n%words.length];
  }));
  const start=performance.now();
  const items=Array.from({length:size},(_,i)=>{
    const group=Math.floor(i/4);
    const body=base[group].with(15,'chặng'+i).join(' ');
    return {kind:'guide',type:'guide',id:String(i),author:'u'+i,quality:98-group*2,
      topics:['Đi bộ'],createdAt:5,textSketch:textSketch(body)};
  });
  const preparationMs=performance.now()-start;
  const off=items.map(({textSketch,...item})=>item);
  const pairs={related:0,miss:0,unrelated:0,falseHit:0};
  for(let i=0;i<size;i++)for(let j=i+1;j<size;j++){
    const match=similarText(items[i].textSketch,items[j].textSketch);
    if(Math.floor(i/4)===Math.floor(j/4)){pairs.related++;if(!match)pairs.miss++}
    else {pairs.unrelated++;if(match)pairs.falseHit++}
  }
  const rows=[[],[]],adjacent=[];
  for(let i=0;i<33;i++)for(const mode of i%2?[1,0]:[0,1]){
    const t=performance.now();
    const order=diversify(mode?items:off,viewer,seed,10);
    const ms=performance.now()-t;
    if(i>=3)rows[mode].push(ms);
    assert.equal(order.length,size);
    const family=order.slice(0,20).map(x=>Math.floor(Number(x.item.id)/4));
    adjacent[mode]=family.filter((f,i)=>i>0 && family[i-1]===f).length;
  }
  assert(adjacent[1]<adjacent[0]);
  const timing=rows.map(seq=>{
    const sorted=seq.sort((a,b)=>a-b);
    return {medianMs:+((sorted[14]+sorted[15])/2).toFixed(3),p95Ms:+sorted[28].toFixed(3)};
  });
  return {size,pairs,preparationMs:+preparationMs.toFixed(3),rawSketchBytes:items.reduce((v,x)=>v+x.textSketch.length,0),
    without:{adjacent:adjacent[0],...timing[0]},with:{adjacent:adjacent[1],...timing[1]}};
}
console.log(JSON.stringify({seed,synthetic:true,node:process.version,trials:30,samples:[sample(48),sample(80)]},null,2));
