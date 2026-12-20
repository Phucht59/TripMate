import {readFile} from 'node:fs/promises';

export async function openFixture(p,social,origin='http://127.0.0.1:4188'){
 const img=await readFile('apps/web/public/assets/catalog/hoi-an.webp');
 // A 3:1 crop of the local CC0 bay photograph exercises the panorama layout.
 const wide=social ? Buffer.from(await p.evaluate(async bytes=>{
   const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:'image/webp'}));
   const canvas=document.createElement('canvas');
   canvas.width=960;canvas.height=320;
   canvas.getContext('2d').drawImage(bitmap,0,-160);
   return canvas.toDataURL('image/png').split(',')[1];
 },(await readFile('apps/web/public/assets/catalog/ha-long.webp')).toString('base64')),'base64'):null;
 let saved=false,following=false;const writes=[];
 const author={handle:'mai-an',displayName:'Mai An',tastes:[],bio:'',coverId:null};
 const direct={id:'direct',kind:'direct',participant:author};
 let thirdReads=0, withdrawn=false;
 const post={id:'post-one',kind:'photo',author,body:'Những ngày đi dọc Việt Nam. '+ 'Đi bộ từ Chùa Cầu ra sông Hoài, nhớ dành thời gian ghé mấy tiệm nhỏ bên đường. '.repeat(14),location:'Vịnh Hạ Long',visibility:'public',mediaIds:['one','two','three','four','five'],placeIds:[],trip:null,heartCount:2,hearted:false,createdAt:Date.now()-60000};
 const second={...post,id:'post-two',visibility:'followers',location:'Riêng tư',mediaIds:['one']};
 const list=items=>({items,nextCursor:null});
 await p.route('**/v1/**',async r=>{
 const path=new URL(r.request().url()).pathname.slice(3);
 await new Promise(ok=>setTimeout(ok,45));
 if(withdrawn && path.startsWith('/posts/post-one'))return r.fulfill({status:404,json:{code:'not_found'}});
 if(withdrawn && path==='/community')return r.fulfill({json:list([])});
 if(path==='/trips/central/apply'){
   const input=r.request().postDataJSON();
   writes.push(input);
   return r.fulfill({json:{operationId:input.operationId,status:'confirmed',revision:1}});
 }
 if(path==='/posts/post-one/media/three')thirdReads++;
 if(path==='/inbox' && r.request().method()==='POST')return r.fulfill({json:{id:'direct'}});
 if(social&&path.endsWith('/media/four'))return r.fulfill({body:await readFile('apps/web/public/assets/catalog/thien-mu.webp'),contentType:'image/webp'});
 if(wide&&path.endsWith('/media/five'))return r.fulfill({body:wide,contentType:'image/png'});
 if(path.includes('/media/')||path.endsWith('/photo')){

 await new Promise(ok=>setTimeout(ok,500));return r.fulfill({body:path.endsWith("two")?await readFile("apps/web/public/assets/catalog/da-lat.webp"):path.endsWith("three")?await readFile("apps/web/public/assets/catalog/ha-long.webp"):img,contentType:'image/webp'})}
 if(path.startsWith('/saved/')){
 if(r.request().method()==='PUT'){saved=!saved;return r.fulfill({json:{ok:true}})}
 return r.fulfill({body:saved?'{"id":"post-one"}':'null',contentType:'application/json'})
 }
 if(path.endsWith('/follow'))following=r.request().postDataJSON().enabled;
 const json=({
 '/profiles/mai-an/featured-guide':{guide:null},
 '/inbox/direct':direct,
 '/inbox':list([direct,{kind:'trip',id:'room',tripId:'central',members:[author],title:'Miền Trung'}]),
 '/trips/central':{trip:{id:'central',revision:1,state:'OPEN',title:'Đi biển',startDate:'2027-01-01',endDate:'2027-01-05'},role:'OWNER',activities:[{id:'other',title:'Ăn tối',date:'2027-01-02',time:'18:30'}]},
 '/trips/central/suggestions':list([{id:'idea',hasPhoto:social,title:'Hải đăng',votes:2,status:'pending'}]),
 '/account':{profile:{handle:'reader',displayName:'Linh',tastes:[]}},'/community':list([post,second]),'/posts/post-two':second,'/posts/post-one':post,'/profiles/mai-an':{...author,following},'/capabilities':{stories:true,media:true},'/stories':list([{id:'today',author,caption:'Hẹn ở phố đèn lồng.',expiresAt:Date.now()+600000}]),'/posts/post-one/heart':{hearted:true,heartCount:3}})[path]||list([]);
 await r.fulfill({json});
 });

 await p.goto(origin+'/community');
 await p.evaluate(async()=>{const {useSession}=await import('/src/lib/session.ts');useSession.setState({user:{uid:'reader',getIdToken:async()=>'local'},verified:true,generation:1})});
 return {post,writes,get thirdReads(){return thirdReads},withdraw(){withdrawn=true}};
}
