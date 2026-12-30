import {useLocation,useNavigate} from 'react-router-dom';
import type {Location} from 'react-router-dom';

// Keep the catalogue/scroll key constant while a sheet is open. The router
// still owns idx, so browser Back, Forward, Escape and swipe agree.
export function pageEntry(location:Location){
  const layer=location.state?.tmLayer;
  return layer?.path===location.pathname+location.search && typeof layer.entry==='string'
    ? layer.entry as string : location.key;
}
export function usePageLayer(name:string){
  const location=useLocation(),navigate=useNavigate();
  const {pathname,search,hash,state}=location;
  const path=pathname+search;
  const item=state?.tmLayer?.path===path ? state.tmLayer : undefined;
  const stack:string[]=Array.isArray(item?.stack)?item.stack:[];
  const open=stack.includes(name);
  const top=stack.at(-1);
  function change(show:boolean,replaceTop=false){
    if(show===open)return;
    if(!show){
      if(top!==name)return;
      if(window.history.state?.idx>0){navigate(-1);return}
      navigate({pathname,search,hash},{replace:true,state:{...state,tmLayer:undefined},preventScrollReset:true});
      return;
    }
    const replace=replaceTop && !!top;
    const layers=replace?stack.slice(0,-1):stack;
    navigate({pathname,search,hash},{state:{...state,tmLayer:{path,entry:pageEntry(location),stack:[...layers,name]}},replace,preventScrollReset:true});
  }
  return {open,change,top};
}
