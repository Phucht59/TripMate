import {existsSync,openSync,readSync} from 'node:fs';
import {resolve} from 'node:path';
import {inflateRawSync} from 'node:zlib';
import type {Place} from './catalog.ts';
import {foldLabel} from './world-text.ts';

type Country=[string,string,string,string,string,number[]];
type Block<T>=[T,number,number];
type Meta={countries:Country[];blocks:Block<number>[];search:Block<string>[];count:number};
type City=[number,string,string,number,number,string];
type Term=[string,number,string,number];

function open(){
  const path='data/world/cities.bin';
  const filename=[path,'../../'+path,'src/'+path].map(item=>resolve(item)).find(name=>existsSync(name));
  if(!filename)throw Error('Missing world directory');
  const fd=openSync(filename,'r');
  function bytes(offset:number,n:number){
    const buffer=Buffer.allocUnsafe(n);
    if(readSync(fd,buffer,0,n,offset)!==n)throw Error('Truncated world directory');
    return buffer;
  }
  const len=bytes(0,4).readUInt32LE(0);
  const index:Meta=JSON.parse(inflateRawSync(bytes(4,len)).toString());
  const countries=new Map(index.countries.map(row=>[row[0],row]));
  const keys=new Map(index.search.map(row=>[row[0],row]));
  // Only the small index and a bounded number of accessed compressed pages
  // need to be resident. The city database stays off the web client.
  const pages=new Map<number,unknown[]>();
  function load<T>(entry:Block<string|number>):T[]{
    const [,offset,length]=entry;
    const cached=pages.get(offset);
    if(cached)return cached as T[];
    const rows=JSON.parse(inflateRawSync(bytes(4+len+offset,length)).toString()) as T[];
    if(pages.size>=40)pages.delete(pages.keys().next().value!);
    pages.set(offset,rows);
    return rows;
  }
  function locate(id:number){
    const blocks=index.blocks;
    let start=0,end=blocks.length;
    while(start<end){
      const mid=(start+end)>>>1;
      if(blocks[mid][0]<=id)start=mid+1;else end=mid;
    }
    return start?load<City>(blocks[start-1]).find(c=>c[0]===id):undefined;
  }
  return {countries,keys,locate,load};
}
let db:ReturnType<typeof open>|undefined;
export function cityPlace(key:string):Place|undefined{
  if(!/^world-g[1-9]\d{0,9}$/.test(key))return;
  const data=db??=open();
  const row=data.locate(Number(key.slice(7)));
  if(!row)return;
  const [id,name,code,lat,lon,timezone]=row;
  const country=data.countries.get(code)![1];
  const url='https://www.geonames.org/'+id+'/';
  return {id:key,name,destination:name,country,countryCode:code,timezone,region:'Quốc tế',
    category:'Thành phố',photo:'/assets/pins/walk.svg',coordinates:[lat/1e5,lon/1e5],coordinatesSource:url,
    photoCredit:{title:name,author:'GeoNames',license:'CC BY 4.0',url},hours:null,admission:null,checkedAt:null};
}

const aliases:Record<string,string>={ 'nhat ban':'jp','anh quoc':'gb',anh:'gb',uk:'gb',my:'us','hoa ky':'us','trung quoc':'cn',
  uae:'ae','xinh ga po':'sg',singapo:'sg','新加坡':'sg','日本':'jp','中国':'cn','中國':'cn',[foldLabel('한국')]:'kr',[foldLabel('대한민국')]:'kr',[foldLabel('ประเทศไทย')]:'th', 'bac kinh':'beijing','thuong hai':'shanghai','dong kinh':'tokyo','dai bac':'taipei',
  'dai loan':'tw','han quoc':'kr','duc':'de','phap':'fr','thai lan':'th','xi ngap po':'singapore',
  'hong kong':'hk','hong kong sar':'hk','ha lan':'nl','uc':'au','y':'it','thuy si':'ch'};
export function searchCities(value:string){
  const data=db??=open();
  const q=foldLabel(value),label=/^[A-Z]{2}$/.test(value)&&data.countries.has(value)?q:Object.hasOwn(aliases,q)?aliases[q]:q;
  if(!label)return [];
  const results=new Map<number,number>();
  const add=(id:number,score:number)=>results.set(id,Math.max(results.get(id)??-1,score));
  for(const [code,name,vi,three,,ids] of data.countries.values()){
    const terms=[foldLabel(name),foldLabel(vi),code.toLowerCase(),three.toLowerCase()];
    if(terms.includes(label))ids.forEach((id,i)=>add(id,1350-i));
    else if(label.length>=3 && terms.slice(0,2).some(t=>t.startsWith(label)))ids.slice(0,2).forEach((id,i)=>add(id,430-i));
  }
  const block=data.keys.get([...label].slice(0,2).join(''));
  if(block)for(const [term,id,cc,score] of data.load<Term>(block)){
    if(term===label)add(id,800+score);
    else if(term.startsWith(label))add(id,(term.startsWith(label+' ')?300:100)+score-Math.min(100,term.length));
    else if(label.startsWith(term+' ')){
      const country=data.countries.get(cc)!;
      const suffix=label.slice(term.length+1);
      if(country.slice(0,4).some(n=>foldLabel(n as string)===suffix))add(id,1000+score);
    }
  }
  return [...results].sort((a,b)=>b[1]-a[1]).slice(0,8).flatMap(([id])=>cityPlace('world-g'+id)??[]);
}
