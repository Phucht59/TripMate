import {recordReturn} from '@/lib/returnSignals';
import {useEffect,useRef,useState,type PointerEvent,type CSSProperties} from 'react';
import type {CardLayer,CardDesign,PostcardView,CardMemory,CardAudience} from '@tripmate/api-contract/journey';
import {PencilLine,Copy,BookHeart,RotateCw,Check,ChevronLeft,ChevronRight,Download,ImagePlus,Layers,LockKeyhole,Move,Palette,Redo2,Shuffle,Stamp,Trash2,Type,Undo2} from 'lucide-react';
import {PageRibbon,SheetOptions,PostLinks,Visibility,type PageAction} from './BookControls';
import {Modal} from '@/components/tripmate/Controls';
import {ContentReport} from './ContentReport';
import {api,operationKey,TripMateError} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {CardSurface} from './CardSurface';
import {type CardPlace,inks} from './postcardArt';
import {initialCard,innerCard,paperSize,layerScale,clamp,containsLayer,degrees,layerSize,marks,readPhoto,tones} from './postcardScene';
import {FrameControls,PickMemory,TextStyling,Swatches} from './CardInserts';
import {memoryKey,strokeBox} from './postcardPress';
import './keepsakes.css';

type Point={x:number;y:number};
type Mode='draw'|'memories'|'ink'|'stamps'|'layer';
type Props={place:CardPlace;initial:CardDesign;view?:PostcardView;path?:string;audience?:string;report?:{targetId:string;handle?:string};onRemove?:()=>void;close:()=>void;onSave?:(card:PostcardView)=>void};
const center={x:.5,y:.45,rotation:-7,scale:1};
const stickerNames=['Dấu bưu điện','Ngày ghé','Điểm đến','Máy bay','Trái tim','Ngôi sao'];
const stickerEN=['Postmark','Visit date','Pin','Plane','Heart','Star'];

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const direction=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
export function StampDesk({place,initial,stamp,close,onRemove}:{place:CardPlace;initial?:CardDesign;stamp:PostcardView;close:()=>void;onRemove:()=>void}){
  const en=useLanguage(s=>s.language==='en');
  const dated={...place,day:new Intl.DateTimeFormat('sv-SE').format(stamp.createdAt)};
  const newlyStamped=initialCard(dated,initial?.tone,undefined,en);
  // Keep the handwritten line if present, otherwise personalize it with the actual visit date.
  const suggested=initialCard(place,initial?.tone,undefined,en).layers[1];
  const line=initial?.layers[1];
  if(line?.kind==='text' && suggested.kind==='text' && line.text!==suggested.text)newlyStamped.layers[1]=line;
  return <PostcardStudio place={dated} path={'/v1/postcards/stamp/'+stamp.placeId} view={stamp}
    initial={stamp.design??newlyStamped} close={close} onRemove={onRemove}/>;
}
const clean=(page:CardDesign)=>({...page,layers:page.layers.filter(l=>l.kind!=='text'||l.text.trim())});
type Book=CardDesign[];
type Face=number;
type Step={face:Face;book:Book};

export function PostcardStudio({place,initial,view,path,audience,report,onSave,onRemove,close}:Props){
  const en=useLanguage(s=>s.language==='en');
  const txt=(vi:string,other:string)=>en?other:vi;
  const [baseline]=useState<Book>(()=>[initial,view?.inside??innerCard(place,initial.tone),...view?.pages??[]]);
  const [book,setBook]=useState(baseline);
  const [face,turn]=useState<Face>(0);
  const art=book[face];
  const {width,height,fit}=paperSize(art.ratio);
  const scope:CardAudience=view?.audience??(view?.shared?(audience==='Followers'||audience==='Người theo dõi'?'friends':'public'):'private');
  const [memories,keep]=useState<CardMemory[]>(view?.memories??[]);
  const [pen,colorPen]=useState('#155563');
  const [thickness,sizePen]=useState(9);
  const sketch=useRef<{pointer:number;line:number[];base:CardDesign;merge:boolean}|null>(null);
  const drawingCount=(design:CardDesign)=>design.layers.reduce((n,l)=>l.kind==='drawing'?l.lines.reduce((s,line)=>s+line.length,n):n,0);
  const draw=(next:CardDesign)=>setBook(book.map((p,i)=>i===face?next:p));
  const [visibility,share]=useState<CardAudience>(scope);
  const [active,select]=useState(-1);
  const [mode,open]=useState<Mode>('ink');
  const [confirm,ask]=useState<'discard'|'reset'|'remove'|'page'|null>(null);
  const [busy,wait]=useState(false);
  const [frontReady,done]=useState(false);
  const [insideReady,printed]=useState(false);
  const ready=face===0?frontReady:insideReady;
  const [error,setError]=useState('');
  const [past,remember]=useState<Step[]>([]);
  const [future,redo]=useState<Step[]>([]);
  const [preview,show]=useState(!!view);
  const input=useRef<HTMLInputElement>(null);
  const front=useRef<HTMLCanvasElement>(null);
  const inside=useRef<HTMLCanvasElement>(null);
  const canvas=face===0?front:inside;
  const points=useRef(new Map<number,Point>());
  const drag=useRef<{from:Point;index:number;base:CardDesign;distance:number;angle:number;handle:boolean}|null>(null);
  const retry=useRef<{art:Book|null;visibility:CardAudience;id:string}|null>(null);
  const editable=!view || view.editable;
  const changed=book.length!==baseline.length||book.some((p,i)=>p!==baseline[i])||visibility!==scope;
  const reading=!editable||preview;
  const swipe=useRef<{x:number;y:number}|null>(null);
  const table=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const root=table.current;
    if(!root)return;
    const nav=root.querySelector<HTMLElement>('.tm-page-ribbon nav');
    const button=nav?.querySelector<HTMLElement>('[aria-pressed=true]');
    if(nav&&button)nav.scrollLeft=button.offsetLeft-nav.clientWidth/2+button.offsetWidth/2;
    const dialog=root.closest('.tm-dialog-body');
    if(dialog)dialog.scrollTop=0;
  },[face,reading]);
  const item=art.layers[active];
  const links=book.reduce((n,page)=>n+page.layers.filter(layer=>layer.kind==='memory').length,0);
  const pictures=art.layers.filter(l=>l.kind==='memory'||l.kind==='photo');
  const source=item?.kind==='memory'?memories.find(m=>memoryKey(m)===memoryKey(item)):undefined;
  const box=item && layerSize(item);
  const zoom=item?layerScale(item,fit):1;
  const tooMany=art.layers.length>=14;
  const canPhoto=!tooMany && art.layers.filter(l=>l.kind==='photo').length<3;
  function edit(next:CardDesign,base=art){
    remember(p=>p.concat({face,book:book.map((p,i)=>i===face?base:p)}).slice(-40));redo([]);draw(next);setError('');
  }
  function changeLayer(patch:Partial<CardLayer>){
    edit({...art,layers:art.layers.map((l,i)=>i===active?{...l,...patch} as CardLayer:l)});
  }
  function switchTo(index:number){
    select(index);open(index<0?'ink':'layer');
  }
  function add(layer:CardLayer){
    if(tooMany)return;
    edit({...art,layers:[...art.layers,layer]});switchTo(art.layers.length);
  }
  function reorder(delta:number){
    const layers=[...art.layers];layers.splice(active,1);layers.splice(active+delta,0,item);
    edit({...art,layers});select(active+delta);
  }
  function arrange(){
    const count=pictures.length;
    const columns=count<=3?count:Math.ceil(Math.sqrt(count*1.4));
    const rows=Math.ceil(count/columns);
    const scale=clamp(Math.min(2.32/columns,1.02/rows),.3,1.04);
    let i=0;
    edit({...art,layers:art.layers.map(l=>{
      if(l.kind!=='photo'&&l.kind!=='memory')return l;
      const index=i++,row=Math.floor(index/columns),n=Math.min(count-row*columns,columns);
      return {...l,scale,x:.5+((index%columns)-(n-1)/2)*(.81/columns),
        y:.482+(row-(rows-1)/2)*(.582/rows)+(index%2?.021:-.021),rotation:(index%2?1:-1)*(count>4?2:6)};
    })});
    switchTo(-1);
  }
  function rewind(forward:boolean){
    const list=forward?future:past;
    if(list.length===0)return;
    const step=list[list.length-1];
    turn(step.face);setBook(step.book);switchTo(-1);
    if(forward){remember([...past,{book,face}]);redo(list.slice(0,-1))}
    else{redo([...future,{book,face}]);remember(list.slice(0,-1))}
  }
  function flip(side:Face){
    if(drag.current || sketch.current || busy)return;
    switchTo(-1);turn(side);
  }
  function pageAction(command:PageAction,confirmed=false){
    if(busy || reading || (face===0 && command!=='add'))return;
    const next=book.slice();
    let index=face;
    if(command==='delete'){
      if(book.length<=2)return;
      if(!confirmed){ask('page');return}
      next.splice(face,1);index=Math.min(face,next.length-1);
    }else if(command==='copy'||command==='add'){
      if(book.length>=9)return;
      index=command==='copy'?face+1:book.length;
      const blank:CardDesign={version:1,variation:0,layout:'letter',tone:art.tone,layers:[],ratio:art.ratio??150};
      next.splice(index,0,command==='copy'?art:blank);
    }else{
      index=face+(command==='back'?-1:1);
      if(index<1||index>=book.length)return;
      next.splice(face,1);next.splice(index,0,art);
    }
    remember(p=>p.concat({face,book}).slice(-40));redo([]);setBook(next);flip(index);ask(null);setError('');
  }
  function inkLine(point:Point){
    const sketching=sketch.current;if(!sketching)return;
    const {base,line,merge}=sketching;
    if(drawingCount(base)+line.length>=4000)return;
    const x=Math.round(clamp(point.x,0,width)),y=Math.round(clamp(point.y,0,height));
    if(line.length&&Math.hypot(x-line.at(-2)!,y-line.at(-1)!)<4)return;
    line.push(x,y);
    const prev=base.layers.at(-1);
    const lines=merge&&prev?.kind==='drawing'?[...prev.lines,line]:[line];
    const {cx,cy}=strokeBox(lines);
    draw({...base,layers:[...base.layers.slice(0,merge?-1:base.layers.length),{kind:'drawing',x:cx/width,y:cy/height,
      rotation:0,scale:1,color:pen,thickness,lines}]});
  }
  function position(e:PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*width/rect.width,y:(e.clientY-rect.top)*height/rect.height};
  }
  function start(e:PointerEvent<HTMLDivElement>){
    if(reading && e.isPrimary && e.pointerType!=='mouse'){swipe.current={x:e.clientX,y:e.clientY};return}
    if(reading || busy || points.current.size>=2 || e.button!==0)return;
    const point=position(e);
    if(mode==='draw'){
      if(sketch.current)return;
      const prev=art.layers.at(-1);
      const merge=prev?.kind==='drawing' && prev.color===pen && prev.thickness===thickness && prev.lines.length<512 &&
        !prev.rotation && prev.scale===1 && Math.abs(strokeBox(prev.lines).cx-prev.x*width)<.01 && Math.abs(strokeBox(prev.lines).cy-prev.y*height)<.01;
      if((!merge&&tooMany)||drawingCount(art)>=4000){setError(txt('Hết chỗ vẽ trên mặt này. Hãy xóa bớt nét hoặc lớp.','Remove a stroke or layer to make room.'));return}
      e.currentTarget.setPointerCapture(e.pointerId);sketch.current={pointer:e.pointerId,line:[],base:art,merge};
      inkLine(point);return;
    }
    const handle=(e.target as Element).closest('[data-transform]')!==null;
    const hit=item && containsLayer(item,point,art.ratio)?active:art.layers.map(layer=>containsLayer(layer,point,art.ratio)).lastIndexOf(true);
    const index=drag.current?.index??(handle?active:hit);
    if(index===-1){switchTo(-1);return}
    e.currentTarget.setPointerCapture(e.pointerId);
    points.current.set(e.pointerId,point);
    if(!drag.current)switchTo(index);
    const [first,second]=Array.from(points.current.values()),layer=art.layers[index];
    const anchor=handle ? {x:layer.x*width,y:layer.y*height} : first;
    drag.current={index,base:art,from:second?midpoint(first,second):anchor,handle,
      distance:Math.max(12,distance(anchor,second??point)),angle:direction(anchor,second??point)};
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(sketch.current?.pointer===e.pointerId){inkLine(position(e));return}
    const gesture=drag.current;
    if(!gesture || !points.current.has(e.pointerId))return;
    points.current.set(e.pointerId,position(e));
    const [p,q]=Array.from(points.current.values()),origin=gesture.from;
    const at=q?midpoint(p,q):p;
    if(!q && !gesture.handle && distance(at,origin)<3)return;
    const layer=gesture.base.layers[gesture.index],a=gesture.handle?origin:p,b=q??p;
    const transformed={...layer,
      x:gesture.handle?layer.x:clamp(layer.x+(at.x-origin.x)/width,0,1),
      y:gesture.handle?layer.y:clamp(layer.y+(at.y-origin.y)/height,0,1),
      ...(q||gesture.handle?{rotation:degrees(layer.rotation+direction(a,b)-gesture.angle),
        scale:clamp(layer.scale*distance(a,b)/gesture.distance,.3,3)}:{})};
    draw({...gesture.base,layers:gesture.base.layers.map((l,i)=>i===gesture.index?transformed:l)});
  }
  function end(e:PointerEvent<HTMLDivElement>){
    if(reading && swipe.current){
      const dx=e.clientX-swipe.current.x,dy=e.clientY-swipe.current.y;
      swipe.current=null;
      if(e.type==='pointerup' && Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5){
        flip(clamp(face+(dx<0?1:-1),0,book.length-1));
      }
      return;
    }
    if(sketch.current){
      if(sketch.current.pointer===e.pointerId){edit(art,sketch.current.base);sketch.current=null}
      return;
    }
    if(drag.current && drag.current.base!==art)edit(art,drag.current.base);
    drag.current=null;points.current.clear();
  }
  function download(){
    const el=canvas.current;
    if(!el || !ready)return;
    try{
      const link=document.createElement('a');link.download='TripMate-'+place.placeId+(face===0?'':'-page-'+face)+'.png';
      link.href=el.toDataURL('image/png');link.click();
    }catch{setError(txt('Không tải được ảnh. Hãy thử lại.','Could not save this image.'))}
  }
  async function remove(){
    if(!view?.editable || !onRemove || busy)return;
    ask(null);wait(true);
    try{
      await api('/v1/check-ins/'+place.placeId+'?expected='+encodeURIComponent(view.revision),{method:'DELETE'});
      onRemove();close();
    }catch{setError(txt('Chưa gỡ được dấu. Mở lại bưu thiếp để thử lại.','Could not remove this check-in. Reopen and try again.'))}
    finally{wait(false)}
  }
  async function save(reset=false){
    if(!path || !view?.editable || busy)return;
    const design=reset?null:clean(book[0]);
    if(!retry.current || retry.current.art!==(reset?null:book) || retry.current.visibility!==visibility){
      retry.current={art:reset?null:book,visibility,id:operationKey()};
    }
    wait(true);setError('');ask(null);
    try{
      const result=await api<PostcardView>(path+(book.length>2?'?book=1':''),{method:'POST',body:{placeId:place.placeId,operationId:retry.current.id,
        expected:view.revision,shared:!reset && visibility!=='private',audience:reset?'private':visibility,design,inside:reset?null:clean(book[1]),pages:reset?[]:book.slice(2).map(clean)}});
      recordReturn('postcard');
      onSave?.(result);close();
    }catch(e){
      setError(e instanceof TripMateError && e.status===413 ? txt('Tệp quá lớn. Thử bớt một ảnh hoặc dùng ảnh nhỏ hơn.','File too large. Try fewer or smaller images.') : e instanceof TripMateError && e.code==='media-format' ? txt('Ảnh chưa đúng định dạng. Hãy thay ảnh khác.','This photo could not be saved. Replace the photo.') : e instanceof TripMateError && e.status===422?txt('Kiểm tra ảnh và gỡ kỷ niệm không còn khả dụng trước khi lưu.','Check your images and remove unavailable memories before saving.') : e instanceof TripMateError && e.status===409
        ?txt('Bản lưu đã thay đổi. Hãy tải ảnh này trước khi mở lại bưu thiếp.','This card changed elsewhere. Export your design before reopening.')
        :txt('Chưa lưu được. Kiểm tra kết nối hoặc tải ảnh để giữ bản này.','Could not save. Retry or export your design.'));
    }finally{wait(false)}
  }
  async function photo(file:File){
    wait(true);setError('');
    const slot=art.layers.filter(l=>l.kind==='photo').length;
    try{add({kind:'photo',...center,x:[.265,.716,.49][slot],y:[.33,.32,.49][slot],
      rotation:[-8,9,-2][slot],frame:'instant',image:await readPhoto(file)})}
    catch{setError(txt('Không đọc được ảnh. Chọn ảnh khác dưới 20 MB.','Choose a supported image under 20 MB.'))}
    finally{wait(false)}
  }
  const name=(l:CardLayer)=>l.kind==='text'?l.text||txt('Chữ','Text'):l.kind==='photo'?txt('Ảnh','Photo'):l.kind==='drawing'?txt('Nét vẽ','Drawing'):l.kind==='memory'?(l.source==='post'?txt('Bài viết','Post'):txt('Khoảnh khắc','Moment')):(en?stickerEN:stickerNames)[marks.indexOf(l.mark)];
  const exit=()=>{if(busy)return;if(confirm)ask(null);else if(changed)ask('discard');else close()};
  const reviewAudience=visibility!=='private' && changed && !preview;
  const saveLabel=reviewAudience?txt('Xem lại','Review'):txt('Lưu','Save');
  return <Modal wide title={txt('Bưu thiếp','Postcard')} className="tm-card-room" close={exit} busy={busy}
    onKeyDown={e=>{
      if(!reading || e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();flip(clamp(face+(e.key==='ArrowLeft'?-1:1),0,book.length-1));
    }}
    headerAction={<div className="tm-room-actions">
      {report && <ContentReport target={{type:'postcard',...report}}/>}
      {!reading && <><button type="button" aria-label={txt('Hoàn tác','Undo')} disabled={busy||!past.length} onClick={()=>rewind(false)}><Undo2/></button>
        <button type="button" aria-label={txt('Làm lại','Redo')} disabled={busy||!future.length} onClick={()=>rewind(true)}><Redo2/></button></>}
      <button type="button" aria-label={txt('Tải bưu thiếp','Download postcard')} disabled={!ready||busy} onClick={download}><Download/></button>
      {view?.editable && (!reading||changed) && <button type="button" className="tm-room-save" disabled={!ready||busy} onClick={()=>{if(reviewAudience){show(true);switchTo(-1)}else void save()}}>{busy?'…':saveLabel}</button>}
    </div>}>
    {preview && changed && visibility!=='private' && <small role="status" className="tm-print-sharing">{visibility==='public'?txt('Công khai','Public'):txt('Bạn bè','Friends')} · {txt('Kiểm tra các mặt trước khi lưu','Review all pages before saving')}</small>}
    <div className="tm-room-space" data-view={!editable||preview} data-stamp={!!onRemove}>
      <div className="tm-print-table" ref={table}>
        <PageRibbon index={face} count={book.length-1} edit={!reading} move={flip} act={pageAction}/>
        <div className="tm-print-canvas" data-face={face===0?'front':'inside'} data-draw={mode==='draw'} data-edit={!reading}
          style={{aspectRatio:width+'/'+height,'--paper-ratio':width/height} as CSSProperties}
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={e=>{if(points.current.has(e.pointerId)||sketch.current?.pointer===e.pointerId)end(e)}}>
          <div className="tm-fold">
            <div aria-hidden={face!==0}><CardSurface place={place} art={book[0]} canvas={front} ready={done} memories={memories}/></div>
            <div aria-hidden={face===0}><CardSurface key={face||1} place={place} art={book[face||1]} canvas={inside} ready={printed} memories={memories}/></div>
          </div>
          {(!editable||preview) && <button type="button" className="tm-turn-card" aria-label={txt('Lật bưu thiếp','Turn postcard')} onClick={()=>flip((face+1)%book.length)}/>}
          {reading && <PostLinks page={art} memories={memories}/>}
          {editable && !preview && box && <div className="tm-print-bounds" aria-hidden="true" style={{
            left:item.x*100+'%',top:item.y*100+'%',width:box.w*zoom*100/width+'%',height:box.h*zoom*100/height+'%',
            transform:'translate(-50%,-50%) rotate('+item.rotation+'deg)'}}>
            <i data-transform=""><Move size={13}/></i></div>}
        </div>
        <div className="tm-print-caption">
          {face>0 && <button type="button" aria-label={txt('Trang trước','Previous page')} onClick={()=>flip(face-1)}><ChevronLeft/></button>}
          <button type="button" onClick={()=>flip((face+1)%book.length)}>{face>0&&face<book.length-1?<ChevronRight/>:<RotateCw/>}
            {face===0?txt('Mở bưu thiếp','Open postcard'):face===book.length-1?txt('Khép lại','Close card'):txt('Trang sau','Next page')}</button>
          <span>{place.name}</span>
          {editable && <button type="button" aria-pressed={preview} onClick={()=>{show(!preview);if(!preview)switchTo(-1)}}>{preview?txt('Chỉnh sửa','Edit'):txt('Xem trước','Preview')}</button>}
        </div>
      </div>
      {editable && !preview && <fieldset disabled={busy} className="tm-print-tools">
        {view && <Visibility value={visibility} change={share} linked={links>0} source={path?.includes('/post/')?audience??txt('Riêng tư','Private'):undefined}/>}
        <div className="tm-print-row tm-tool-modes" onClick={()=>show(false)}>
          <button type="button" aria-pressed={mode==='ink'} onClick={()=>switchTo(-1)}><Palette/>{txt('Nền','Paper')}</button>
          <button type="button" disabled={tooMany} onClick={()=>add({...center,x:.49,y:face>0&&pictures.length ? .829 : .51,kind:'text',color:'#172839',text:txt('Nhớ nơi này','Wish you were here'),label:true,font:'pen'})}><Type/>{txt('Chữ','Text')}</button>
          <button type="button" disabled={!canPhoto} onClick={()=>input.current?.click()}><ImagePlus/>{txt('Ảnh','Photo')}</button>
          <button type="button" aria-pressed={mode==='stamps'} disabled={tooMany} onClick={()=>{select(-1);open('stamps')}}><Stamp/>{txt('Dấu','Stamp')}</button>
          <button type="button" aria-pressed={mode==='draw'} onClick={()=>{select(-1);open('draw')}}><PencilLine/>{txt('Vẽ','Draw')}</button>
          {view && <button type="button" aria-pressed={mode==='memories'} disabled={tooMany||links>=28} onClick={()=>{select(-1);open('memories')}}><BookHeart/>{txt('Đã đăng','Library')}</button>}
          <input ref={input} type="file" hidden accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void photo(file)}}/>
        </div>
        {pictures.length>1 && (mode==='ink'||item?.kind==='memory'||item?.kind==='photo') &&
          <button className="tm-paper-arrange" type="button" onClick={arrange}><Layers/>{txt('Xếp ảnh tự động','Arrange photos')}</button>}
        {links>=28 && <small>{txt('Đã gắn đủ 28 kỷ niệm.','All 28 links are in use.')}</small>}
        {mode==='memories' && <PickMemory pick={m=>{
          keep(rows=>[m,...rows.filter(r=>memoryKey(r)!==memoryKey(m))]);
          add({...center,kind:'memory',frame:'instant',source:m.source,id:m.id,x:[.305,.685,.51][pictures.length%3],y:.485,rotation:pictures.length%2?7:-6,scale:1});
        }}/>}
        {mode==='draw' && <div className="tm-print-block">
          <p>{txt('Viết hoặc ký trực tiếp lên giấy. Chọn Xong để kéo, xoay hay đổi cỡ cả nét vẽ.','Sign or sketch on the card. Finish to move, turn or resize your strokes.')}</p>
          <Swatches color={pen} apply={colorPen}/>
          <label>{txt('Nét','Nib')}<input type="range" min={1} max={32} value={thickness} onChange={e=>sizePen(+e.target.value)}/><output>{thickness}</output></label>
          <button type="button" onClick={()=>switchTo(art.layers.at(-1)?.kind==='drawing'?art.layers.length-1:-1)}><Check/>{txt('Xong','Done')}</button>
        </div>}
        {mode==='ink' && <div className="tm-print-block">
          {face>0 && <SheetOptions page={art} index={face} count={book.length-1} change={ratio=>edit({...art,ratio})} act={pageAction}/>}
          {view && <button type="button" className="tm-source-book" disabled={tooMany||links>=28} onClick={()=>{select(-1);open('memories')}}><BookHeart/>{txt('Gắn bài viết hoặc Khoảnh khắc','Attach a post or moment')}<ChevronRight/></button>}
          {face>0 && !art.layers.some(l=>l.kind==='memory'||l.kind==='drawing'||l.kind==='photo') &&
            <button type="button" className="tm-sign-letter" disabled={tooMany} onClick={()=>add({...center,kind:'text',text:txt('Mình vẫn nhớ…','I still remember…'),font:'pen',color:inks[art.tone][6],label:false})}>
              {txt('Viết một lời nhắn','Write a note')} ↗</button>}
          <div className="tm-print-row tm-choices tm-stock">
            {(['travel','letter','plain','print','bleed','paper'] as const).map((value,i)=><button type="button" key={value}
              disabled={value==='bleed'&&(!place.photo||place.photo.startsWith('/assets/pins/'))} aria-pressed={art.layout===value} onClick={()=>edit({...art,layout:value})}>
              <i data-stock={value}/>{(en?['Journey','Air mail','Blank','Illustration','Photo print','Dots']:['Du ký','Thư tay','Trơn','Tranh vẽ','Ảnh in','Chấm bi'])[i]}</button>)}
          </div>
          <div className="tm-print-row tm-inks">{tones.map((tone,i)=><button type="button" key={tone}
            aria-label={(en?['Amber','Lagoon','Dusk','Rose','Forest']:['Nắng','Biển','Đêm','Hồng','Rừng'])[i]}
            aria-pressed={art.tone===i} onClick={()=>edit({...art,tone:i})}><i style={{background:'linear-gradient(140deg,'+inks[i][0]+' 47%,'+tone+' 48%)'}}/></button>)}
            <button type="button" disabled={art.layout==='plain'||art.layout==='paper'} className="tm-reprint" aria-label={txt('Đổi nét vẽ','Vary illustration')}
             onClick={()=>edit({...art,variation:(art.variation+1)%10000})}><Shuffle/></button></div>
          {art.layout==='bleed' && place.photoCredit && <a className="tm-art-source" href={place.photoCredit.url}
            target="_blank" rel="noreferrer">{txt('Ảnh gốc','Original photo')} · {place.photoCredit.author} · {place.photoCredit.license} ↗</a>}
          <p>{txt('Chạm để sửa từng chi tiết. Kéo để di chuyển, dùng hai ngón tay để xoay và đổi cỡ.','Tap a layer to edit. Drag to move, pinch and twist to resize and turn.')}</p>
        </div>}
        {mode==='stamps' && <div className="tm-press-marks">
          {marks.map((mark,i)=><button type="button" key={mark} onClick={()=>add({...center,x:.825,y:.23,kind:'stamp',mark})}>
            <span aria-hidden="true">{['◎','№','◉','✈︎','♥','★'][i]}</span>{(en?stickerEN:stickerNames)[i]}</button>)}
        </div>}
        {mode==='layer' && item && <div className="tm-print-block">
          {item.kind==='text' && <div className="tm-letter-proof" style={{fontStyle:item.font==='pen'?'italic':'normal'}}>{item.text}</div>}
          {item.kind==='text' && <TextStyling item={item} patch={changeLayer}/>}
          {(item.kind==='text'||item.kind==='drawing') && <Swatches color={item.color} apply={color=>changeLayer({color})}/>}
          {item.kind==='drawing' && <label>{txt('Nét','Nib')}<input type="range" min={1} max={32} value={item.thickness} onChange={e=>changeLayer({thickness:+e.target.value})}/><output>{item.thickness}</output></label>}
          {item.kind==='memory'&&!source && <p role="status">{txt('Bản gốc không còn. Gỡ lớp này để lưu.','The original is unavailable. Remove this layer before saving.')}</p>}
          {(item.kind==='photo'||item.kind==='memory') && <FrameControls key={active} item={item} patch={changeLayer} hasPhoto={item.kind==='photo'||!!source?.image}/>}
          <label>{txt('Xoay','Turn')}<input type="range" min={-180} max={180} value={Math.round(item.rotation)} onChange={e=>changeLayer({rotation:+e.target.value})}/><output>{Math.round(item.rotation)}°</output></label>
          <label>{txt('Cỡ','Size')}<input type="range" min={30} max={300} value={Math.round(item.scale*100)} onChange={e=>changeLayer({scale:+e.target.value/100})}/><output>{Math.round(item.scale*100)}%</output></label>
          <div className="tm-print-row tm-layer-actions">
            <button type="button" disabled={active===0} onClick={()=>reorder(-1)}><ChevronLeft/>{txt('Lùi','Back')}</button>
            <button type="button" disabled={active===art.layers.length-1} onClick={()=>reorder(1)}>{txt('Lên','Front')}<ChevronRight/></button>
            {item.kind!=='drawing' && <button type="button" disabled={tooMany||item.kind==='photo'&&!canPhoto}
              aria-label={txt('Nhân đôi','Duplicate')} onClick={()=>add({...item,x:item.x>.9?item.x-.1:item.x+.06,y:item.y>.86?item.y-.1:item.y+.07})}><Copy/></button>}
            <button type="button" aria-label={txt('Xóa lớp','Delete layer')} onClick={()=>{edit({...art,layers:art.layers.filter((_,i)=>i!==active)});switchTo(-1)}}><Trash2/></button>
            <button type="button" aria-label={txt('Xong','Done')} onClick={()=>switchTo(-1)}><Check/></button>
          </div>
        </div>}
        {!!art.layers.length && <div className="tm-print-layers" role="group" aria-label={txt('Các lớp','Layers')}>
          <Layers size={16} aria-hidden/>{art.layers.map((layer,i)=><button type="button" key={i} aria-pressed={i===active}
            onKeyDown={e=>{
              if(i!==active || !e.key.startsWith('Arrow'))return;
              const step=e.shiftKey ? .05 : .01;
              e.preventDefault();
              changeLayer({x:clamp(item.x+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),0,1),
                y:clamp(item.y+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0),0,1)});
            }} onClick={()=>{show(false);switchTo(i)}}>{name(layer)}</button>)}
        </div>}
        {(!canPhoto || tooMany) && <small>{tooMany?txt('Tối đa 14 lớp.','Up to 14 layers.'):txt('Tối đa 3 ảnh.','Up to three photos.')}</small>}
        {!view && <p className="tm-print-private"><LockKeyhole size={15}/>{txt('Tải từng trang về máy. Đăng nhập và check-in để lưu vào hồ sơ.','Download individual pages. Sign in and check in to save your book.')}</p>}
        {onRemove && <button className="tm-return-print" type="button" onClick={()=>ask('remove')}>{txt('Gỡ check-in','Remove check-in')}</button>}
        {!!view?.design && <button className="tm-return-print" type="button" onClick={()=>ask('reset')}>{txt('Xóa bản thiết kế','Remove my design')}</button>}
      </fieldset>}
    </div>
    {error && <div role="alert" className="tm-print-warning">{error}</div>}
    {confirm && <Modal alert className="tm-postal-decision" title={confirm==='page'?txt('Xóa trang này?','Delete this page?'):confirm==='remove'?txt('Gỡ check-in?','Remove check-in?'):confirm==='reset'?txt('Xóa bản thiết kế đã lưu?','Delete saved design?'):txt('Bỏ thay đổi?','Discard changes?')}
      close={()=>ask(null)} footer={<><button type="button" className="tm-button" onClick={()=>ask(null)}>{txt('Chỉnh tiếp','Keep editing')}</button>
        <button type="button" className="tm-button tm-destructive" onClick={()=>confirm==='page'?pageAction('delete',true):confirm==='remove'?void remove():confirm==='reset'?void save(true):close()}>{confirm==='page'?txt('Xóa trang','Delete page'):confirm==='remove'?txt('Gỡ bưu thiếp','Remove postcard'):confirm==='reset'?txt('Xóa thiết kế','Remove design'):txt('Bỏ thay đổi','Discard')}</button></>}>
      <div className="tm-decision-print"><CardSurface place={place} art={art} memories={memories} small/><strong>{place.name}</strong></div>
      <p>{confirm==='page'?txt('Bạn có thể hoàn tác trước khi lưu.','You can undo this before saving.'):confirm==='remove'?txt('Thao tác này gỡ dấu check-in và mọi trang khỏi hồ sơ. Bài viết và Khoảnh khắc gốc vẫn được giữ.','This removes this check-in and all pages from your profile. Original posts and moments are kept.'):confirm==='reset'?txt('Ảnh và chữ đã lưu sẽ bị gỡ. Dấu check-in vẫn còn.','This removes the design and keeps your check-in.'):txt('Các thay đổi chưa lưu sẽ mất.','Unsaved changes will be lost.')}</p>
    </Modal>}
  </Modal>;
}
