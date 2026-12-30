import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {CatalogPlace} from '@/components/tripmate/PlacePicker';
import {useTranslate} from '@/lib/language';
import './neighbourhood.css';
import {fitNeighbourhood,neighbourhood} from './neighbourhood';

type Layers=typeof import('./dalat.json');
type Props={
  places:CatalogPlace[];active?:string;highlight:(id?:string)=>void;
  focus:(id:string)=>void;unavailable:()=>void;
};

// No runtime location request, route inference, third-party tile or GPS lookup.
// Each interactive marker belongs to a result the viewer already has.
export function NeighbourhoodMap({places,active,highlight,focus,unavailable}:Props){
  const t=useTranslate();
  const frame=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState([0,0]);
  const [layers,setLayers]=useState<Layers>();
  useLayoutEffect(()=>{
    if(!frame.current)return;
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      setSize([width,height]);
    });
    observer.observe(frame.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    let live=true;
    import('./dalat.json').then(data=>{if(live)setLayers(data.default)},()=>{if(live)unavailable()});
    return ()=>{live=false};
  },[unavailable]);
  const [width,height]=size;
  const points=neighbourhood(places);
  const view=points && fitNeighbourhood(points,width,height);
  // The visible markers can be offset to keep their touch targets separate.
  // Use the actual projected points for the straight-line measurement.
  const selected=places.findIndex(place=>place.id===active);
  const target=selected<0?undefined:view?.pins[selected+1]?.spot;
  const unfit=width>0 && height>0 && !view;
  useEffect(()=>{if(unfit)unavailable()},[unfit,unavailable]);
  return <div ref={frame} className="tm-neighbourhood" data-ready={!!(view && layers)}>
    {view && layers && <>
      <svg className="tm-streets" viewBox={view.viewBox} aria-hidden="true" preserveAspectRatio="none">
        <path className="tm-parks" d={layers.green}/>
        <path className="tm-lake" fillRule="evenodd" d={layers.water}/>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path className="tm-lanes" d={layers.local}/>
          <path className="tm-road-edge" d={layers.avenue}/>
          <path className="tm-roads" d={layers.street}/>
          <path className="tm-avenues" d={layers.avenue}/>
        </g>
      </svg>
      {view.roads.map(({road,x,y,angle})=><span key={road} className="tm-road-label" aria-hidden
        style={{left:x,top:y,rotate:angle+'deg'}}>{road}</span>)}
      {view.name && <span className="tm-water-label" aria-hidden style={{left:view.name.x,top:view.name.y}}>Hồ Xuân Hương</span>}
      <svg className="tm-pin-leaders" aria-hidden="true">
        {target && <path className="tm-vicinity-bearing" key={active}
          d={`M${view.pins[0].spot.x} ${view.pins[0].spot.y} L${target.x} ${target.y}`}/>}
        {view.pins.map(({x,y,spot},index)=>Math.hypot(spot.x-x,spot.y-y)>8 &&
          <g key={index}><line x1={spot.x} y1={spot.y} x2={x} y2={y}/><circle cx={spot.x} cy={spot.y} r="3"/></g>)}
      </svg>
      {view.pins.map(({x,y},index)=>{
        if(!index)return <span key="origin" aria-hidden className="tm-origin-pin" style={{left:x,top:y}}>
          <svg width="22" height="27" viewBox="0 0 22 27"><path d="M11 26C8 22 1 17 1 11a10 10 0 0 1 20 0c0 6-7 11-10 15Z"/><circle cx="11" cy="11" r="3.25"/></svg>
        </span>;
        const place=places[index-1];
        return <button key={place.id} type="button" className="tm-number-pin" style={{left:x,top:y}}
          data-hot={active===place.id} aria-label={index+' · '+place.name+' · '+t('Xem trên bản đồ')}
          onPointerEnter={()=>highlight(place.id)} onPointerLeave={()=>highlight()}
          onFocus={()=>highlight(place.id)} onBlur={()=>highlight()} onClick={()=>focus(place.id)}>
          <span>{index}</span>
        </button>;
      })}
      <a className="tm-sketch-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </>}
  </div>;
}
