// Report the local catalog only. No network, analytics or QA seeds.
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {catalog, placeSchema} from '../services/api/src/catalog.ts';
import {detailSchema, placeDetail, visitorNotes} from '../services/api/src/place-detail.ts';
import {searchText} from '@tripmate/api-contract/search';

const seen=new Map();
const columns=['Điểm đến','Tên','ID','Vùng','Loại','Tên khác','Vĩ độ','Kinh độ','Nguồn tọa độ','Giờ','Vé','Ngày kiểm tra','Nguồn tham quan','Nguồn ảnh','Tác giả','Giấy phép'];
const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\n');
const rows=[];
const areas=new Map();
for(const id of visitorNotes.keys()) assert.ok(catalog.has(id),'Unknown place: '+id);
for(const [id,entry] of catalog){
  const p=placeSchema.parse(entry);
  assert.equal(id,p.id);
  const detail=detailSchema.parse(placeDetail(entry));
  if(p.coordinates)assert.ok(p.coordinatesSource,'Missing coordinate source: '+id);
  for(const ref of detail.sameArea??[]){
    assert.notEqual(id,ref.id);
    assert.equal(catalog.get(ref.id)?.destination,p.destination);
    assert.equal(catalog.get(ref.id)?.region,p.region);
  }
  const area=p.destination+' · '+p.region;
  if(!areas.has(area))areas.set(area,[]);
  areas.get(area).push(detail);
  for(const label of [p.name,...p.aliases??[]]){
    const key=searchText(area+' | '+label).replaceAll(' ','');
    assert.ok(!seen.has(key)||seen.get(key)===id,'Duplicate name or alias in '+area+': '+seen.get(key)+' and '+id);
    seen.set(key,id);
  }
  const [lat,lon]=p.coordinates??[];
  if(p.coordinates)assert.ok(Math.abs(lat)<=90 && Math.abs(lon)<=180,'Out of bounds: '+id);
  assert.ok(p.photo.startsWith('/assets/catalog/'));
  for(const file of [p.photo,p.photo.replace(/\.webp$/,'-thumb.webp')]){
    await access(new URL('../apps/web/public'+file,import.meta.url));
  }
  if(p.admission || p.hours) assert.ok(p.visitorSource && p.checkedAt,'Missing provenance: '+id);
  rows.push([p.destination,p.name,id,p.region,p.category,p.aliases?.join(' | '),lat,lon,p.coordinatesSource,p.hours,p.admission,p.checkedAt,p.visitorSource,
    p.photoCredit.url,p.photoCredit.author,p.photoCredit.license]);
}
if(process.argv.includes('--needs')){
  const headers=['Điểm đến · Vùng','Số điểm','Thiên nhiên','Văn hóa','Điểm ăn sáng','Quán cà phê','Săn mây','Lưu trú','Có gợi ý chụp ảnh','Đi lại','Có giá vé bằng tiền','Có giờ mở cửa','Gợi ý ăn sáng','Gợi ý cà phê','Gợi ý đi bộ','Gợi ý săn mây','Gợi ý chỗ ở','Điểm có giới thiệu','Nguồn gợi ý'];
  const summary=[...areas].sort(([a],[b])=>a.localeCompare(b,'vi')).map(([area,list])=>{
    const notes=list.flatMap(p=>p.notes??[]);
    const byCategory=label=>list.filter(p=>p.category===label).length;
    const byTopic=(...labels)=>notes.filter(n=>labels.includes(n.subject)).length;
    return [area,list.length,...['Thiên nhiên','Văn hóa','Ăn sáng','Cà phê','Săn mây','Lưu trú'].map(byCategory),
      list.filter(p=>p.category==='Điểm chụp ảnh'||p.notes?.some(n=>n.subject==='Chụp ảnh')).length,byCategory('Đi lại'),
      list.filter(p=>p.admissionRangeVnd || /₫/.test(p.admission??'')).length,list.filter(p=>p.hours).length,
      byTopic('Ăn sáng','Buổi sáng'),byTopic('Cà phê'),byTopic('Đi bộ','Bên hồ'),
      byTopic('Săn mây'),byTopic('Chỗ ở'),list.filter(p=>p.notes?.[0]?.text).length,
      [...new Set(notes.map(n=>n.checkedAt+' '+n.source))].join(' | ')];
  });
  console.log(csv([headers,...summary]));
}else console.log(csv([columns,...rows.sort((a,b)=>a[0].localeCompare(b[0],'vi'))]));
