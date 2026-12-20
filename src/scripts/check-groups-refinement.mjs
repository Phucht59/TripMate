import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const variant=process.argv[2]||'after';
assert(['before','after'].includes(variant));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4197,strictPort:true,hmr:false}});
async function run(engine,theme){
const out='../docs/refinement/groups/'+variant+'/'+engine.name()+'-'+theme;
await mkdir(out,{recursive:true});
const b=await engine.launch(engine===chromium?{channel:"msedge"}:{});
try{

 const p=await b.newPage({viewport:{width:1536,height:800},colorScheme:theme});
 p.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');

 const author={handle:'mai-an',displayName:'Mai An'};
 const list=items=>({items,nextCursor:null});
 const report={browser:b.version(),theme,errors,cases:[]};

 const me={handle:'linh',displayName:'Linh',tastes:[]};
 const group={id:'team',kind:'trip',title:'Miền Trung · 5 ngày 4 đêm',members:[me,author],canManage:false};
 const post={id:'private-one',kind:'photo',author,body:'Gặp nhau bên sông Hoài',visibility:'private',groupId:'team',mediaIds:['one'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 let following=false;
 await p.route('**/v1/**',async r=>{
 const url=new URL(r.request().url()),path=url.pathname.slice(3);
 if(path.includes('/media/'))return r.fulfill({body:img,contentType:'image/webp'});
 if(path==='/profiles/mai-an/follow'){following=r.request().postDataJSON().enabled;report.cases.push(following);return r.fulfill({json:{ok:true}})}
 const json=({'/account':{profile:me},'/inbox':list([group]),'/inbox/team':group,'/community':list(url.searchParams.get('handle')==='mai-an'||url.searchParams.get('groupId')==='team'?[post]:[]),'/profiles/mai-an':{...author,groupId:'team',following,tastes:[]},'/capabilities':{stories:true,media:true}})[path]??list([]);
 await r.fulfill({json});
 });
 const shot=name=>p.screenshot({path:out+'/'+name+'.png'});
 await p.goto('http://127.0.0.1:4197/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 await p.locator('.tm-desktop-nav a[href="/inbox"]').click();
 if(!p.url().includes('/inbox/team'))await p.locator('.tm-thread-link').first().click();
 const member=p.locator('.tm-inbox-member[href="/u/mai-an"]:visible').first();
 await p.locator('.tm-inbox-conversation-heading').waitFor();
 if(!await member.isVisible())await p.getByRole('button',{name:'Mở thông tin',exact:true}).click();
 await member.waitFor();await member.click();
 await p.locator('.tm-profile-story img').first().waitFor();
 await p.waitForTimeout(350);
 const button=name=>p.getByRole('button',{name,exact:true});
 report.follow=await button('Theo dõi').count();
 await shot('profile');
 await p.setViewportSize({width:320,height:760});
 await p.waitForTimeout(350);await shot('small');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(variant==='after'){
 await button('Theo dõi').click();await button('Bỏ theo dõi').waitFor();
 await button('Bỏ theo dõi').click();await button('Theo dõi').waitFor();
 assert.deepEqual(report.cases,[true,false]);
 await p.getByRole('link',{name:'Bài viết nhóm',exact:true}).click();
 await p.getByText(post.body,{exact:true}).waitFor();
 }
 await p.locator('.tm-mobile-bottom a[href="/community"]').click();
 await button('Đang theo dõi').click();
 await p.waitForTimeout(350);await shot('following');
 assert.equal(await p.getByText(post.body,{exact:true}).count(),0);
 report.groups=await button('Nhóm').count();
 if(variant==='after'){
 await button('Nhóm').click();
 await p.getByText(group.title,{exact:true}).waitFor();
 await shot('groups');assert(await button('Nhóm').evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
 await p.getByText(group.title,{exact:true}).click();
 await p.getByText(post.body,{exact:true}).waitFor();
 await p.waitForTimeout(350);await shot('group');
 await p.goBack();await p.getByText(group.title,{exact:true}).waitFor();
 await button('Dành cho bạn').click();await p.waitForTimeout(200);
 assert.equal(await p.getByText(post.body,{exact:true}).count(),0);
 }
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(engine.name(),theme,report);
 assert.deepEqual(errors,[]);
}finally{await b.close()}
}
try{
 await srv.listen();
 await Promise.all((process.argv.includes('--all')?[chromium,webkit,firefox]:[chromium]).map(async engine=>{
 for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await run(engine,theme)
 }));
}finally{await srv.close()}