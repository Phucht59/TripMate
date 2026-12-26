// Local editorial desk. No Firebase credentials, uploads or content fetched from a URL.
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync,openSync,closeSync,unlinkSync} from 'node:fs';
import {join,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {validateEdition,storyPhoto,activeStory,ideaKey} from '../../services/api/src/disc/edition.ts';
import {catalog} from '../../services/api/src/catalog.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const source=join(root,'data/discovery-v2/edition.json');
const work=join(root,process.env.TRIPMATE_DISC_DRAFT==='test'?'.local/disc-editor-qa':'.local/disc-editor');
const path=join(work,'live.json');
const preview=join(work,'preview.html');
const imagePath=src=>join(root,'apps/web/public',src);
const read=filename=>validateEdition(JSON.parse(readFileSync(filename,'utf8')));
const key=row=>ideaKey(row.place,row.id);
const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const today=()=>new Date().toISOString().slice(0,10);
function save(data){
  const next=join(work,randomUUID()+'.tmp');
  const body=JSON.stringify(validateEdition(data),null,2)+'\n';
  assert(Buffer.byteLength(body)<=262144);
  writeFileSync(next,body,{flag:'wx'});
  renameSync(next,path);
}
function audit(pack){
  const rows=pack.notes.map(row=>{
    const photo=storyPhoto(row);
    if(row.photo){
      assert(photo && existsSync(imagePath(photo.src)) && existsSync(imagePath(photo.thumb)),key(row));
    }
    const place=catalog.get(row.place);
    return {id:key(row),place:place.name,topic:row.topic,scope:row.scope,source:row.source,version:row.version,
      checked:row.checkedAt,expires:row.expires,eligible:activeStory(row,Date.now()),status:row.status,
      target:'/places/'+row.place+'?note='+row.id,save:row.idea,
      ...(photo?{image:photo.src,evidence:photo.caption,credit:photo.credit}:{gap:'Chưa có ảnh riêng phù hợp'})};
  });
  return {edition:pack.edition,digest:fingerprint(pack),author:pack.author,checked:today(),eligible:rows.filter(r=>r.eligible).length,
    places:new Set(rows.map(r=>r.place)).size,topics:new Set(rows.map(r=>r.topic)).size,illustrated:rows.filter(r=>r.image).length,rows};
}
function render(pack){
  const cards=pack.notes.map(row=>{
    const photo=storyPhoto(row);
    const tile=width=>'<article style="width:'+width+'px">'+(photo?'<img src="'+relative(work,imagePath(photo.src)).replaceAll('\\','/')+'" alt="'+escape(photo.caption)+'">':'')+
      '<small>'+escape(row.topic)+' · '+escape(catalog.get(row.place).destination)+'</small><h2>'+escape(row.idea)+'</h2><p>'+escape(row.text)+'</p></article>';
    return '<section>'+tile(172)+tile(310)+'<aside><code>'+escape(key(row))+'</code><p>'+row.status+' · v'+row.version+'</p><a rel="noreferrer" href="'+escape(row.source)+'">Kiểm nguồn</a> · '+row.checkedAt+'<p>Hạn '+row.expires+'</p>'+
      (photo?'<a rel="noreferrer" href="'+escape(photo.credit.url)+'">'+escape(photo.credit.author+' · '+photo.credit.license)+'</a>':'Thẻ chữ')+'</aside></section>';
  });
  writeFileSync(preview,'<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Duyệt ý tưởng</title>'+
    '<style>body{font:16px/1.5 system-ui;max-width:980px;margin:auto;padding:16px}section{display:flex;flex-wrap:wrap;gap:28px;padding-block:20px;border-bottom:1px solid #ccc}img{width:100%;aspect-ratio:1.35;object-fit:cover;object-position:50% 54%;border-radius:16px}h2{font-size:18px;margin:6px 0}small{color:#974214}</style><h1>Duyệt nội dung · '+pack.edition+'</h1>'+cards.join('')+'</html>');
  return preview;
}
export function desk(command='audit',arg,receipt){
  mkdirSync(work,{recursive:true});
  const fd=openSync(join(work,'lock'),'wx');
  try{
    if(command==='audit')return audit(read(arg??source));
    if(command==='init'){
      if(!existsSync(path))save(read(source));
      return audit(read(path));
    }
    const pack=existsSync(path)?read(path):read(source);
    if(command==='preview'){
      const proposed=arg?read(resolve(arg)):pack;
      const {rows,...summary}=audit(proposed);
      return {...summary,preview:render(proposed)};
    }
    if(command==='export')return pack;
    if(command==='approve'){
      const proposed=read(resolve(arg));
      const result=audit(proposed);
      assert.equal(result.digest,receipt,'Preview this exact draft before approving');
      if(fingerprint(pack)===result.digest)return result;
      assert.equal(proposed.edition,pack.edition+1,'stale revision');
      for(const old of pack.notes){
        const row=proposed.notes.find(r=>key(r)===key(old));
        assert(row,'withdraw instead of deleting '+key(old));
        if(fingerprint(old)!==fingerprint(row)){
          assert.equal(row.version,old.version+1,key(row));
          assert.deepEqual(row.options,old.options,'do not remap saved choices');
        }
      }
      for(const row of proposed.notes){
        if(row.status==='approved')assert(activeStory(row,Date.now()),'expired '+key(row));
        if(!pack.notes.some(old=>key(old)===key(row)))assert.equal(row.version,1);
      }
      save(proposed);
      return result;
    }
    assert(['withdraw','restore'].includes(command),'Use audit, init, export, preview, approve, withdraw or restore');
    const row=pack.notes.find(r=>key(r)===arg);
    assert(row && row.status!=='draft','unknown or unpublished target');
    const state=command==='withdraw'?'withdrawn':'approved';
    if(row.status!==state){
      row.status=state;row.version++;pack.edition++;
      if(state==='approved')assert(activeStory(row,Date.now()),'review expired source first');
      audit(pack);save(pack);
    }
    return audit(pack);
  }finally{closeSync(fd);unlinkSync(join(work,'lock'))}
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(desk(...process.argv.slice(2)),null,2));
}
