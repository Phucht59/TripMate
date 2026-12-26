import {onboard} from './staff.mjs';

// --preview-smoke must never block on a human, even with inherited environment variables.
export function manualAdmin(args=process.argv.slice(2),env=process.env){
  return args.length===1 && args[0]==='--preview' &&
    env.TRIPMATE_TM94_INTERACTIVE==='on' && env.TRIPMATE_TM94==='admin' &&
    env.TRIPMATE_ADMIN==='on' && env.VITE_TRIPMATE_ADMIN==='on' &&
    env.GCLOUD_PROJECT==='demo-tripmate-foundation';
}

const roles=['Người báo thứ nhất','Tác giả bài mẫu','Người báo thứ hai','Hỗ trợ miền Bắc','Kiểm duyệt',
  'Biên tập địa điểm','Phân tích','Điều phối vận hành','Duyệt độc lập','Quản trị quyền'];

const buttons=(start,end)=>roles.slice(start,end).map((label,i)=>
  `<button type="button" data-index="${i+start}">${label}${start===3?`<span>UX${i+4}</span>`:''}</button>`).join('');

const launcher=`<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Phiên thử TripMate Admin</title>
<style>
  :root{color-scheme:light dark;font:16px/1.5 system-ui,sans-serif;--accent:light-dark(#a23712,#ffb69a)}
  body{max-width:48rem;padding:clamp(1rem,5vw,3rem);margin:auto}
  h1{font-size:clamp(1.6rem,5vw,2.25rem);letter-spacing:-.035em;margin:0} h2{font-size:1rem;margin:1.35rem 0 .6rem}
  section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.6rem}
  button{display:flex;align-items:center;text-align:left;justify-content:space-between;gap:8px;min-height:48px;padding:.7rem .95rem;font:inherit;font-weight:550;border:0;border-radius:14px;cursor:pointer;color:CanvasText;background:color-mix(in srgb,CanvasText 7%,Canvas)}
  button:hover{background:color-mix(in srgb,var(--accent) 12%,Canvas)}
  button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
  button:disabled{cursor:wait;opacity:.6} button span{font-size:.8rem;color:var(--accent)}
  footer{margin-top:1.6rem;border-top:1px solid color-mix(in srgb,CanvasText 20%,Canvas)}
  #exit{background:var(--accent);color:Canvas}
</style>
<main><h1>Phiên thử TripMate Admin</h1>
<p>Mỗi tài khoản có cửa sổ riêng. Chọn lại để quay về cửa sổ đã mở. Giữ các cửa sổ trong suốt lượt thử.</p>
<h2>Nhân viên · Mở lần đầu trong 15 phút</h2>
<section>${buttons(3,10)}</section>
<h2>Thành viên · Cùng một bài đăng mẫu</h2>
<section>${buttons(0,3)}</section>
<footer><p role="status">Dữ liệu chỉ tồn tại trên máy trong lượt thử này. Đóng bảng này để dừng tất cả phiên.</p>
<button id="exit" type="button">Kết thúc lượt thử</button></footer></main>
<script>
  const buttons=document.querySelectorAll('[data-index]');
  for(const button of buttons)button.addEventListener('click',async()=>{
    for(const b of buttons)b.disabled=true;
    const status=document.querySelector('[role=status]');
    status.textContent='Đang mở cửa sổ…';
    try{status.textContent=await window.openDemo(Number(button.dataset.index))}
    catch{status.textContent='Chưa mở được. Hãy kết thúc và chạy lại lượt thử.'}
    finally{for(const b of buttons)b.disabled=false}
  });
  document.querySelector('#exit').addEventListener('click',()=>window.endDemo());
</script></html>`;

// The launcher is an isolated blank page. No account tokens, passwords or staff
// APIs are exposed to the page. Every staff login goes through the normal gate.
export async function openAdminPreview({p,login,verify,postId}){
  const browser=p.context().browser();
  const panel=await browser.newPage({viewport:null});
  await panel.route('**/*',route=>route.abort());
  const windows=new Map();
  const trusted=({frame})=>frame===panel.mainFrame() && panel.url()==='about:blank';
  let stop;
  const done=new Promise(resolve=>{stop=resolve});
  panel.once('close',stop);
  await panel.exposeBinding('endDemo',source=>{if(trusted(source))stop()});
  await panel.exposeBinding('openDemo',async(source,index)=>{
    if(!trusted(source) || !Number.isInteger(index) || index<0 || index>=roles.length)return;
    let page=windows.get(index);
    if(page?.isClosed())return 'Cửa sổ đã đóng. Kết thúc và chạy lại để tạo phiên mới.';
    if(!page){
      if(index<3){
        page=index===0?p:(await login(index)).tab;
        await page.goto('/posts/'+postId);
      }else{
        const staff=await onboard(login,verify,index);
        page=staff.tab;
      }
      windows.set(index,page);
    }
    await page.bringToFront();
    return 'Đã mở · '+roles[index];
  });
  await panel.setContent(launcher);
  await panel.bringToFront();
  console.log('Đã mở bảng Phiên thử TripMate Admin. Chọn Kết thúc lượt thử hoặc đóng bảng để dừng.');
  await done;
}
