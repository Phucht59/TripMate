import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const ids=['P01','P02','P03','P04','P05'];
export const blocks=['Không vướng','Tìm nơi','Xem chi tiết','Lưu','Tìm lại','Tạo chuyến','Xếp giờ','Mở lại lịch','Lỗi ứng dụng','Khác'];
export const devices=['Máy tính','Khung 390 px'];
export const outcomes=['Đã kiểm tra đúng lịch','Chưa xong','Tự dừng'];
export const resultsDir='.local/tm94/c20';
export const limit=180000;
const count=n=>Number.isInteger(n) && n>=0 && n<=999;
const time=n=>Number.isInteger(n) && n>=0 && n<=limit;

// Persist only the closed set of counters and options. Never names, notes, places or URLs.
export function entry(input){
  const {id,consent,firstTime,device,elapsedMs,saved,secondMs,observed,outcome,prompted,reentries,exits,block}=input;
  assert(ids.includes(id) && consent===true && firstTime===true && devices.includes(device));
  assert(time(elapsedMs) && count(saved) && typeof observed==='boolean');
  assert(secondMs===null || (time(secondMs) && secondMs<=elapsedMs));
  assert(saved<2 || secondMs!==null);
  assert(outcomes.includes(outcome) && blocks.includes(block) && typeof prompted==='boolean');
  assert(outcome!==outcomes[0] || saved>=2);
  assert(count(reentries) && count(exits));
  return {id,consent,firstTime,device,elapsedMs,saved,secondMs,observed,outcome,prompted,reentries,exits,block};
}
export const independent=row=>row.outcome===outcomes[0] && !row.prompted;
export function summary(rows){
  const checked=rows.map(entry);
  assert.equal(new Set(checked.map(r=>r.id)).size,rows.length);
  const finished=checked.filter(independent).length;
  return {total:checked.length,finished,target:rows.length===ids.length?finished>=4:null};
}
const seconds=ms=>ms===null?'':(ms/1000).toFixed(3);
export function csv(rows){
  summary(rows);
  const header='Mã phiên,Đồng ý tham gia,Chưa từng dùng,Thiết bị,Số điểm đã lưu,Giây đến điểm lưu thứ hai,Giây đến lịch hai điểm,Đúng ngày và giờ sau mở lại,Đã được nhắc,Số lần nhập lại,Số lần rời màn,Bước kẹt đầu tiên,Kết quả,Giây đến lúc dừng,Nguồn số lưu';
  return '\uFEFF'+[header,...rows.map(entry).map(r=>[r.id,'Có','Có',r.device,r.saved,seconds(r.secondMs),
    r.outcome===outcomes[0]?seconds(r.elapsedMs):'',r.outcome===outcomes[0]?'Có':'Không',r.prompted?'Có':'Không',
    r.reentries,r.exits,r.block,independent(r)?'Tự hoàn thành':r.prompted?'Có gợi ý':r.outcome,
    seconds(r.elapsedMs),r.observed?'Quan sát':'Phản hồi ứng dụng'].join(','))].join('\r\n')+'\r\n';
}
export async function readRows(dir=resultsDir){
  const rows=[];
  for(const id of ids){
    try{
      const row=entry(JSON.parse(await readFile(join(dir,id+'.json'),'utf8')));
      assert.equal(row.id,id);
      rows.push(row);
    }catch(error){if(error.code!=='ENOENT')throw error}
  }
  return rows;
}
export async function saveRow(data,dir=resultsDir){
  const row=entry(data);
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,row.id+'.json'),JSON.stringify(row,null,2)+'\n',{flag:'wx'});
  return summary(await readRows(dir));
}
export async function exportRows(dir=resultsDir){
  const rows=await readRows(dir);
  if(rows.length)await writeFile(join(dir,'Ket-qua.csv'),csv(rows));
  return summary(rows);
}
