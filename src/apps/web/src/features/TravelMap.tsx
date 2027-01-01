import { onlineMaps } from '@/lib/mapServices';
import { companionEnabled } from '@/lib/companion';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowUpRight, Car, Motorbike, Footprints, Route, ChevronDown, ChevronLeft, ChevronRight, Layers, LocateFixed, MapPin, Minus, Plus } from 'lucide-react';
import { modes, modeName, type Mode, distance, travelTime, useDriving, type Point, type Visit } from './driving';
import { fromPixel, mercator, useStreetTiles } from './streetTiles';
import { Link } from 'react-router-dom';
import { useTranslate } from '@/lib/language';
import { hasCoordinates } from '@/lib/placeCoordinates';
import type { CatalogPlace } from '@/components/tripmate/PlacePicker';

const modeIcon={auto:Car,motorcycle:Motorbike,pedestrian:Footprints};
// Use a 100 m gap as a cue to review the pin. Leave the pin untouched.
function PinAdvice({offsets,en}:{offsets:Point;en:boolean}){
  const [start,end]=offsets.map(m=>m>=100);
  if(!start && !end)return null;
  const message=start && end ? (en?'Check the pins at both ends.':'Kiểm tra lại ghim ở cả hai đầu chặng.')
    : start ? (en?'Check the departure pin.':'Kiểm tra lại ghim ở điểm đi.')
    : (en?'Check the destination pin.':'Kiểm tra lại ghim ở điểm đến.');
  return <small><strong>{message}</strong></small>;
}
const isWide=()=>window.matchMedia('(min-width:1024px)').matches;
function watchWidth(update:()=>void) {
  const query=window.matchMedia('(min-width:1024px)');
  query.addEventListener('change',update);
  return ()=>query.removeEventListener('change',update);
}
export function useSideMap() {
  return useSyncExternalStore(watchWidth,isWide,()=>false);
}


type Geography = Record<'land'|'rivers_lake_centerlines'|'roads', Point[][]>;
type Pin = CatalogPlace & { coordinates: Point };
let geography: Promise<Geography> | undefined;
function loadMap() {
  return geography ??= fetch('/assets/catalog/vn-map.json').then(response=>{
    if(!response.ok) throw new Error('Map unavailable');
    return response.json() as Promise<Geography>;
  }).catch(error=>{geography=undefined;throw error;});
}

// Reproject pins and geography together. Large jumps switch directly to the
// new region rather than flying across unrelated places.
function useCamera(latitude:number,longitude:number,scale:number) {
  const [frame,setFrame]=useState({latitude,longitude,scale});
  const latest=useRef(frame);
  useLayoutEffect(()=>{
    const start=latest.current;
    const end={latitude,longitude,scale};
    const paint=(value:typeof end)=>{latest.current=value;setFrame(value);};
    if(!start.scale || !scale || matchMedia('(prefers-reduced-motion: reduce)').matches ||
      Math.hypot(latitude-start.latitude,longitude-start.longitude)*scale>1200){
      paint(end);
      return;
    }
    const time=performance.now();
    let ticket=0;
    const step=(now:number)=>{
      const progress=Math.max(0,(now-time)/210);
      if(progress>=1){paint(end);return;}
      const mix=(a:number,b:number)=>b+(a-b)*(1-progress)**3;
      paint({latitude:mix(start.latitude,latitude),longitude:mix(start.longitude,longitude),scale:mix(start.scale,scale)});
      ticket=requestAnimationFrame(step);
    };
    ticket=requestAnimationFrame(step);
    return ()=>cancelAnimationFrame(ticket);
  },[latitude,longitude,scale]);
  return frame;
}

// Bounds use the same unwrapped longitude and projected latitude as the canvas.
export type MapArea={west:number;east:number;south:number;north:number};
export function inMapArea(point:CatalogPlace['coordinates'],area:MapArea) {
  if(!hasCoordinates(point))return false;
  const [lat,lon]=point;
  return lon>=area.west && lon<=area.east && mercator(lat)>=area.south && mercator(lat)<=area.north;
}

export function TravelMap({places,searchArea,appliedArea,selected,choose,zoomLevel,onZoom,offsetView,onOffset,route,driving,activeDay,dayScope,detail=false,street=false,localOnly=false,explore=false,compact,actions,placePin,repairPin,missingPin,changeMode,saving,transportError}:{
  explore?:boolean;compact?:boolean;searchArea?:(area:MapArea)=>void;appliedArea?:MapArea;
  places:CatalogPlace[];selected?:string;choose?:(id:string)=>void;route?:Visit[];driving?:ReturnType<typeof useDriving>;activeDay?:string;detail?:boolean;street?:boolean;
  localOnly?:boolean; actions?:ReactNode; zoomLevel?:number; onZoom?:(level:number)=>void;
  offsetView?:{viewKey:string;x:number;y:number};onOffset?:(value:{viewKey:string;x:number;y:number})=>void;
  repairPin?:(id:string)=>void;
  dayScope?:{daily:boolean;change:()=>void};
  missingPin?:string;
  placePin?:(point:Point,id?:string)=>void;
  changeMode?:(from:string,to:string,mode:Mode)=>void;saving?:boolean;transportError?:boolean
}) {
  const t=useTranslate();
  const [towns,setTowns]=useState<{name:string;lat:number;lon:number;populated:boolean}[]>([]);
  const [data,setData]=useState<Geography>();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [localZoom,changeZoom]=useState<number>();
  const manualZoom=zoomLevel??localZoom;
  const setZoom=onZoom??changeZoom;
  const [size,setSize]=useState({w:0,h:0});
  const surface=useRef<HTMLCanvasElement>(null);
  const callout = useRef<HTMLDivElement>(null);
  const [extraHeight, setExtraHeight] = useState(0);
  const pins=places.filter((place):place is Pin=>hasCoordinates(place.coordinates));
  const index=Math.max(0,pins.findIndex(pin=>pin.id===selected));
  const current=pins[index];
  const hasPin=Boolean(current);
  const {w,h}=size;
  const desktop=useSideMap();
  const localDriving=useDriving(driving?undefined:route);
  const {legs,loading,retry}=driving ?? localDriving;
  const complete=legs.filter(leg=>leg.road);
  const missing=complete.length<legs.length;
  const retryable=legs.some(leg=>!leg.road && hasCoordinates(leg.from.place?.coordinates) && hasCoordinates(leg.to.place?.coordinates));
  const combined=new Set(legs.map(leg=>leg.mode??'auto')).size>1;
  const RouteIcon=combined?Route:modeIcon[legs[0]?.mode??'auto'];
  const meters=legs.reduce((sum,leg)=>sum+(leg.road?.meters??0),0);
  const seconds=legs.reduce((sum,leg)=>sum+(leg.road?.seconds??0),0);
  const lat=pins.map(p=>p.coordinates[0]), lon=pins.map(p=>p.coordinates[1]);
  let south=Math.min(...lat),north=Math.max(...lat),west=Math.min(...lon),east=Math.max(...lon);
  for(const leg of legs)for(const [x,y] of leg.road?.points??[]){
    south=Math.min(south,y);north=Math.max(north,y);west=Math.min(west,x);east=Math.max(east,x);
  }
  const local=west>=100 && east<=113 && south>=6 && north<=26 &&
    !pins.some(pin=>pin.countryCode && pin.countryCode!=='VN');
  const centerLat=current?Math.atan(Math.sinh((mercator(north)+mercator(south))*Math.PI/360))*180/Math.PI:0;
  const cos=Math.max(.1,Math.cos(centerLat*Math.PI/180));
  const heightDegrees=(mercator(north)-mercator(south))*cos;
  // A city search should fit the results, even if the whole walk is short.
  // Retain the regional overview for a single point or a mixed list.
  const oneCity=!route && !detail && pins.length>1 && !!current.destination &&
    pins.every(pin=>pin.destination===current.destination && pin.region===current.region);
  const span=Math.max(route && pins.length>1 ? .005 : oneCity ? .012 : .52,heightDegrees,(east-west)*cos);
  // Fit the route between the counter and the place card. Keep the selected
  // marker in the usable area even on short displays.
  // Leave the selected marker above the whole card, including a failed save or enlarged text.
  const usableHeight = h - extraHeight - (explore ? 18 : 0);
  const centerY=detail?h/2-8:explore?(usableHeight-40)/2:usableHeight/2-(route && desktop ? 34 : 18);
  const base=detail?Math.min(w,h*1.7):
    Math.max(1,Math.min((w-172)/Math.max(span*.45,(east-west)*cos),(usableHeight-(route?250:210))/Math.max(span*.45,heightDegrees)));
  // Match native tile pixels at rest so small street labels stay sharp.
  const baseLevel=Math.max(0,Math.round(Math.log2(Math.max(1,base)*cos*360/256)));
  const maxZoom=Math.max(1,18-baseLevel);
  const zoom=Math.min(maxZoom,manualZoom??(street?Math.max(1,14-baseLevel):0));
  const targetLat=current?(zoom?lat[index]:centerLat):0;
  const targetLon=current?(zoom?lon[index]:(west+east)/2):0;
  const fitScale=zoom?256*2**(baseLevel+zoom)/360/cos:base;
  const camera=useCamera(targetLat,targetLon,w && h && current?fitScale:0);
  const scale=camera.scale;
  // The projection uses scale CSS pixels per degree of latitude.
  const kmPerPixel=111.2*Math.cos(camera.latitude*Math.PI/180)/((scale || 1)*cos);
  const scaleKm=[500,200,100,50,20,10,5,2,1,.5,.2,.1].find(km=>km/kmPerPixel<=90);
  // Only show a straight-line scale on the local overview, never on a
  // street map or itinerary. Rings are spaced in metres at the selected pin.
  const pinKm=111.2*Math.cos((current?.coordinates[0]??0)*Math.PI/180)/((scale||1)*cos);
  const interval=oneCity && !zoom && data && scale && w>=350 && h>=300
    ? [100,50,20,10,5,2,1,.5,.2,.1,.05].find(km=>km/pinKm<Math.min(150,w*.32)) : undefined;
  const radius=interval ? interval/pinKm : 0;
  const drag=useRef<{x:number;y:number;id:number}|undefined>(undefined);
  const tap=useRef<{x:number;y:number;id:number}|undefined>(undefined);
  const moving=useRef<{x:number;y:number;id:number}|undefined>(undefined);
  const [offset,setOffset]=useState<{n:number;x:number;y:number}>();
  const ignoreClick=useRef(false);
  const viewKey=[!!zoom,current?.id,w,h].join(':');
  const [localPan,movePan]=useState({x:0,y:0,viewKey});
  const pan=offsetView?.viewKey===viewKey?offsetView:localPan;
  const setPan=onOffset??movePan;
  const resetPan=()=>setPan({x:0,y:0,viewKey});
  if(localPan.viewKey!==viewKey)movePan({x:0,y:0,viewKey});
  useLayoutEffect(()=>{drag.current=undefined;},[viewKey]);
  const pixels=Math.max(.001,scale*cos);
  const midY=mercator(camera.latitude)+pan.y;

  const midLon=camera.longitude-pan.x;
  // The place card covers the lower part of the map. Include clustered pins,
  // independent of which marker represents them. Pan never commits a query.
  const bounds:MapArea={
    west:midLon-w/2/pixels,east:midLon+w/2/pixels,
    north:midY+centerY/pixels,south:midY-(usableHeight-100-centerY)/pixels,
  };
  const changed=!appliedArea || (Object.keys(bounds) as (keyof MapArea)[]).some(k=>Math.abs(bounds[k]-appliedArea[k])*pixels>1);
  const showSearch=searchArea && changed && (zoom>0 || !!pan.x || !!pan.y || !!appliedArea) && scale>0 && usableHeight>100;
  const streetLayer=onlineMaps && !localOnly && (!!zoom || !local || (!!route && span<.24));
  const {tiles,preview,retry:retryTiles}=useStreetTiles(streetLayer && !!current && scale>0 && !loading,midLon-w/2/pixels,midY+centerY/pixels,pixels,w,h);
  const positions=pins.map(p=>p.coordinates.join(',')).join(';');
  const point=(n:number)=>({x:w/2+(lon[n]-midLon)*cos*scale,y:centerY+(midY-mercator(lat[n]))*pixels});
  const visible:number[]=[];
  const nearby=new Map<number,number[]>();
  for(const n of current?[index,...pins.map((_,k)=>k).filter(k=>k!==index)]:[]){
    const {x,y}=point(n);
    if(explore){
      // Keep map-space, hit targets and canvas on the same projection.
      // Toolbar ends at 54px. Below it the search chip occupies the left edge on narrow maps.
      if(x<26 || x>w-26 || y<78 || y>usableHeight-100 ||
        (w<=475 && x<132 && y<132 && showSearch))continue;
    }else if(x<23||x>w-23||y<24||y>usableHeight-(detail?40:route?124:100)||(x>w-82 && y<130))continue;
    const neighbor=visible.find(j=>Math.hypot(point(j).x-x,point(j).y-y)<45);
    if(neighbor!==undefined){
      nearby.get(neighbor)?.push(n);
    }else{
      nearby.set(n,[]);
      visible.push(n);
    }
  }
  const labels=JSON.stringify(visible.map(n=>[n,oneCity ? pins[n].name : pins[n].destination]));
  useEffect(()=>{
    if(!local)return;
    let mounted=true;
    import('@/lib/vietnam').then(module=>{if(mounted)setTowns(module.destinations);}).catch(()=>{});
    loadMap().then(value=>{if(mounted)setData(value);}).catch(()=>{if(mounted)setFailed(true);});
    return ()=>{mounted=false;};
  },[local,attempt]);
  useLayoutEffect(()=>{
    const canvas=surface.current;
    if(!canvas)return;
    const measure=()=>{
      const w=canvas.clientWidth,h=canvas.clientHeight;
      setSize(old=>old.w===w && old.h===h ? old : {w,h});
    };
    // The new compact layout moves the place link immediately. Update the
    // pins in this same commit before its first paint, not one observer later.
    if(explore)measure();
    const observer=new ResizeObserver(measure);
    observer.observe(canvas);
    return ()=>observer.disconnect();
  },[hasPin,explore,compact]);
  useLayoutEffect(() => {
    const card = callout.current;
    if (!card) return;
    const observer = new ResizeObserver(() => setExtraHeight(Math.max(0, card.offsetHeight - 64)));
    observer.observe(card);
    return () => observer.disconnect();
  }, [hasPin, detail]);
  useLayoutEffect(()=>{
    const canvas=surface.current,ctx=canvas?.getContext('2d');
    if(!canvas || !ctx || !w || !h)return;
    const draw=()=>{
      const dpr=Math.min(2,devicePixelRatio);
      if(canvas.width!==w*dpr || canvas.height!==h*dpr){
        canvas.width=w*dpr;canvas.height=h*dpr;
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const style=getComputedStyle(canvas);
      const paint=(key:string)=>style.getPropertyValue('--atlas-'+key);
      ctx.fillStyle=paint(local && data?'sea':'land');
      ctx.fillRect(0,0,w,h);
      const line=(points:Point[],color:string,width:number,fill=false)=>{
        ctx.beginPath();
        for(const [x,y] of points)ctx.lineTo(w/2+(x-midLon)*cos*scale,centerY+(midY-mercator(y))*pixels);
        if(fill){ctx.fillStyle=paint(color);ctx.fill();}
        else {ctx.strokeStyle=paint(color);ctx.lineWidth=width;ctx.stroke();}
      };
      ctx.lineJoin='round';
      ctx.lineCap='round';
      const raster=tiles??preview;
      if(raster?.length){
        if(document.documentElement.dataset.theme==='dark')ctx.filter='invert(92%) hue-rotate(180deg) saturate(65%)';
        for(const {image,x,y,size} of raster){
          const dx=Math.round(x),dy=Math.round(y);
          ctx.drawImage(image,dx,dy,Math.round(x+size)-dx,Math.round(y+size)-dy);
        }
        ctx.filter='none';
      }else if(local && data){
        if(desktop)for(const polygon of data.land)line(polygon,'shore',2);
        for(const polygon of data.land)line(polygon,'land',0,true);
        for(const river of data.rivers_lake_centerlines)line(river,'water',2);
        if(span/2**zoom < 5 || desktop){
          const width=desktop ? Math.min(3,Math.max(.8,scale/230)) : 1.7;
          if(desktop && width>1)for(const road of data.roads)line(road,'case',width+1.4);
          for(const road of data.roads)line(road,'road',width);
        }
      }
      const coords:Point[]=positions.split(';').map(pair=>{
        const [y,x]=pair.split(',').map(Number);
        return [x,y];
      });
      const inDay=(leg:typeof legs[number])=>!activeDay || (leg.from.day===activeDay && leg.to.day===activeDay);
      // Keep the focused day on top even where the return trip follows the same road.
      for(const leg of [...legs].sort((a,b)=>Number(inDay(a))-Number(inDay(b))))if(leg.road){
        ctx.save();
        if(!inDay(leg))ctx.globalAlpha=.48;
        const path=leg.road.points;
        line(path,'land',7);
        if(leg.mode==='pedestrian')ctx.setLineDash([2,6]);
        line(path,leg.mode==='motorcycle'?'motorcycle':'route',4);
        ctx.setLineDash([]);
        for(const [x,y] of [path[0],path[path.length-1]]){
          ctx.beginPath();
          ctx.arc(w/2+(x-midLon)*pixels,centerY+(midY-mercator(y))*pixels,4,0,Math.PI*2);
          ctx.fillStyle=paint('land');ctx.fill();
          ctx.strokeStyle=paint(leg.mode==='motorcycle'?'motorcycle':'route');ctx.lineWidth=2;ctx.stroke();
        }
        ctx.restore();
      }
      if(raster?.length)return;
      const projected=coords.map(([x,y])=>[w/2+(x-midLon)*cos*scale,centerY+(midY-mercator(y))*pixels,30]);
      if(radius>=32 && projected[index]){
        const [cx,cy]=projected[index];
        ctx.save();
        ctx.strokeStyle=paint('ink');
        ctx.lineWidth=1;
        for(let i=1;i<=8 && i*radius<=Math.hypot(w,h);i++){
          ctx.globalAlpha=i===1 ? .28 : .15;
          ctx.setLineDash(i===1?[]:[4,5]);
          ctx.beginPath();
          ctx.arc(cx,cy,i*radius,0,2*Math.PI);
          ctx.stroke();
        }
        ctx.restore();
      }
      const markers:[number,string][]=JSON.parse(labels);
      const busy=markers.map(([n])=>projected[n]);
      const named=new Set<string>();
      ctx.font='550 13px system-ui';
      ctx.textAlign='center';
      ctx.lineJoin='round';
      // Label the selected destination first, leaving space for clustered pins.
      for(const [n,destination] of markers){
        if(named.has(destination))continue;
        const [cx,cy]=projected[n];
        if(desktop)ctx.font=n===index?'700 15px system-ui':'600 14px system-ui';
        const gap=ctx.measureText(destination).width/2+5;
        for(const x of [cx-28-gap,cx+36+gap]){
          if(x-gap<6 || x+gap>w-6 || (x+gap>w-68 && cy<116) ||
             busy.some(([a,b,r])=>(a!==cx || b!==cy) && Math.abs(a-x)<r+gap && Math.abs(b-cy)<36))continue;
          named.add(destination);
          busy.push([x,cy,gap]);
          ctx.strokeStyle=paint('land');ctx.lineWidth=4;
          ctx.strokeText(destination,x,cy+4);
          ctx.fillStyle=paint('ink');ctx.fillText(destination,x,cy+4);
          break;
        }
      }
      if(desktop)ctx.font='500 12px system-ui';
      for(const town of towns){
        if(named.has(town.name))continue;
        if(!town.populated || town.lon>110 || (span/2**zoom>3 && busy.length>markers.length+named.size+(desktop?12:6)))continue;
        const x=w/2+(town.lon-midLon)*cos*scale,y=centerY+(midY-mercator(town.lat))*pixels;
        if(x<0||y<55||x>w||y>h-106 || (desktop && y<78 && x<210))continue;
        const gap=ctx.measureText(town.name).width/2+10;
        if(x<gap || x>w-gap || (x>w-110 && y<130) || busy.some(([a,b,r])=>Math.abs(a-x)<r+gap && Math.abs(b-y)<52))continue;
        busy.push([x,y,gap]);
        ctx.fillStyle=paint('land');ctx.strokeStyle=paint('land');ctx.lineWidth=4;
        const textY=desktop ? y-8 : y;
        ctx.strokeText(town.name,x,textY);
        ctx.fillStyle=paint(desktop?'town':'ink');
        ctx.fillText(town.name,x,textY);
        if(desktop){
          ctx.beginPath();ctx.arc(x,y+2,2.5,0,2*Math.PI);ctx.stroke();ctx.fill();
        }
      }
    };
    draw();
    const theme=new MutationObserver(draw);
    theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    return ()=>theme.disconnect();
  },[w,h,cos,midY,pixels,midLon,scale,data,local,positions,tiles,preview,legs,activeDay,towns,span,zoom,centerY,labels,desktop,index,radius]);
  if(!current)return null;
  const formatDistance=(m:number)=>distance(m,document.documentElement.lang);
  const en=document.documentElement.lang==='en';
  const formatTime=(s:number)=>(companionEnabled?'≈ ':'')+travelTime(s,document.documentElement.lang);
  const inScope=appliedArea?pins.filter(pin=>inMapArea(pin.coordinates,appliedArea)):pins;
  const scopeIndex=inScope.indexOf(current);
  const outside=!!appliedArea && scopeIndex<0;
  const custom=current.id.startsWith('custom:');
  const fromLandmark=!route && !detail && current.nearby;
  const label=<span key={current.id} className="tm-pin-label"><strong>{current.name}</strong>
    {fromLandmark?<small title={fromLandmark.anchor}>
      <b>{formatDistance(fromLandmark.meters)}</b> {t('theo đường thẳng')} · {fromLandmark.anchor}
    </small>:<small>{current.destination}{!custom && ' · '+t(current.category)}</small>}
  </span>;
  const mapState=streetLayer?(!tiles?t('Đang tải bản đồ…'):!tiles.length?(en?'Street layer unavailable':'Chưa tải được đường phố'):(en?'Street map':'Bản đồ đường phố')):
    !data?t(failed?'Chưa tải được nền bản đồ.':'Đang tải bản đồ…'):(en?'Overview':'Tổng quan');
  return <section className="tm-atlas" data-route={!!route} data-streets={!streetLayer?'off':!tiles?'loading':tiles.length?'ready':'error'} data-legs={complete.length} data-detail={detail} data-ready={!!data && towns.length>0} aria-label={t('Bản đồ')}>
    <canvas ref={surface} aria-hidden="true" data-zoomed={zoom>0} data-level={zoom}
      onPointerDown={event=>{
        if(!event.isPrimary || event.button!==0)return;
        if(placePin)tap.current={id:event.pointerId,x:event.clientX,y:event.clientY};
        if(!zoom && event.pointerType==='touch')return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current={id:event.pointerId,x:event.clientX-pan.x*pixels,y:event.clientY-pan.y*pixels};
      }}
      onPointerMove={event=>{
        const press=tap.current;
        if(press && Math.hypot(event.clientX-press.x,event.clientY-press.y)>5)tap.current=undefined;
        const start=drag.current;
        if(!start || start.id!==event.pointerId)return;
        const limit=(n:number,bound:number)=>Math.max(-bound,Math.min(bound,n));
        setPan({viewKey,x:limit(event.clientX-start.x,zoom?pixels*30:w*.44)/pixels,y:limit(event.clientY-start.y,zoom?pixels*30:h*.32)/pixels});
      }}
      onPointerUp={e=>{
        const press=tap.current;
        tap.current=undefined;
        if(!placePin || !press || press.id!==e.pointerId || Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)return;
        const rect=e.currentTarget.getBoundingClientRect();
        placePin(fromPixel([camera.latitude,midLon],e.clientX-rect.left-w/2,e.clientY-rect.top-centerY-pan.y*pixels,pixels));
      }}
      onPointerCancel={()=>{tap.current=undefined;}}
      onLostPointerCapture={()=>{drag.current=undefined;}}/>
    {local && !data && !tiles?.length && <div className="tm-map-recovery">
      {failed ? <><span role="alert">{t("Chưa tải được nền bản đồ.")}</span>
        <button type="button" onClick={()=>{setFailed(false);setAttempt(attempt+1);}}>{t("Tải lại bản đồ")}</button></> :
        <span role="status">{t("Đang tải bản đồ…")}</span>}
    </div>}
    {!detail && !route && !outside && (choose && inScope.length > 1 ?
      <div className="tm-pin-pager" role="group" aria-label={t('Duyệt địa điểm')}>
        <button type="button" aria-label={t('Điểm trước')} onClick={()=>choose(inScope[(scopeIndex+inScope.length-1)%inScope.length].id)}><ChevronLeft size={18}/></button>
        <span>{scopeIndex+1} / {inScope.length}</span>
        <button type="button" aria-label={t('Điểm tiếp theo')} onClick={()=>choose(inScope[(scopeIndex+1)%inScope.length].id)}><ChevronRight size={18}/></button>
      </div> :
      (!local || data) && <small className="tm-map-note">{t(appliedArea?'Vùng đã chọn':'Bản đồ tổng quan')} · {scopeIndex+1}/{inScope.length}</small>)}
    {route && <details className="tm-road-info">
      <summary><RouteIcon size={18}/><span><small>{dayScope?.daily?activeDay:t('Cả chuyến')} · {t('Từng chặng')}</small>{loading?t('Đang tải tuyến…'):missing && missingPin?
        <span className="tm-missing-leg" title={missingPin}>{t('Thiếu ghim')} · {missingPin}</span>:missing?
        (companionEnabled?(en?'Route unavailable':'Chưa tính được tuyến'):t('Thiếu chặng')):legs.length?
        formatDistance(meters)+' · '+formatTime(seconds):t('Chưa đủ điểm')}</span><ChevronDown size={15}/></summary>
      <div>
        {dayScope && <button type="button" className="tm-inline-action tm-map-scope" onClick={dayScope.change}>
          {dayScope.daily?(en?'Show whole trip':'Xem cả chuyến'):(en?'Follow selected day':'Theo ngày đang xem')}
        </button>}
        <strong>{t('Phương tiện từng chặng')}</strong>
        {!legs.length && !loading && <p>{t('Cần hai địa điểm khác nhau để tính tuyến.')}</p>}
        {transportError && <p role="alert">{t('Chưa lưu được phương tiện. Tải lại lịch trình và thử lại.')}</p>}
        {legs.map(({from,to,road,mode='auto'},i)=><article key={i} data-mode={mode}>
          <small>{to.day!==from.day && t('Sang ngày sau')+' · '}{from.day}{to.day!==from.day?' → '+to.day:''}</small>
          <b>{from.title || from.place?.name || t('Chưa có tọa độ')} → {to.title || to.place?.name || t('Chưa có tọa độ')}</b>
          {repairPin && [from,to].map(visit=>visit.stopId && !hasCoordinates(visit.place?.coordinates) &&
            <button key={visit.stopId} type="button" className="tm-inline-action tm-repair-pin" disabled={saving}
              onClick={()=>repairPin(visit.stopId!)}>{t('Sửa ghim')} · {visit.title || visit.place?.name}</button>)}
          {changeMode && from.stopId && to.stopId ? <div className="tm-leg-modes" role="group" aria-label={t('Chặng')+' '+(i+1)}>
            {modes.map(value=>{
              const Icon=modeIcon[value];
              return <button key={value} type="button" aria-pressed={mode===value}
                disabled={saving || !hasCoordinates(from.place?.coordinates) || !hasCoordinates(to.place?.coordinates)}
                onClick={()=>{if(value!==mode)changeMode(from.stopId!,to.stopId!,value);}}>
                <Icon size={17} aria-hidden="true"/>{t(modeName[value])}
              </button>;
            })}
          </div>:<small>{t(modeName[mode])}</small>}
          {road?<><span>{formatDistance(road.meters)} · {formatTime(road.seconds)}</span>
            {companionEnabled?<small>{t('Từ ghim đến tuyến')}<br/>
              {en?'Departure':'Điểm đi'} {formatDistance(road.offsets[0])} · {t('Điểm đến')} {formatDistance(road.offsets[1])}
            </small>:<small>{t('Từ ghim đến tuyến')} · {formatDistance(road.offsets[0])} / {formatDistance(road.offsets[1])}</small>}
            {companionEnabled && <PinAdvice offsets={road.offsets} en={en}/>}
          </>:<span>{t(loading?'Đang tải tuyến…':!hasCoordinates(from.place?.coordinates) || !hasCoordinates(to.place?.coordinates)?'Mở hoạt động để chọn tọa độ.':'Chưa có tuyến cho chặng này')}</span>}
        </article>)}
        <p>{t('Thời gian ước tính chưa gồm dừng nghỉ và giao thông hiện tại.')}</p>
        {onlineMaps && retryable && !loading && <button type="button" onClick={retry}>{t('Thử lại')}</button>}
      </div>
    </details>}
    {!localOnly && (route || !!zoom) && <div className="tm-road-credit">
      {!explore && streetLayer && tiles && !tiles.length && <button type="button" onClick={retryTiles}>{t('Tải lại bản đồ')}</button>}
      {route && legs.some(leg=>leg.road?.source==='OSRM') && <a href="https://project-osrm.org/" target="_blank" rel="noreferrer">OSRM</a>}
      {route && legs.some(leg=>leg.road?.source==='Valhalla') &&
        <a href="https://valhalla.openstreetmap.de/" target="_blank" rel="noreferrer">Valhalla</a>}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>}
    {interval && radius>=32 ? <small className="tm-map-interval" title={t('Khoảng cách đường chim bay từ ghim đang chọn')}>
      {t('Mỗi vòng')} ≈ {formatDistance(interval*1000)}
    </small> : desktop && (detail || w>690) && scaleKm && scale>0 &&
      <span className="tm-map-scale" style={{width:scaleKm/kmPerPixel}}>
        {scaleKm>=1 ? scaleKm+' km' : scaleKm*1000+' m'}
      </span>}
    {showSearch &&
      <button type="button" className="tm-search-area"
        disabled={camera.scale!==fitScale || camera.latitude!==targetLat || camera.longitude!==targetLon}
        onClick={()=>searchArea(bounds)}>{t('Tìm trong vùng này')}</button>}
    {explore && <div className="tm-map-status">
      <span role="status" className={streetLayer && tiles?.length===0?'sr-only':undefined}>{mapState}</span>
      {streetLayer && tiles?.length===0 && <button type="button" onClick={retryTiles}>
        {en?'Map unavailable · Retry':'Lỗi tải bản đồ · Thử lại'}
      </button>}
      {!streetLayer && onlineMaps && !localOnly && !zoom &&
        <button type="button" onClick={()=>setZoom(Math.min(maxZoom,Math.max(1,14-baseLevel)))}>
          {en?'Show streets':'Xem đường phố'}
        </button>}
    </div>}
    <div className="tm-zoom">
      <button type="button" aria-label={t('Phóng to')} disabled={zoom>=maxZoom} onClick={()=>setZoom(zoom+1)}><Plus size={18}/></button>
      <button type="button" aria-label={t('Thu nhỏ')} disabled={!zoom} onClick={()=>setZoom(zoom-1)}><Minus size={18}/></button>
      {(pan.x!==0 || pan.y!==0 || zoom>0) && <button type="button" aria-label={t(pan.x || pan.y?'Về vị trí đã chọn':'Bản đồ tổng quan')} onClick={()=>{if(!pan.x && !pan.y)setZoom(0);resetPan();}}><LocateFixed size={18}/></button>}
    </div>
    {visible.map(n=>{
      const cluster=nearby.get(n) ?? [];
      const stops=[n,...cluster].sort((a,b)=>a-b);
      const consecutive=stops.at(-1)!-stops[0]===cluster.length;
      const range=cluster.length && consecutive ? (stops[0]+1)+'–'+(stops.at(-1)!+1) : n+1;
      const indexLabel=route ? String(range)+(!consecutive ? ' +'+cluster.length : '')+' · ' : '';
      const name=cluster.length ? pins[n].name+' · '+(1+cluster.length)+' '+t('địa điểm gần nhau') : pins[n].name;
      return <button type="button" key={pins[n].id} className="tm-map-pin" data-movable={!!placePin && !cluster.length}
      style={{left:point(n).x,top:point(n).y,transform:offset?.n===n?'translate('+offset.x+'px,'+offset.y+'px)':undefined}}
      onPointerDown={e=>{
        ignoreClick.current=false;
        if(!placePin || cluster.length || !e.isPrimary || e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        moving.current={id:e.pointerId,x:e.clientX,y:e.clientY};
      }}
      onPointerMove={e=>{
        const start=moving.current;
        if(!start || start.id!==e.pointerId)return;
        const x=e.clientX-start.x,y=e.clientY-start.y;
        if(Math.hypot(x,y)>5 || ignoreClick.current){
          ignoreClick.current=true;
          setOffset({n,x,y});
        }
      }}
      onPointerUp={e=>{
        const start=moving.current;
        if(!start || start.id!==e.pointerId)return;
        const x=e.clientX-start.x,y=e.clientY-start.y;
        moving.current=undefined;setOffset(undefined);
        if(Math.hypot(x,y)<=5)return;
        ignoreClick.current=true;
        if(point(n).x+x>=0 && point(n).x+x<=w && point(n).y+y>=0 && point(n).y+y<=h)
          placePin?.(fromPixel(pins[n].coordinates,x,y,pixels),pins[n].id);
      }}
      onLostPointerCapture={()=>{moving.current=undefined;setOffset(undefined);}}
      title={name} aria-label={indexLabel+name} aria-pressed={n===index}
      onClick={e=>{
        if(ignoreClick.current && e.detail){ignoreClick.current=false;return;}
        if(n!==index){choose?.(pins[n].id); if(cluster.length && zoom<maxZoom)setZoom(zoom+1);}
        else if(zoom>=maxZoom && cluster.length)choose?.(pins[cluster[0]].id);
        else setZoom(zoom>=maxZoom?0:zoom+1);
      }}>
        <b>{route?range:cluster.length?<>{!detail && searchArea && <Layers className="tm-cluster-icon" size={14} aria-hidden/>}{1+cluster.length}</>:<MapPin size={19}/>}</b>
        {route && !consecutive && <small>+{cluster.length}</small>}
      </button>;
    })}
    {detail?<a className="tm-open-map" href={'https://www.openstreetmap.org/?mlat='+lat[index]+'&mlon='+lon[index]}>
      {t('Mở bản đồ')} <ArrowUpRight size={16}/>
    </a>:<div ref={callout} className="tm-place-callout">
      {outside ? <div className="tm-outside-selection" role="status">
        {inScope.length ? <button type="button" onClick={()=>choose?.(inScope[0].id)}>{t('Chọn điểm trong vùng')} · {inScope[0].name}</button>
          : <span>{t('Chưa có ghim trong vùng đã chọn')}</span>}
      </div> : <>
      {route && choose && pins.length>1 && <button type="button" aria-label={t('Điểm trước')} onClick={()=>choose?.(pins[(index+pins.length-1)%pins.length].id)}><ChevronLeft size={18}/></button>}
      {current.photo && <img key={current.id} alt="" src={current.photo} onError={event=>event.currentTarget.hidden=true}/>}
      {custom && localOnly?<div aria-live="polite">{label}</div>:custom?<a href={'https://www.openstreetmap.org/?mlat='+lat[index]+'&mlon='+lon[index]} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={16}/></a>:
      <Link to={'/places/'+current.id} state={onOffset?{fromExplore:true}:undefined} aria-live="polite" aria-atomic="true">{label}<ArrowUpRight size={16}/></Link>}
      {actions}
      {route && choose && pins.length>1 && <button type="button" aria-label={t('Điểm tiếp theo')} onClick={()=>choose?.(pins[(index+1)%pins.length].id)}><ChevronRight size={18}/></button>}
      </>}
    </div>}
  </section>;
}
