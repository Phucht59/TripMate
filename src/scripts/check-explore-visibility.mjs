import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright-core';
import {createServer} from 'vite';

const phase='after';
assert(['before','after'].includes(phase));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const server=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4193,strictPort:true,hmr:false}});
const list=items=>({items,nextCursor:null});
const place={id:'hoi-an',name:'Phố cổ Hội An',destination:'Hội An',category:'Văn hóa',photo:'/assets/catalog/hoi-an.webp'};
const guide={id:'lanterns',title:'Một tối bên sông Hoài',summary:'Đi bộ qua phố cổ, đợi đèn lên rồi ghé chợ đêm.',author:{handle:'mai-an',displayName:'Mai An'},destination:'Hội An',itinerary:[{label:'Ngày 1',placeIds:[place.id]}],version:2,cover:place.photo,tips:'Đi bộ từ Chùa Cầu.'};

async function check(engine,theme){
 const dir='../docs/refinement/results/'+phase+'/'+engine.name()+'-'+theme;
 await mkdir(dir,{recursive:true});
 const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 const report={version:b.version(),theme,errors:[],states:[]};
 try{

  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:844},colorScheme:theme});
   p.setDefaultTimeout(30000);
   p.on('pageerror',e=>report.errors.push(e.message));


   const pictures=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
   const post={id:'post',kind:'photo',author:guide.author,body:'Chuyến đi cho bạn đồng hành',location:'Hội An',visibility:'followers',mediaIds:['only'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()};
   let following=true,release,requests=0;
   const gate=new Promise(resolve=>{release=resolve});
   await p.route('**/v1/**',async r=>{
    const path=new URL(r.request().url()).pathname.slice(3);
    if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
    if(path==='/community'){
     requests++;
     if(!following)await gate;
     return r.fulfill({json:list(following?[post]:[])});
    }
    if(path==='/posts/post')return following?r.fulfill({json:post}):r.fulfill({status:404,json:{code:'unavailable'}});
    if(path.includes('/media/'))return following?r.fulfill({body:pictures,contentType:'image/webp'}):r.fulfill({status:404,json:{code:'unavailable'}});
    const data={
     '/account':{profile:{handle:'linh',displayName:'Linh',tastes:[]}},
     '/profiles/mai-an':{...guide.author,following,tastes:['Đi bộ'],bio:'Dạo phố',coverId:null},
     '/places':list([place])
    };
    await r.fulfill({json:data[path]??list([])});
   });
   await p.goto('http://127.0.0.1:4193/explore');
   await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'linh',getIdToken:async()=>'local'},verified:true,generation:1})});
   await p.locator('.tm-explore-filters').getByText('Bài viết',{exact:true}).click();
   const photo=p.locator('.tm-discovery-content .tm-photo-story img');
   await photo.waitFor();await photo.evaluate(el=>el.decode());
   const url=await photo.getAttribute('src');
   const live=()=>p.evaluate(async url=>fetch(url).then(r=>r.ok,()=>false),url);
   assert(await live());
   await p.locator('.tm-discovery-content [aria-label="Thảo luận"]').click();
   const unfollow=p.getByRole('button',{name:'Bỏ theo dõi',exact:true});
   await unfollow.waitFor();
   const pending=p.waitForRequest(r=>new URL(r.url()).pathname==='/v1/community');
   await Promise.all([pending,unfollow.click()]);
   await photo.waitFor({state:'detached'});
   await p.getByText(post.body,{exact:true}).first().waitFor({state:'detached'});
   assert.equal(await p.getByText(post.body,{exact:true}).count(),0);
   assert.equal(await live(),false);
   release();
   await p.keyboard.press('Escape');
   await p.getByText('Chưa tìm thấy bài viết phù hợp.',{exact:true}).waitFor();
   assert.equal(await photo.count(),0);
   report.states.push({width,requests,detachedBeforeResponse:true,blobRevoked:true});
   await p.close();
  }
  assert.deepEqual(report.errors,[]);
  await writeFile(dir+'/unfollow.json',JSON.stringify(report,null,2)+'\n');
  console.log(engine.name(),theme,report.states.length);
 }finally{await b.close()}
}
try{
 await server.listen();
 await Promise.all((process.argv.includes("--all")?[chromium,webkit,firefox]:[chromium]).map(async engine=>{for(const theme of (process.argv.includes('--all')?['dark','light']:['dark']))await check(engine,theme)}));
}finally{await server.close()}
