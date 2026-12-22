// Report the local catalog only. No network, analytics or QA seeds.
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {catalog, placeSchema} from '../services/api/src/catalog.ts';
import {searchText} from '@tripmate/api-contract/search';

const seen=new Set();
const columns=['Điểm đến','Tên','ID','Vùng','Loại','Nguồn tọa độ','Giờ','Vé','Ngày kiểm tra','Nguồn tham quan','Nguồn ảnh','Tác giả','Giấy phép'];
const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\n');
const rows=[];
for(const [id,entry] of catalog){
  const p=placeSchema.parse(entry);
  assert.equal(id,p.id);
  const key=searchText(p.destination+' '+p.name);
  assert.ok(!seen.has(key),'Duplicate name and destination: '+id);
  seen.add(key);
  assert.ok(p.photo.startsWith('/assets/catalog/'));
  await access(new URL('../apps/web/public'+p.photo,import.meta.url));
  if(p.admission || p.hours) assert.ok(p.visitorSource && p.checkedAt,'Missing provenance: '+id);
  rows.push([p.destination,p.name,id,p.region,p.category,p.coordinatesSource,p.hours,p.admission,p.checkedAt,p.visitorSource,
    p.photoCredit.url,p.photoCredit.author,p.photoCredit.license]);
}
console.log(csv([columns,...rows.sort((a,b)=>a[0].localeCompare(b[0],'vi'))]));
