// Chạy tại src/scripts/m0-flow.mjs trên bản sao 4149b3fd, trong Firebase emulators:exec.
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright-core';
import {createServer,preview} from 'vite';
assert.equal(process.env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const baseURL='http://127.0.0.1:4173',out='../flow/';
await mkdir(out,{recursive:true});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'8787',TRIPMATE_UX_TEN:'1',TRIPMATE_STORIES_ENABLED:'true',TRIPMATE_PUBLIC_BROWSING:'true',TRIPMATE_AUTH_ORIGINS:baseURL+',http://127.0.0.1:4278',VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:process.env.GCLOUD_PROJECT,VITE_FIREBASE_AUTH_EMULATOR_URL:'http://127.0.0.1:19829'});
const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{encoding:'utf8'});
const f=JSON.parse(seed.slice(seed.indexOf('{')));
const web=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4173,strictPort:true,hmr:false}});
await web.listen(); await import('./serve-beta2-demo-api.mjs');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const data={version:browser.version(),metrics:[],checks:{},errors:[]},c=data.checks;
const p=await browser.newPage({baseURL,viewport:{width:1528,height:694},locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',colorScheme:'dark'});
p.setDefaultTimeout(15000);
await p.addInitScript(()=>{window.m0=[]; for(const type of ['layout-shift','largest-contentful-paint','longtask'])new PerformanceObserver(s=>s.getEntries().forEach(e=>window.m0.push([type,Math.round(e.startTime),e.value??Math.round(e.duration),!!e.hadRecentInput]))).observe({type,buffered:true})});
p.on('pageerror',e=>data.errors.push(e.name));
const l=s=>p.locator(s),btn=s=>p.getByRole('button',{name:s,exact:true}).first(),wait=(n=550)=>p.waitForTimeout(n),shot=async s=>{await wait(220);await p.screenshot({path:out+s+'.png'})},go=async path=>{await p.goto(path);await l('.tm-shell').waitFor();await wait(900)};
const run=async(label,fn)=>{try{await fn();console.log('CHECK',label)}catch(e){console.log('STOP',label,e.message.slice(0,280));data.errors.push(label);await shot('stop-'+label)}};
let myTrip;
try{
 await p.goto('/trips');await l('[name=email]').fill(f.accounts[0]);await l('[name=password]').fill(f.password);await btn('Đăng nhập').click();await p.waitForURL('**/trips');await wait(1000);
 await p.clock.setFixedTime(new Date('2026-12-21T12:00:00+07:00'));
 await run('T01',async()=>{await go('/');c.home=new URL(p.url()).pathname;await shot('community');c.tabStyle=await l('.tm-page-tabs').evaluate(el=>[el,...el.children].map(x=>[getComputedStyle(x).backgroundColor,getComputedStyle(x).color,getComputedStyle(x).fontWeight]));c.tabs=await l('.tm-page-tabs button').evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return [b.textContent,r.left,r.right,r.height,s.fontSize,s.color]}));await btn('Tạo').click();await shot('quick');c.create=await l('.tm-create-popover a').allTextContents();await p.keyboard.press('Escape');c.focus=await p.evaluate(()=>document.activeElement.getAttribute('aria-label'));});
 await run('T02',async()=>{await p.route('**/v1/stories*',async r=>{await wait(2000);await r.continue()});await go('/community');const top=()=>l('.tm-composer-trigger').evaluate(e=>e.getBoundingClientRect().y);const y=await top();await shot('loading');await wait(2400);c.slow=[y,await top(),await p.evaluate(()=>window.m0.filter(x=>x[0]==='layout-shift'))];await p.unroute('**/v1/stories*');await shot('loaded');for(const feed of ['following','groups']){await go('/community?feed='+feed);await shot(feed)}});
 await run('T06',async()=>{await go('/explore');for(const q of ['da lat','Đà Lạt','đà lạt']){await l('.tm-explore-search input').fill(q);await wait(900);c[q]=(await l('body').innerText()).includes('Hồ Xuân Hương')};await shot('explore');const food=l('#explore-filters button').filter({hasText:'Ẩm thực'});await l('.tm-filter-toggle').click();await food.click();await wait(1000);await shot('food');c.noFood=(await l('body').innerText()).includes('Chưa tìm thấy địa điểm phù hợp');if(!await l('#explore-filters button').first().isVisible())await l('.tm-filter-toggle').click();await l('#explore-filters button').first().click();await wait(1100);await shot('unfiltered');c.restored=(await l('body').innerText()).includes('Hồ Xuân Hương')});
 await run('T08',async()=>{await go('/trips/new');await l('[name=destination]').fill('Đà Lạt');await btn('Cuối tuần tới').click();c.dates=await l('.tm-travel-dates').innerText();await shot('weekend');await l('.tm-create-submit').click();await p.waitForURL('**/planner');myTrip=new URL(p.url()).pathname;await go(myTrip);c.afterCreate=await l('main').first().innerText().then(s=>s.slice(0,220))});
 if(myTrip){
 await run('T10',async()=>{for(const [title,t] of [['Đi bộ quanh hồ','08:00'],['Ăn sáng','08:15']]){
 await l('.tm-add-day-stop:visible').first().click();const form='.tm-activity-note ';await l(form+'.tm-writing-title input').fill(title);
 if(t==='08:00'){await l(form+'.tm-slot-date').click();const d=l(form+'input[type=date]');await d.fill('2026-12-28');c.outside=await l(form+'[role=alert]').allTextContents();await shot('outside');await d.fill('2026-12-26');await l(form+'.tm-slot-date').click()}
 await l(form+'input[type=time]').fill(t);await l(form+'.tm-visit-fields summary').click();await l(form+'.tm-visit-fields input[type=number]').fill('60');await l(form+'.tm-visit-fields summary').click();
 if(t==='08:15'){await btn('Gợi ý giờ').click();c.beforeSave=await l(form.trim()).innerText();await shot('draft')}
 await btn('Thêm vào lịch').click();await l(form.trim()).waitFor({state:'hidden'});await wait()
 }
 await go(myTrip);c.planner=await l('.tm-plan-node').allInnerTexts();c.warnings=await l('.tm-overlap').allInnerTexts();await shot('planner');
 await l('.tm-plan-node').filter({hasText:'Ăn sáng'}).first().getByText('Ăn sáng',{exact:true}).first().click();await l('.tm-activity-note input[type=time]').fill('09:15');await btn('Lưu thay đổi').click();await wait();await go(myTrip);c.edited=await l('.tm-plan-node').allInnerTexts();await shot('edited')
 });
 await run('T14',async()=>{const path=myTrip.replace('/planner','/expenses');await go(path);await btn('Ghi nhanh chi phí').click();const field=l('[name=vnd-display]');c.money={};for(const v of ['','-1','0','12,5','125.000']){await field.fill(v);c.money[v]=await field.evaluate(i=>[i.value,i.validity.valid,i.validationMessage,i.form.elements.amount.value])}
 const priv=l('.tm-expense-private input');if(!await priv.isVisible())await l('.tm-expense-sheet details summary').first().click();await priv.check();
 const req=p.waitForRequest(r=>r.method()==='POST'&&r.url().includes('/expenses'),{timeout:5000}).catch(()=>null);await btn('Lưu khoản chi').click();const r=await req;await wait(800);
 if(r){c.invalid=[];for(const amount of [-1,0,null]){const resp=await p.request.post(r.url(),{headers:{authorization:r.headers().authorization},data:{...r.postDataJSON(),operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),originalAmount:amount}});c.invalid.push([amount,resp.status()])}}
 await go(path);await btn('Chỉ mình tôi').click();await wait(600);c.private=await l('.tm-expense-row').allInnerTexts();await shot('private')});
 await run('T19',async()=>{await go('/today');await shot('today');c.today=(await l('body').innerText()).slice(-520);await l('.tm-today-header summary').first().click();await l('button').filter({hasText:/^Đà Lạt$/}).first().click();await wait(1600);await shot('today-new');c.future=(await l('body').innerText()).slice(-450);await p.reload();await wait(1700);c.afterReload=(await l('body').innerText()).slice(-450)});
 }
 if(myTrip)await run('T09',async()=>{await go('/places/da-lat');await btn('Thêm vào chuyến đi').click();await l('.tm-schedule-sheet select').first().selectOption(myTrip.split('/')[2]);const day=l('.tm-calendar-pair input[type=date]');await day.fill('2026-12-28');await wait();c.badDate=await l('.tm-calendar-pair').locator('..').innerText();await shot('bad-date');await day.fill('2026-12-26');await btn('Thêm vào lịch').click();await wait(1000);await go(myTrip);c.added=await l('.tm-plan-node').allInnerTexts()});
 await run('mobile',async()=>{await p.setViewportSize({width:390,height:844});for(const [name,path] of Object.entries({community:'/community',explore:'/explore',today:'/today',planner:myTrip||'/trips/'+f.tripId+'/planner',notifications:'/notifications'})){await go(path);await shot(name+'-390');if(name==='community'){await btn('Tạo').click();await shot('quick-390');await p.keyboard.press('Escape')}}});
}finally{await writeFile(out+'result.json',JSON.stringify(data,null,2));await browser.close();await web.close();process.exit(data.errors.length?1:0)}
