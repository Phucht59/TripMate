// Read-only check of the Android measurements. No credentials or network.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const root=new URL('./',import.meta.url);
const files=readdirSync(root).filter(f=>f.endsWith('.json')&&f!=='motion.json').sort();
const expected=['reload.json'];
for(const [prefix,variants] of Object.entries({
  before:['plain','still','static','base'],
  memo:['base','fade','scale','cross','static'],
  swift:['trace','ready','base'],
  host:['base','base','base','trace']
})){
  variants.forEach((v,i)=>expected.push(prefix+'-'+i+'-'+v+'.json'));
}
assert.deepEqual(files,expected.sort());
const motion=JSON.parse(readFileSync(new URL('motion.json',root),'utf8'));
assert.deepEqual(motion.failures,[]);
assert.equal(motion.clipped,0);
assert.equal(motion.runs.length,24);
assert.equal(motion.history.length,8);
for(const engine of ['edge','chrome','firefox','webkit']){
  for(const width of [1440,390,568]){
    for(const reduced of [true,false]){
      const run=motion.runs.find(r=>r.engine===engine&&r.width===width&&r.reduced===reduced);
      assert(run?.open.inside&&run.dismiss.focus&&!run.dismiss.expanded);
      assert(reduced?run.open.ms<1:run.open.ms===230);
      assert.equal(run.items.length,4);
      assert(run.items.every(i=>i.focusVisible&&!i.clipped&&i.width>=44&&i.height>=44));
    }
    if(width!==568){
      const back=motion.history.find(r=>r.engine===engine&&r.width===width);
      assert(back?.selected&&back.focus&&back.panels===0);
    }
  }
}
const round=x=>Math.round(x*10)/10;
const lines=[];
for(const file of files){
  const data=JSON.parse(readFileSync(new URL(file,root),'utf8'));
  assert(data.profileComplete);
  assert.deepEqual(data.errors,[]);
  assert.equal(data.chrome,'Chrome/124.0.6367.219');
  assert(data.steps.find(s=>s.name==='search')?.ime);
  assert.equal(data.signIn,200);
  const trials=data.trials;
  if(file.startsWith('host-'))assert.match(data.renderer,/NVIDIA GeForce GTX 1650/);
  if(file.endsWith('-trace.json')){
    const raster=data.engine.filter(([,name])=>name==='RasterDecoderImpl::DoEndRasterCHROMIUM');
    assert(raster.length);
    assert.equal(Math.max(...raster.map(r=>r[3])),file.startsWith('host-')?30:641.3);
  }
  if(file!=='reload.json')assert.equal(trials[0].name,'0-'+file.split('-')[2].slice(0,-5)+'-open');
  assert.equal(trials.length,file==='reload.json'?28:4);
  for(const [i,t] of trials.entries()){
    const open=i%2===0;
    assert(t.name.endsWith(open?'open':'close'));
    if(open&&!t.name.startsWith('warm')){
      assert.equal(t.surface.width,412);
      assert.equal(t.surface.height,765);
      assert.equal(t.surface.items,11);
      assert.equal(t.surface.query,'da lat');
    }
    const type=open?'click':'keydown';
    const event=t.events.find(e=>e[0]===type);
    assert.equal(event[1],open?'button':'menu');
    assert.equal(event[3],t.dispatch);
    const target=open?'menu':'button';
    assert(t.events.some(e=>e[0]==='focusin'&&e[1]===target));
    const mutation=t.mutations.find(m=>m[1]===(open?'active':'inert'));
    assert(mutation&&mutation[0]>=t.dispatch);
    if(!open)assert.equal(t.mutations.at(-1)[1],'absent');
    const intervals=t.frames.slice(1).map(([time],j)=>round(time-t.frames[j][0]));
    assert.equal(t.max,Math.max(...intervals));
    const input=t.entries.find(e=>e.kind==='event'&&e.name===type);
    const slow=t.entries.filter(e=>e.kind==='longtask');
    lines.push([file,t.name,round(mutation[0]-t.dispatch),input?.exec??'',input?.duration??'',t.max,slow.length].join(','));
  }
}
assert.equal(lines.length,92);
console.log('file,action,dispatchToDomMs,handlerMs,eventTimingMs,largestRafGapMs,longTasks');
console.log(lines.join('\n'));
