// Only static public assets. No media store access or end-user inputs.
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const catalog=new URL('../../apps/web/public/assets/catalog/',import.meta.url);
const index=new URL('../../apps/web/src/features/catalog-images.json',import.meta.url);
const output=new URL('../../services/api/src/disc/catalog-covers.ts',import.meta.url);
const map=[];
for(const path of Object.keys(JSON.parse(await readFile(index,'utf8'))).sort()){
  assert.match(path,/^\/assets\/catalog\/[\w-]+\.webp$/);
  const name=path.split('/').at(-1);
  for(const file of [name,name.replace('.webp','-thumb.webp')]){
    const key=createHash('sha256').update(await readFile(new URL(file,catalog))).digest('hex');
    map.push("  ['"+key+"','"+path+"'],");
  }
}
const code=['// Generated from public files by scripts/disc/catalog-covers.mjs.',
  'const covers=new Map<string,string>([',...map,']);',
  'export function catalogCover(checksum?:string){return checksum?covers.get(checksum):undefined}',''].join('\n');
if(process.argv.includes('--write'))await writeFile(output,code);
else assert.equal((await readFile(output,'utf8')).replaceAll('\r\n','\n'),code);
console.log('Public assets checked',map.length);
