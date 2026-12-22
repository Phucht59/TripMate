import {tripStop} from '@tripmate/api-contract';
import {ideaSourceQuery} from '@tripmate/api-contract/journey';

// A pasted link is a local identifier. Never request the pasted URL or
// forward search parameters, tracking tags, credentials or fragments.
export function parseIdeaLink(raw:string,currentOrigin:string){
  const input=raw.trim();
  if(!input || input.length>2048 || /[\\\s]/u.test(input))return null;
  try{
    const url=new URL(/^heytripmate\.me\//i.test(input)?'https://'+input:input);
    if(url.username||url.password||(url.origin!==currentOrigin && url.origin!=='https://heytripmate.me'))return null;
    const match=/^\/(posts|places)\/([^/]+)\/?$/.exec(url.pathname);
    if(!match)return null;
    const parsed=ideaSourceQuery.safeParse({kind:match[1]==='posts'?'post':'place',id:match[2]});
    return parsed.success?parsed.data:null;
  }catch{return null;}
}

// Extract a single explicit pin or place label locally. A camera centre, a
// short URL or an itinerary is never resolved by following a pasted link.
export type MapPinDraft={source:'Google Maps'|'OpenStreetMap';name:string;coordinates?:[number,number]};
export function mapPin(raw:string):MapPinDraft|null{
  const input=raw.trim();
  if(input.length>2048 || !/^https:\/\//i.test(input) || /[\\\s]/u.test(input))return null;
  try{
    const {hostname,port,username,password,pathname,searchParams:q}=new URL(input);
    if(username || password || port)return null;
    function point(source:MapPinDraft['source'],value:string):MapPinDraft|null{
      const pair=/^(-?\d{1,2}(?:\.\d{1,8})?),\s*(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(value);
      if(!pair)return null;
      const result=tripStop.shape.coordinates.safeParse([+pair[1],+pair[2]]);
      return result.data ? {source,name:'',coordinates:result.data} : null;
    }
    if(['openstreetmap.org','www.openstreetmap.org'].includes(hostname) && pathname==='/' &&
        q.getAll('mlat').length===1 && q.getAll('mlon').length===1){
      return point('OpenStreetMap',q.get('mlat')+','+q.get('mlon'));
    }
    if(!['www.google.com','google.com','maps.google.com'].includes(hostname))return null;
    if(!/^\/maps(?:\/search)?\/?$/.test(pathname) && !(hostname==='maps.google.com' && pathname==='/'))return null;
    const values=[...q.getAll('q'),...q.getAll('query')];
    if(values.length!==1 || q.has('query_place_id') || q.has('destination'))return null;
    const value=values[0].trim().normalize('NFC');
    if(!value || value.length>120 || /[\p{Cc}\p{Cf}\uFFFD]/u.test(value))return null;
    if(!/\p{L}/u.test(value))return point('Google Maps',value);
    if(!/^[\p{L}\p{M}\d ,.'’()\-–]+$/u.test(value) || /^\s*-?\d+\.\d+,/u.test(value))return null;
    return {source:'Google Maps',name:value};
  }catch{return null;}
}
