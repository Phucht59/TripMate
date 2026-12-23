// The QA process is the only client. Record deltas around awaited operations.
// No document identifiers, identity data or method arguments cross this boundary.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';

const file=process.env.TRIPMATE_SCAN_FILE;
const fields=['start','scans','entries','tested','builds','entities','ruleBatches','ruleRefs'];
if(file){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
  assert.equal(readFileSync(file)[0],0,'Missing probe marker');
}
export function scanWindow(){
  if(!file)return ()=>undefined;
  const start=statSync(file).size;
  return ()=>{
    const buf=readFileSync(file);
    assert(!buf.includes(127),'Probe not compatible');
    const values=Object.fromEntries(fields.slice(1).map(k=>[k,0]));
    for(const byte of buf.subarray(start)){
      assert(byte>0&&byte<fields.length,'Unexpected probe event');
      values[fields[byte]]++;
    }
    assert.equal(values.entries,values.tested,'incomplete candidate evaluation');
    return values;
  };
}
