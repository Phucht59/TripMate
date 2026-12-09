// Run from this directory with the repository's installed browser test dependencies.
const {chromium}=require('../../../firebase/tests/browser/node_modules/playwright-core');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const mobile=['create','compose','today','explore','place','planner','edit','overlap','feed','comments','chat','profile','downloads','dark'];
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  const base=pathToFileURL(path.join(__dirname,'frame.html')).href;
  await page.goto(base);
  const catalog=await page.evaluate(()=>frames.map(({id,title,group})=>({id,title,group})));
  const out=path.join(__dirname,'images');
  await fs.mkdir(out,{recursive:true});
  const records=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   await page.setViewportSize(viewport);
   for(const f of catalog.filter(f=>viewport.width===1440||mobile.includes(f.id))){
    await page.goto(base+'#'+f.id);
    await page.waitForFunction(id=>document.title===frames.find(f=>f.id===id).title+' · TripMate',f.id);
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    if(overflow)failures.push(f.id+' '+viewport.width+' overflow');
    const filename=f.id+'-'+viewport.width+'.png';
    await page.screenshot({path:path.join(out,filename)});
    records.push({...f,...viewport,image:'images/'+filename});
   }
  }
  await fs.writeFile(path.join(__dirname,'catalog.js'),'const catalog = '+JSON.stringify(records,null,2)+';\n');
  if(failures.length)throw Error(failures.join('\n'));
  console.log(records.length+' frames exported. All images decoded. No horizontal page overflow.');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
