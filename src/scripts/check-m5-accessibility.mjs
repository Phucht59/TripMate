import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function verifyAccessibility({p,f,c,wait,shot,data}){
  const script=await readFile('.local/polish/node_modules/axe-core/axe.min.js','utf8');
  const routes=[
    ['community','/community','.tm-feed-entry'],
    ['explore','/explore','.tm-moment[data-kind=place]'],
    ['place','/places/da-lat','main h1'],
    ['trips','/trips','.tm-trip-hub-card'],
    ['planner','/trips/'+f.tripId+'/planner','.tm-trip-workspace[data-role=OWNER]'],
    ['expenses','/trips/'+f.tripId+'/expenses','#trip-transfers'],
    ['today','/today','.tm-today-header time'],
    ['members','/trips/'+f.tripId+'/members','.tm-trip-workspace[data-role=OWNER]'],
    ['inbox','/inbox','.tm-inbox-list'],
    ['settings','/settings','.tm-settings-grid'],
  ];
  const scan=async(name,width,theme)=>{
    const result=await p.evaluate(async()=>{
      const report=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
      return {axe:report.testEngine.version,overflow:document.documentElement.scrollWidth-innerWidth,
        pass:report.passes.length,incomplete:report.incomplete.map(i=>[i.id,i.nodes.length]),
        review:report.incomplete.map(i=>({id:i.id,samples:i.nodes.slice(0,3).map(n=>({
          selector:n.target.join(' ').replace(/[a-f0-9]{20,}/gi,'<id>'),reason:n.failureSummary?.slice(0,200)}))})),
        violations:report.violations.map(v=>({id:v.id,count:v.nodes.length,
          samples:v.nodes.slice(0,6).map(n=>({selector:n.target.join(' ').replace(/[a-f0-9]{20,}/gi,'<id>'),reason:n.failureSummary?.slice(0,260)}))}))};
    });
    console.log(name,width,theme,result.overflow,result.violations.map(v=>v.id+' '+v.count).join(' '));
    data.metrics.push({name,width,theme,...result});
    if(result.violations.length || result.overflow)await shot(name+'-'+width+'-'+theme);
  };
  const keyboard=[];
  for(const [width,theme] of [[1440,'light'],[390,'dark'],[1440,'dark'],[390,'light']]){
    await p.setViewportSize({width,height:width>400?900:844});
    await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    for(const [name,path,selector] of routes){
      await p.goto(path);
      await p.locator(selector).first().waitFor();await wait(480);
      await p.locator('html[data-theme='+theme+']').waitFor({state:'attached'});
      await p.addScriptTag({content:script});
      await scan(name,width,theme);
      if(name==='community'){
        const trigger=p.getByRole('button',{name:'Tạo',exact:true}).first();
        await trigger.focus();await p.keyboard.press('Enter');await p.locator('.tm-create-popover').waitFor();
        await scan('create',width,theme);
        await p.keyboard.press('Escape');await p.locator('.tm-create-popover').waitFor({state:'hidden'});
        assert(await trigger.evaluate(e=>e===document.activeElement));
      }
      if(name==='explore'){
        await p.emulateMedia({colorScheme:theme,forcedColors:'active',reducedMotion:'reduce'});
        await p.locator('.tm-skip-link').focus();
        await p.keyboard.press('Enter');
        await p.waitForFunction(()=>document.activeElement?.id==='main-content');
        await p.keyboard.press('Tab');await wait(140);
        const focus=await p.evaluate(()=>{
          const el=document.activeElement,box=el.getBoundingClientRect(),css=getComputedStyle(el);
          return {focused:el.matches(':focus-visible'),inMain:!!el.closest('main'),top:Math.round(box.top),height:Math.round(box.height),outline:css.outlineWidth};
        });
        keyboard.push({theme,width,...focus});assert(focus.focused && focus.inMain && focus.height>0);
        await shot('contrast-'+width+'-'+theme);
        await p.emulateMedia({colorScheme:theme,forcedColors:'none',reducedMotion:'reduce'});
      }
    }
  }
  c.keyboard=keyboard;
  c.violations=data.metrics.reduce((n,r)=>n+r.violations.length,0);
  assert.equal(data.metrics.length,44);
  assert.equal(c.violations,0);
  assert(data.metrics.every(r=>r.overflow===0 && r.pass>0));
}
