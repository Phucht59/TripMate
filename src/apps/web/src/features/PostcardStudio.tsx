import {useRef,useState,type PointerEvent} from 'react';
import type {CardLayer,CardDesign,PostcardView} from '@tripmate/api-contract/journey';
import {Check,ChevronLeft,ChevronRight,Download,ImagePlus,Layers,LockKeyhole,Move,Palette,Redo2,Shuffle,Stamp,Trash2,Type,Undo2} from 'lucide-react';
import {Modal} from '@/components/tripmate/Controls';
import {api,operationKey,TripMateError} from '@/lib/api';
import {useLanguage} from '@/lib/language';
import {CardSurface} from './CardSurface';
import {type CardPlace,inks} from './postcardArt';
import {clamp,containsLayer,degrees,layerSize,marks,readPhoto,tones} from './postcardScene';
import './keepsakes.css';

type Point={x:number;y:number};
type Mode='ink'|'stamps'|'layer';
type Props={place:CardPlace;initial:CardDesign;view?:PostcardView;path?:string;audience?:string;close:()=>void;onSave?:(card:PostcardView)=>void};
const center={x:.5,y:.45,rotation:-7,scale:1};
const stickerNames=['Dấu bưu điện','Ngày ghé','Điểm đến','Máy bay','Trái tim','Ngôi sao'];
const stickerEN=['Postmark','Visit date','Pin','Plane','Heart','Star'];
const colors=['#172839','#ffffff','#a43c29','#155563','#5c3067','#ffe388'];
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const direction=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
export function PostcardStudio({place,initial,view,path,audience,onSave,close}:Props){
  const en=useLanguage(s=>s.language==='en');
  const txt=(vi:string,other:string)=>en?other:vi;
  const [baseline]=useState(initial);
  const [art,draw]=useState(baseline);
  const [shared,share]=useState(!!view?.shared);
  const [active,select]=useState(-1);
  const [mode,open]=useState<Mode>('ink');
  const [confirm,ask]=useState<'discard'|'reset'|null>(null);
  const [busy,wait]=useState(false);
  const [ready,done]=useState(false);
  const [error,report]=useState('');
  const [past,remember]=useState<CardDesign[]>([]);
  const [future,redo]=useState<CardDesign[]>([]);
  const [preview,show]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const points=useRef(new Map<number,Point>());
  const drag=useRef<{from:Point;index:number;base:CardDesign;distance:number;angle:number;handle:boolean}|null>(null);
  const retry=useRef<{art:CardDesign|null;shared:boolean;id:string}|null>(null);
  const editable=!view || view.editable;
  const changed=art!==baseline || shared!==!!view?.shared;
  const item=art.layers[active];
  const box=item && layerSize(item);
  const tooMany=art.layers.length>=14;
  const canPhoto=!tooMany && art.layers.filter(l=>l.kind==='photo').length<3;
  function edit(next:CardDesign,base=art){
    remember(p=>p.concat(base).slice(-28));redo([]);draw(next);report('');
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
  function rewind(forward:boolean){
    const list=forward?future:past;
    if(list.length===0)return;
    draw(list[list.length-1]);switchTo(-1);
    if(forward){remember([...past,art]);redo(list.slice(0,-1))}
    else{redo([...future,art]);remember(list.slice(0,-1))}
  }
  function position(e:PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*1500/rect.width,y:(e.clientY-rect.top)*1000/rect.height};
  }
  function start(e:PointerEvent<HTMLDivElement>){
    if(!editable || busy || preview || points.current.size>=2 || e.button!==0)return;
    const point=position(e);
    const handle=(e.target as Element).closest('[data-transform]')!==null;
    const hit=item && containsLayer(item,point)?active:art.layers.map(layer=>containsLayer(layer,point)).lastIndexOf(true);
    const index=drag.current?.index??(handle?active:hit);
    if(index===-1){switchTo(-1);return}
    e.currentTarget.setPointerCapture(e.pointerId);
    points.current.set(e.pointerId,point);
    if(!drag.current)switchTo(index);
    const [first,second]=Array.from(points.current.values()),layer=art.layers[index];
    const anchor=handle ? {x:layer.x*1500,y:layer.y*1000} : first;
    drag.current={index,base:art,from:second?midpoint(first,second):anchor,handle,
      distance:Math.max(12,distance(anchor,second??point)),angle:direction(anchor,second??point)};
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const gesture=drag.current;
    if(!gesture || !points.current.has(e.pointerId))return;
    points.current.set(e.pointerId,position(e));
    const [p,q]=Array.from(points.current.values()),origin=gesture.from;
    const at=q?midpoint(p,q):p;
    if(!q && !gesture.handle && distance(at,origin)<3)return;
    const layer=gesture.base.layers[gesture.index],a=gesture.handle?origin:p,b=q??p;
    const transformed={...layer,
      x:gesture.handle?layer.x:clamp(layer.x+(at.x-origin.x)/1500,0,1),
      y:gesture.handle?layer.y:clamp(layer.y+(at.y-origin.y)/1000,0,1),
      ...(q||gesture.handle?{rotation:degrees(layer.rotation+direction(a,b)-gesture.angle),
        scale:clamp(layer.scale*distance(a,b)/gesture.distance,.3,3)}:{})};
    draw({...gesture.base,layers:gesture.base.layers.map((l,i)=>i===gesture.index?transformed:l)});
  }
  function end(){
    if(drag.current && drag.current.base!==art)edit(art,drag.current.base);
    drag.current=null;points.current.clear();
  }
  function download(){
    const el=canvas.current;
    if(!el || !ready)return;
    try{
      const link=document.createElement('a');link.download='TripMate-'+place.placeId+'.png';
      link.href=el.toDataURL('image/png');link.click();
    }catch{report(txt('Không tải được ảnh. Hãy thử lại.','Could not save this image.'))}
  }
  async function save(reset=false){
    if(!path || !view?.editable || busy)return;
    const design=reset?null:{...art,layers:art.layers.filter(l=>l.kind!=='text'||l.text.trim())};
    if(!retry.current || retry.current.art!==(reset?null:art) || retry.current.shared!==shared){
      retry.current={art:reset?null:art,shared,id:operationKey()};
    }
    wait(true);report('');ask(null);
    try{
      const result=await api<PostcardView>(path,{method:'POST',body:{placeId:place.placeId,operationId:retry.current.id,
        expected:view.revision,shared:!reset && shared,design}});
      onSave?.(result);close();
    }catch(e){
      report(e instanceof TripMateError && e.code==='media-format' ? txt('Ảnh chưa đúng định dạng. Hãy thay ảnh khác.','This photo could not be saved. Replace the photo.') : e instanceof TripMateError && e.status===409
        ?txt('Bản lưu đã thay đổi. Hãy tải ảnh này trước khi mở lại bưu thiếp.','This card changed elsewhere. Export your design before reopening.')
        :txt('Chưa lưu được. Kiểm tra kết nối hoặc tải ảnh để giữ bản này.','Could not save. Retry or export your design.'));
    }finally{wait(false)}
  }
  async function photo(file:File){
    wait(true);report('');
    const slot=art.layers.filter(l=>l.kind==='photo').length;
    try{add({kind:'photo',...center,x:[.265,.716,.49][slot],y:[.33,.32,.49][slot],
      rotation:[-8,9,-2][slot],frame:'instant',image:await readPhoto(file)})}
    catch{report(txt('Không đọc được ảnh. Chọn ảnh khác dưới 20 MB.','Choose a supported image under 20 MB.'))}
    finally{wait(false)}
  }
  const name=(l:CardLayer)=>l.kind==='text'?l.text||txt('Chữ','Text'):l.kind==='photo'?txt('Ảnh','Photo'):(en?stickerEN:stickerNames)[marks.indexOf(l.mark)];
  const exit=()=>{if(busy)return;if(confirm)ask(null);else if(changed)ask('discard');else close()};
  const saveLabel=txt('Lưu','Save');
  return <Modal wide title={txt('Bưu thiếp','Postcard')} className="tm-card-room" close={exit} busy={busy}
    headerAction={<div className="tm-room-actions">
      {editable && <><button type="button" aria-label={txt('Hoàn tác','Undo')} disabled={busy||!past.length} onClick={()=>rewind(false)}><Undo2/></button>
        <button type="button" aria-label={txt('Làm lại','Redo')} disabled={busy||!future.length} onClick={()=>rewind(true)}><Redo2/></button></>}
      <button type="button" aria-label={txt('Tải bưu thiếp','Download postcard')} disabled={!ready||busy} onClick={download}><Download/></button>
      {view?.editable && <button type="button" className="tm-room-save" disabled={!ready||busy} onClick={()=>void save()}>{busy?'…':saveLabel}</button>}
    </div>}>
    <div className="tm-room-space" data-view={!editable}>
      <div className="tm-print-table">
        <div className="tm-print-canvas" data-edit={editable&&!preview}
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={e=>{if(points.current.has(e.pointerId))end()}}>
          <CardSurface place={place} art={art} canvas={canvas} ready={done}/>
          {editable && !preview && box && <div className="tm-print-bounds" aria-hidden="true" style={{
            left:item.x*100+'%',top:item.y*100+'%',width:box.w*item.scale/15+'%',height:box.h*item.scale/10+'%',
            transform:'translate(-50%,-50%) rotate('+item.rotation+'deg)'}}>
            <i data-transform=""><Move size={13}/></i></div>}
        </div>
        <div className="tm-print-caption"><span>{place.name}</span>
          {editable && <button type="button" aria-pressed={preview} onClick={()=>{show(!preview);if(!preview)switchTo(-1)}}>{preview?txt('Chỉnh sửa','Edit'):txt('Xem trước','Preview')}</button>}
        </div>
      </div>
      {editable && <fieldset disabled={busy} className="tm-print-tools">
        <div className="tm-print-row tm-tool-modes" onClick={()=>show(false)}>
          <button type="button" aria-pressed={mode==='ink'} onClick={()=>switchTo(-1)}><Palette/>{txt('Bìa','Cover')}</button>
          <button type="button" disabled={tooMany} onClick={()=>add({...center,x:.62,y:.61,kind:'text',color:'#172839',text:txt('Nhớ nơi này','Wish you were here'),label:true,font:'pen'})}><Type/>{txt('Chữ','Text')}</button>
          <button type="button" disabled={!canPhoto} onClick={()=>input.current?.click()}><ImagePlus/>{txt('Ảnh','Photo')}</button>
          <button type="button" aria-pressed={mode==='stamps'} disabled={tooMany} onClick={()=>{select(-1);open('stamps')}}><Stamp/>{txt('Dấu','Stamp')}</button>
          <input ref={input} type="file" hidden accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void photo(file)}}/>
        </div>
        {mode==='ink' && <div className="tm-print-block">
          <div className="tm-print-row tm-choices">
            {(['print','bleed','paper'] as const).map((value,i)=><button type="button" key={value}
              disabled={value==='bleed'&&(!place.photo||place.photo.startsWith('/assets/pins/'))} aria-pressed={art.layout===value} onClick={()=>edit({...art,layout:value})}>
              {(en?['Illustration','Photo print','Paper']:['Tranh vẽ','Ảnh in','Giấy'])[i]}</button>)}
          </div>
          <div className="tm-print-row tm-inks">{tones.map((tone,i)=><button type="button" key={tone}
            aria-label={(en?['Amber','Lagoon','Dusk','Rose','Forest']:['Nắng','Biển','Đêm','Hồng','Rừng'])[i]}
            aria-pressed={art.tone===i} onClick={()=>edit({...art,tone:i})}><i style={{background:'linear-gradient(140deg,'+inks[i][0]+' 47%,'+tone+' 48%)'}}/></button>)}
            <button type="button" disabled={art.layout==='paper'} className="tm-reprint" aria-label={txt('Đổi nét vẽ','Vary illustration')}
             onClick={()=>edit({...art,variation:(art.variation+1)%10000})}><Shuffle/></button></div>
          {art.layout==='bleed' && place.photoCredit && <a className="tm-art-source" href={place.photoCredit.url}
            target="_blank" rel="noreferrer">{txt('Ảnh gốc','Original photo')} · {place.photoCredit.author} · {place.photoCredit.license} ↗</a>}
          <p>{txt('Chạm vào chữ hoặc dấu trên bìa để sửa. Kéo để di chuyển, dùng hai ngón tay để xoay và đổi cỡ.','Tap a layer to edit. Drag to move, pinch and twist to resize and turn.')}</p>
        </div>}
        {mode==='stamps' && <div className="tm-press-marks">
          {marks.map((mark,i)=><button type="button" key={mark} onClick={()=>add({...center,x:.825,y:.23,kind:'stamp',mark})}>
            <span aria-hidden="true">{['◎','№','◉','✈︎','♥','★'][i]}</span>{(en?stickerEN:stickerNames)[i]}</button>)}
        </div>}
        {mode==='layer' && item && <div className="tm-print-block">
          {item.kind==='text' && <>
            <textarea rows={2} maxLength={140} aria-label={txt('Chữ trên bưu thiếp','Postcard text')} value={item.text}
              onFocus={e=>e.currentTarget.select()} onChange={e=>changeLayer({text:e.target.value.split('\n').slice(0,4).join('\n')})}/>
            <div className="tm-print-row tm-letter-styles">{(['pen','book','bold'] as const).map((font,i)=>
              <button type="button" key={font} aria-pressed={item.font===font} onClick={()=>changeLayer({font})} data-type={font}
                aria-label={(en?['Italic','Serif','Bold']:['Nghiêng','Có chân','Đậm'])[i]}>Aa</button>)}
              <button type="button" aria-pressed={item.label} onClick={()=>changeLayer({label:!item.label})}>{txt('Nền chữ','Label')}</button>
            </div>
            <div className="tm-print-row tm-inks">{colors.map((color,i)=><button type="button" key={color} aria-pressed={item.color===color}
              aria-label={(en?['Ink','White','Brick','Teal','Purple','Butter']:['Mực','Trắng','Đỏ gạch','Xanh','Tím','Vàng'])[i]}
              onClick={()=>changeLayer({color})}><i style={{background:color}}/></button>)}</div>
          </>}
          {item.kind==='photo' && <div className="tm-print-row tm-choices">
            {(['instant','tape','bare'] as const).map((frame,i)=><button type="button" key={frame} aria-pressed={item.frame===frame}
              onClick={()=>changeLayer({frame})}>{(en?['Instant','Tape','No frame']:['Viền ảnh','Băng dính','Không viền'])[i]}</button>)}</div>}
          <label>{txt('Xoay','Turn')}<input type="range" min={-180} max={180} value={Math.round(item.rotation)} onChange={e=>changeLayer({rotation:+e.target.value})}/><output>{Math.round(item.rotation)}°</output></label>
          <label>{txt('Cỡ','Size')}<input type="range" min={30} max={300} value={Math.round(item.scale*100)} onChange={e=>changeLayer({scale:+e.target.value/100})}/><output>{Math.round(item.scale*100)}%</output></label>
          <div className="tm-print-row tm-layer-actions">
            <button type="button" disabled={active===0} onClick={()=>reorder(-1)}><ChevronLeft/>{txt('Lùi','Back')}</button>
            <button type="button" disabled={active===art.layers.length-1} onClick={()=>reorder(1)}>{txt('Lên','Front')}<ChevronRight/></button>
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
        {view && audience ? <label className="tm-print-share"><input type="checkbox" checked={shared} onChange={e=>share(e.target.checked)}/>
          <span>{txt('Chia sẻ theo bài check-in','Share with this check-in')}<small>{shared?audience:txt('Hiện chỉ mình bạn xem','Only you')}</small></span></label>
          :<p className="tm-print-private"><LockKeyhole size={15}/>{view?txt('Chỉ mình bạn xem được','Only you'):txt('Tải về máy. Vào Hồ sơ → Check-in để lưu theo lần ghé.','Download here. Save visits in Profile → Check-ins.')}</p>}
        {!!view?.design && <button className="tm-return-print" type="button" onClick={()=>ask('reset')}>{txt('Xóa bản thiết kế','Remove my design')}</button>}
      </fieldset>}
    </div>
    {error && <div role="alert" className="tm-print-warning">{error}</div>}
    {confirm && <Modal alert title={confirm==='reset'?txt('Xóa bản thiết kế đã lưu?','Delete saved design?'):txt('Bỏ thay đổi?','Discard changes?')}
      close={()=>ask(null)} footer={<><button type="button" className="tm-button" onClick={()=>ask(null)}>{txt('Chỉnh tiếp','Keep editing')}</button>
        <button type="button" className="tm-button tm-destructive" onClick={()=>confirm==='reset'?void save(true):close()}>{confirm==='reset'?txt('Xóa thiết kế','Remove design'):txt('Bỏ thay đổi','Discard')}</button></>}>
      <p>{confirm==='reset'?txt('Ảnh và chữ đã lưu sẽ bị gỡ. Dấu check-in vẫn còn.','This removes the design and keeps your check-in.'):txt('Các thay đổi chưa lưu sẽ mất.','Unsaved changes will be lost.')}</p>
    </Modal>}
  </Modal>;
}
