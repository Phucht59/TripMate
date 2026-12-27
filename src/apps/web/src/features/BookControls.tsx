import {Globe2,UsersRound,LockKeyhole,Plus,Copy,Trash2,ArrowLeft,ArrowRight,ArrowUpRight,BookOpen} from 'lucide-react';
import type {CardAudience,CardDesign,CardMemory} from '@tripmate/api-contract/journey';
import {useLanguage} from '@/lib/language';
import {layerScale,layerSize,paperSize} from './postcardScene';
import './postcard-book.css';

type VisibilityProps={value:CardAudience;change:(scope:CardAudience)=>void;linked:boolean;source?:string};
export function Visibility({value,change,linked,source}:VisibilityProps){
  const en=useLanguage(s=>s.language==='en');
  const options=([
    ['private',LockKeyhole,en?'Only me':'Riêng tư'],
    ['friends',UsersRound,en?'Friends':'Bạn bè'],
    ['public',Globe2,en?'Public':'Công khai'],
  ] as const);
  return <div className="tm-book-access">
    <strong>{en?'Who can see this card?':'Ai có thể xem bưu thiếp?'}</strong>
    <div>{options.map(([scope,Icon,title])=><button key={scope} type="button" aria-pressed={scope===value}
      onClick={()=>change(scope)}><Icon/>{title}</button>)}</div>
    <small>{value==='private'?(en?'Only you can see the design.':'Chỉ mình bạn thấy thiết kế.'):value==='friends'?
      (en?'People who follow you and whom you follow back.':'Hai bạn phải cùng theo dõi nhau.'):(en?'Visible on your profile, even when signed out.':'Hiện trên hồ sơ, kể cả với khách chưa đăng nhập.')}
      {value!=='private'&&source && <span>{en?'The original check-in limits this audience to ':'Phạm vi còn phụ thuộc vào bài check-in gốc · '}{source}.</span>}
      {linked && <span>{en?'Linked posts and moments keep their own permissions.':'Bài và Khoảnh khắc gắn vào thiếp giữ quyền xem gốc.'}</span>}
    </small>
  </div>;
}
export type PageAction='add'|'copy'|'delete'|'back'|'forward';
export function PageRibbon({index,count,edit,move,act}:{index:number;count:number;edit:boolean;move:(n:number)=>void;act:(command:PageAction)=>void}){
  const en=useLanguage(s=>s.language==='en');
  return <div className="tm-page-ribbon">
    <nav aria-label={en?'Postcard pages':'Các trang bưu thiếp'}>
      <button type="button" aria-pressed={index===0} onClick={()=>move(0)}><BookOpen/>{en?'Cover':'Bìa ngoài'}</button>
      {Array.from({length:count},(_,i)=>
        <button type="button" aria-pressed={index===i+1} key={i}
          aria-label={i===0?(en?'Inside':'Bên trong'):(en?'Page ':'Trang ')+(i+1)}
          onClick={()=>move(i+1)}>{count===1?(en?'Inside':'Bên trong'):String(i+1).padStart(2,'0')}</button>)}
      {edit && count<8 && <button type="button" className="tm-add-sheet" aria-label={en?'Add page':'Thêm trang'} onClick={()=>act('add')}><Plus/></button>}
    </nav>
  </div>;
}
export function SheetOptions({page,index,count,change,act}:{page:CardDesign;index:number;count:number;change:(ratio:number)=>void;act:(command:PageAction)=>void}){
  const en=useLanguage(s=>s.language==='en');
  const ratio=page.ratio??150,{width,height}=paperSize(ratio);
  return <div className="tm-sheet-controls">
    <div><strong>{en?'Page ':'Trang '}{index} / {count}</strong>
      <button type="button" disabled={index<=1} aria-label={en?'Move page earlier':'Chuyển trang về trước'} onClick={()=>act('back')}><ArrowLeft/></button>
      <button type="button" disabled={index===count} aria-label={en?'Move page later':'Chuyển trang ra sau'} onClick={()=>act('forward')}><ArrowRight/></button>
      <button type="button" disabled={count>=8} aria-label={en?'Duplicate page':'Nhân đôi trang'} onClick={()=>act('copy')}><Copy/></button>
      <button type="button" disabled={count===1} aria-label={en?'Delete page':'Xóa trang'} onClick={()=>act('delete')}><Trash2/></button>
    </div>
    <div className="tm-sheet-ratios">{[80,100,150,178].map((r,i)=>
      <button type="button" key={r} aria-pressed={r===ratio} onClick={()=>change(r)}><i style={{aspectRatio:r/100}}/>
        {['4:5','1:1','3:2','16:9'][i]}</button>)}</div>
    <label>{en?'Width':'Độ rộng'}<input type="range" min={65} max={190} value={ratio} onChange={e=>change(+e.target.value)}/>
      <output>{width} × {height}</output></label>
    {count>=8 && <small>{en?'All eight inside pages in use.':'Đã dùng đủ 8 trang bên trong.'}</small>}
  </div>;
}
export function PostLinks({page,memories}:{page:CardDesign;memories:CardMemory[]}){
  const en=useLanguage(s=>s.language==='en');
  const {width,height,fit}=paperSize(page.ratio);
  return <div className="tm-linked-posts">{page.layers.map((l,i)=>{
    if(l.kind!=='memory'||l.source!=='post')return null;
    const post=memories.find(m=>m.source==='post' && m.id===l.id);
    if(!post)return null;
    const {w,h}=layerSize(l),scale=layerScale(l,fit);
    return <a key={i} href={'/posts/'+encodeURIComponent(l.id)} target="_blank" rel="noopener noreferrer"
      aria-label={(en?'Open original post':'Xem bài viết gốc')+' · '+post.text.slice(0,90)}
      style={{left:l.x*100+'%',top:l.y*100+'%',width:w*scale/width*100+'%',height:h*scale/height*100+'%',
        transform:'translate(-50%,-50%) rotate('+l.rotation+'deg)'}}><span><ArrowUpRight size={16}/></span></a>;
  })}</div>;
}
