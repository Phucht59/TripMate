import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {writeFile,stat} from 'node:fs/promises';
import {run as keyboard} from './keyboard.mjs';

// Small offline test reader for the focused control, dialogs and live status changes.
// Read from Edge's accessibility API, never inject labels into the page.
export async function run(ctx){
 const {cdp,record,dir}=ctx;
 await cdp.send('Accessibility.enable');
 const changes=[],queue=[];
 let prior=new Set(),busy=false;
 async function scan(){
  if(busy)return;
  busy=true;
  try{
   const {nodes}=await cdp.send('Accessibility.getFullAXTree');
   const map=new Map(nodes.map(n=>[n.nodeId,n]));
   const words=node=>!node?'':node.role.value==='StaticText'?node.name?.value??'':(node.childIds??[]).map(i=>words(map.get(i))).join(' ').trim();
   const messages=[];
   for(const node of nodes.filter(n=>!n.ignored)){
    const role=node.role.value;
    if(role==='status' && node.properties?.some(x=>x.name==='live'&&x.value.value==='polite')){
     const value=words(node);
     if(value)messages.push({role,value});
    }
    if(role==='dialog' && node.name?.value)messages.push({role,value:node.name.value});
    if(['searchbox','button','combobox'].includes(role)&&node.properties?.some(x=>x.name==='focused'&&x.value.value===true)){
      const value=node.name?.value;
      if(value)messages.push({role,value});
    }
   }
   const keys=new Set();
   for(const {role,value} of messages){
    const k=role+'|'+value;keys.add(k);
    if(!prior.has(k))changes.push({role,value});
   }
   prior=keys;
  }finally{busy=false}
 }
 const timer=setInterval(()=>queue.push(scan()),55);
 const results=[];
 try{await keyboard({...ctx,record:async row=>{
   await scan();
   const roles=changes.reduce((acc,{role})=>({...acc,[role]:(acc[role]??0)+1}),{});
   const utterances=changes.filter(({role,value})=>role==='status'&&value.includes('Đã lưu vào thư viện') || role==='dialog');
   await record({...row,roles,utterances});
   assert.equal(utterances.filter(x=>x.role==='status').length,1);
   assert.deepEqual(utterances.filter(x=>x.role==='dialog').map(n=>n.value),['Thêm vào chuyến đi']);
   results.push(utterances.map(x=>x.value));
   changes.length=0;
  }})}finally{clearInterval(timer);await Promise.all(queue)}
 assert.deepEqual(results[0],results[1]);
 const path=resolve(dir,'reader.json'),audio=resolve(dir,'reader.wav');
 await writeFile(path,JSON.stringify(results[0]));
 const voice=execFileSync('pwsh',['-NoProfile','-File','scripts/tm94/speak.ps1','-Transcript',path,'-OutputPath',audio],{encoding:'utf8',windowsHide:true}).trim();
 const bytes=(await stat(audio)).size;assert.ok(bytes>15000);
 await record({voice,bytes,source:'Edge accessibility tree · test reader',widths:[1440,390]});
}
