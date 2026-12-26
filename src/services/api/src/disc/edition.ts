import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {z} from 'zod';
import {discoveryTopics} from '@tripmate/api-contract/social';
import {searchText} from '@tripmate/api-contract/search';
import {catalog,discoverable} from '../catalog.ts';
import {placeGallery} from '../place-gallery.ts';
import {isolated,live} from './outbox.ts';

const slug=z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(48);
const text=z.string().trim().min(3).max(100);
const sourceHosts=new Set(['hoalo.vn','dinhdoclap.gov.vn','vietnam.travel','baoquangninh.vn','hoianheritage.net','danangfantasticity.com']);
export const ideaKey=(place:string,id:string)=>place+'__'+id;
const story=z.object({
  place:slug,id:slug,subject:text,idea:text,text:z.string().trim().min(40).max(480),topic:z.enum(discoveryTopics),
  scope:z.enum(['area','here']),photo:slug.optional(),status:z.enum(['approved','withdrawn','draft']),
  version:z.number().int().positive(),source:z.url().refine(url=>{
    const u=new URL(url);
    return u.protocol==='https:' && !u.username && !u.password && !u.port && sourceHosts.has(u.hostname) && u.pathname.length>1;
  }),checkedAt:z.iso.date(),expires:z.iso.date(),
  options:z.array(z.object({id:slug,name:text}).strict()).length(2).optional(),
}).strict();
export type Story=z.infer<typeof story>;
const schema=z.object({edition:z.number().int().positive(),author:text,notes:z.array(story).max(100)}).strict();
export type Edition=z.infer<typeof schema>;
export function validateEdition(raw:unknown,now=Date.now()){
  const pack=schema.parse(raw);
  const seen=new Set<string>();
  function reserve(key:string){
    if(seen.has(key))throw Error('duplicate '+key);
    seen.add(key);
  }
  for(const row of pack.notes){
    const place=catalog.get(row.place);
    if(!place || !discoverable(place))throw Error('missing place '+row.place);
    const key=ideaKey(row.place,row.id);
    reserve(key);
    reserve('title:'+searchText(row.idea));
    reserve('body:'+searchText(row.text));
    if(Date.parse(row.checkedAt)>now || row.expires<=row.checkedAt)throw Error('invalid date '+key);
    for(const opt of row.options??[]){
      if(['both','general'].includes(opt.id))throw Error('reserved option');
      reserve(key+'/'+opt.id);
    }
    if(row.photo){
      const pic=placeGallery(row.place,true).find(p=>p.id===row.photo);
      if(!pic || pic.noteId!==row.id || pic.scope!==row.scope ||
        !pic.credit.author.trim() || !pic.credit.license.trim() || !pic.credit.url)throw Error('unverified cover '+key);
      if(/sáng|bình minh/iu.test(row.subject+' '+row.idea) && /đêm|hoàng hôn/iu.test(pic.caption))throw Error('time mismatch');
      reserve('photo:'+pic.src);
    }
  }
  return pack;
}

export const activeStory=(row:Story,now:number)=>row.status==='approved' &&
  Date.parse(row.checkedAt)<=now && now<Date.parse(row.expires);
export const editionEnabled=()=>process.env.TRIPMATE_DISC_EDITION==='on' && (isolated() || live()) &&
  process.env.TRIPMATE_DISC==='on' && process.env.TRIPMATE_VISITOR_NOTES!=='off';
// Consent survives independent rollback of the editorial pack or layout.
export const requiresPersonalization=()=>isolated() && (process.env.TRIPMATE_DISC_CONSENT==='on' ||
  process.env.TRIPMATE_DISC_EDITION==='on' || process.env.TRIPMATE_DISC_RERANK==='on');
export const editionPath=()=>resolve(process.cwd(),isolated() && process.env.TRIPMATE_DISC_DRAFT==='test'?'.local/disc-editor-qa/live.json':isolated() && process.env.TRIPMATE_DISC_DRAFT==='on'?
  '.local/disc-editor/live.json':'data/discovery-v2/edition.json');
let cached:{stamp:string;pack:Edition}|undefined;
// The CLI replaces entire snapshots atomically. Both emulator readers observe changes
// without persisting public text or stale rights in the process-shared delivery cache.
export function edition(){
  if(!editionEnabled())return;
  const path=editionPath();
  const {mtimeNs,ino,size}=statSync(path,{bigint:true});
  if(size>262144n)throw Error('edition too large');
  const stamp=[path,ino,mtimeNs,size].join('|');
  if(cached?.stamp!==stamp)cached={stamp,pack:validateEdition(JSON.parse(readFileSync(path,'utf8')))};
  return cached.pack;
}
export function currentIdeas(place:string,now=Date.now()){
  return edition()?.notes.filter(n=>n.place===place && activeStory(n,now));
}
export function storyPhoto(item:Story){
  return item.photo && process.env.TRIPMATE_PLACE_GALLERY!=='off'?placeGallery(item.place,true).find(photo=>photo.id===item.photo && photo.noteId===item.id):undefined;
}
