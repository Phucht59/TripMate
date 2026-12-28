import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowUpRight,ChevronDown,Earth,LockKeyhole,Scan,X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useLanguage} from '@/lib/language';
import {passportMap,passportSummary,type Filters,type Memory} from './passport';
import land from './land.txt?raw';
import './passport.css';

type Wish={id:string;name:string;destination:string};
type PassportProps<T extends Memory>={
  rows:readonly T[];
  owner:boolean;
  partial:boolean;
  theme?:'classic'|'ocean'|'sunset'|'pine';
  wishes?:readonly Wish[];
  onFilter?:()=>void;
  children:(rows:T[])=>ReactNode;
};

type Option={key:string;label:string};
function Filter({value,all,title,options,onChange}:{
  value:string;all:string;title:string;options:Option[];onChange:(key:string)=>void;
}){
  return <label className="tm-pass-filter">
    <select value={value} aria-label={title} onChange={event=>onChange(event.target.value)}>
      <option value="">{all}</option>
      {options.map(({key,label})=><option key={key} value={key}>{label}</option>)}
    </select>
    <ChevronDown aria-hidden size={15}/>
  </label>;
}

// Local, equirectangular land outline. No tile provider receives the owner's
// coordinates. land.txt contains Natural Earth v5.1.2 physical land polygons
// in tenths of a degree, y inverted, with relative SVG line segments.
// https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_land.geojson
function Atlas({pins,en,selected,choose}:{
  pins:ReturnType<typeof passportSummary>['pins'];en:boolean;selected:string;choose:(id:string)=>void;
}){
  const panel=useRef<HTMLDivElement>(null);
  const [size,resize]=useState({width:0,height:0});
  const [world,setWorld]=useState(false);
  const [expanded,expand]=useState('');
  useEffect(()=>{
    const observer=new ResizeObserver(entries=>{
      const {width,height}=entries[0].contentRect;
      resize({width,height});
    });
    if(panel.current)observer.observe(panel.current);
    return ()=>observer.disconnect();
  },[]);
  const map=size.width && size.height?passportMap(pins,size.width,size.height,world):null;
  const picked=map?.clusters.find(group=>group.members[0].id===expanded);
  const toggle=en?world?'Fit places':'World map':world?'Về khu vực':'Thế giới';
  const places=en?'places':'địa điểm';
  return <div className="tm-pass-atlas">
    <div className="tm-pass-paper" ref={panel} role="group" aria-label={en?'Visited places':'Những nơi đã đến'}>
      {map && <svg viewBox={map.viewBox} preserveAspectRatio="none" aria-hidden>
        {(world?[0]:[-3600,0,3600]).map(offset=>
          <path key={offset} transform={'translate('+offset+' 0)'} fillRule="evenodd" d={land}/>)}
      </svg>}
      {map?.clusters.map(({members,x,y})=>{
        const first=members[0],multiple=members.length>1;
        const label=multiple?members.length+' '+places+' · '+first.name:first.name;
        return <button key={first.id} type="button" className="tm-pass-dot" style={{left:x,top:y}}
          aria-label={label} title={label} aria-pressed={members.some(pin=>pin.id===selected)}
          aria-expanded={multiple?first.id===expanded:undefined}
          onClick={()=>{
            if(multiple)expand(first.id===expanded?'':first.id);
            else {expand('');choose(first.id);}
          }}>
          <span>{multiple?members.length:null}</span>
        </button>;
      })}
    </div>
    <div className="tm-pass-caption">
      <span>{en?'On map':'Trên bản đồ'} · {pins.length}</span>
      <button type="button" className="tm-pass-zoom" onClick={()=>{expand('');setWorld(!world)}}>
        {world?<Scan aria-hidden size={15}/>:<Earth aria-hidden size={15}/>}{toggle}
      </button>
    </div>
    {picked && picked.members.length>1 && <div className="tm-pass-points" role="group" aria-label={picked.members.length+' '+places}>
      {picked.members.map(pin=><button type="button" key={pin.id} aria-pressed={pin.id===selected}
        onClick={()=>choose(pin.id)}><bdi>{pin.name}</bdi></button>)}
    </div>}
  </div>;
}

function Wishes({items,en}:{items:readonly Wish[];en:boolean}){
  const places=[...new Map(items.map(place=>[place.id,place])).values()];
  return <details className="tm-pass-wishes">
    <summary>
      <LockKeyhole size={15} aria-hidden/>
      <span>{en?'Places to go':'Muốn đến'} · {places.length}</span>
      <small>{en?'Only me':'Chỉ mình tôi'}</small>
      <ChevronDown size={16} aria-hidden/>
    </summary>
    {places.length>0 && <ul>
      {places.map(place=><li key={place.id}>
        <Link to={'/places/'+encodeURIComponent(place.id)}>
          <span><bdi>{place.name}</bdi>
            {place.destination && place.name!==place.destination && <small><bdi>{place.destination}</bdi></small>}
          </span>
          <ArrowUpRight size={15} aria-hidden/>
        </Link>
      </li>)}
    </ul>}
    <Link to="/profile?tab=map" className="tm-pass-edit-wishes">
      {en?'Manage on my private map':'Quản lý trên bản đồ riêng'}<ArrowUpRight aria-hidden size={16}/>
    </Link>
  </details>;
}

export function TravelPassport<T extends Memory>({rows,owner,partial,theme='classic',wishes,onFilter,children}:PassportProps<T>){
  const en=useLanguage(s=>s.language==='en');
  const [filters,update]=useState<Filters>({});
  const [point,focus]=useState('');
  const {year,years,region,countries,album,albums,pins,displayed,stats,missing}=passportSummary(rows,filters,en);
  const selected=pins.find(pin=>pin.id===point);
  const visible=selected?displayed.filter(entry=>entry.place.id===selected.id):displayed;
  function filter(next:Filters){
    update(next);
    focus('');
    onFilter?.();
  }
  function choose(id:string){
    focus(selected?.id===id?'':id);
    onFilter?.();
  }
  const title=en?'Travel passport':'Hộ chiếu du lịch';
  const metrics=[
    [stats.countries,en?stats.countries===1?'Country':'Countries':'Quốc gia'],
    [stats.destinations,en?stats.destinations===1?'Destination':'Destinations':'Điểm đến'],
    [stats.places,en?stats.places===1?'Place':'Places':'Địa điểm'],
    [stats.cards,en?stats.cards===1?'Postcard':'Postcards':'Bưu thiếp'],
  ] as const;
  return <>
    {(!!rows.length || (owner && !!wishes)) && <section className="tm-passport" data-paper={theme} aria-label={title}>
      {!!rows.length && <div className="tm-pass-book">
        <div className="tm-pass-info">
          <div className="tm-pass-title">
            <h3>{en?'Passport':'Hộ chiếu'}</h3>
            <Filter value={year} all={en?'All years':'Mọi năm'} title={en?'Year':'Năm'}
              options={years.map(key=>({key,label:key}))} onChange={year=>filter({year})}/>
          </div>
          <dl aria-live="polite" aria-atomic="true">
            {metrics.map(([count,label],i)=><div key={i}><dt>{label}</dt><dd>{count}</dd></div>)}
          </dl>
          <small>{owner?(en?'Includes your private memories':'Gồm cả kỷ niệm riêng tư'):
            (en?'Shared memories':'Kỷ niệm đã chia sẻ')}
            {partial && (en?' · Loaded cards only':' · Chỉ tính thiếp đã tải')}</small>
        </div>
        {!!pins.length && <Atlas key={JSON.stringify([year,region,album])} pins={pins} en={en} selected={selected?.id??''} choose={choose}/>}
      </div>}
      {!!missing && <small className="tm-pass-missing">{missing} {en?missing===1?'place without coordinates':'places without coordinates':'địa điểm chưa có tọa độ'}</small>}
      {owner && wishes && <Wishes items={wishes} en={en}/>}
      {!!rows.length && <div className="tm-pass-toolbar">
        <h4 aria-live="polite">{en?'Postcards':'Bưu thiếp'} <span>{visible.length}</span></h4>
        {(countries.length>1||!!region) && <Filter value={region} all={en?'All countries':'Mọi quốc gia'} title={en?'Country':'Quốc gia'}
          options={countries} onChange={country=>filter({year,country})}/>}
        {(albums.length>1 || !!album) && <Filter value={album} all={en?'All destinations':'Mọi nơi'} title={en?'Destination':'Khu vực'}
          options={albums} onChange={album=>filter({year,country:region,album})}/>}
      </div>}
      {selected && <button type="button" className="tm-pass-selection" aria-label={(en?'Remove filter · ':'Bỏ lọc · ')+selected.name}
        onClick={()=>choose('')}><bdi>{selected.name}</bdi><X aria-hidden size={15}/></button>}
    </section>}
    {children(visible)}
  </>;
}
