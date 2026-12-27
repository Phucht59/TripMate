// Generate from the GeoNames cities500 and countryInfo dumps. See data/world/README.md.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {deflateRawSync} from 'node:zlib';
import {join} from 'node:path';
import {foldLabel} from '../services/api/src/world-text.ts';

const folder=process.argv[2]??'.local/world';
const lines=file=>readFileSync(join(folder,file+'.txt'),'utf8').split(/\r?\n/).filter(x=>x&&!x.startsWith('#'));
const names=new Intl.DisplayNames(['vi'],{type:'region'});
const raw=lines('cities500').map(r=>r.split('\t')).filter(r=>r[8]&&r[1]&&Math.abs(+r[4])<=85&&Math.abs(+r[5])<=180);
raw.sort((a,b)=>+a[0]-b[0]);
const countries=lines('countryInfo').map(r=>r.split('\t')).filter(r=>r[0]!=='CS'&&r[0]!=='AN')
  .map(r=>[r[0],r[4],names.of(r[0]),r[1],r[5],[]]);
const byCountry=new Map(countries.map(r=>[r[0],r]));
const cities=[],keys=new Map();
for(const r of raw){
  const id=+r[0],pop=+r[14],cc=r[8],name=r[1],capital=r[7]==='PPLC',country=byCountry.get(cc);
  if(!country)continue;
  cities.push([id,name,cc,Math.round(+r[4]*1e5),Math.round(+r[5]*1e5),r[17]]);
  country[5].push([id,capital?1e9+pop:pop]);
  // Primary names, ASCII aliases, local spellings and alternate names for regional centers.
  const aliases=new Set([name,r[2],...(capital||pop>=100000?r[3].split(','):[])]
    .filter(s=>s&&s.length<100).map(foldLabel).filter(s=>s.length>=2||/[\p{Script=Han}\p{Script=Hiragana}]/u.test(s)));
  let index=0;
  for(const term of aliases){
    const prefix=[...term].slice(0,2).join('');
    let items=keys.get(prefix);
    if(!items){items=[];keys.set(prefix,items)}
    items.push([term,id,cc,Math.round(Math.log2(pop+1)*10)+(index++===0?50:0)+(capital?70:0)]);
  }
}
for(const c of countries)c[5]=c[5].sort((a,b)=>b[1]-a[1]).slice(0,8).map(item=>item[0]);
if(cities.length<150000||countries.length<220)throw new Error('Incomplete world directory');
const data=[],blocks=[],search=[];
let size=0;
function push(index,key,chunk){
  const zipped=deflateRawSync(JSON.stringify(chunk),{level:8});
  index.push([key,size,zipped.length]);size+=zipped.length;data.push(zipped);
}
for(let i=0;i<cities.length;i+=320)push(blocks,cities[i][0],cities.slice(i,i+320));
for(const [key,items] of keys)push(search,key,items.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:b[3]-a[3]));
const header=deflateRawSync(JSON.stringify({countries,blocks,search,count:cities.length}));
const length=Buffer.alloc(4);length.writeUInt32LE(header.length);
mkdirSync('data/world',{recursive:true});
writeFileSync('data/world/cities.bin',Buffer.concat([length,header,...data]));
console.log(cities.length,'places in',countries.filter(c=>c[5].length).length,'countries and territories',size,'bytes',search.length,'search partitions');
