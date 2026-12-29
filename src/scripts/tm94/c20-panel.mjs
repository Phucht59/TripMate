import {blocks,devices,outcomes} from './c20-log.mjs';

const style=`<style>
:root{color-scheme:light dark;--ink:light-dark(#141d23,#f7f7fa);--dim:light-dark(#566269,#b2b9bd);--accent:light-dark(#b3360e,#ff996d);--rule:light-dark(#e3e5e8,#353738);--back:light-dark(#fff,#121416);background:var(--back);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
*{box-sizing:border-box}
body{max-width:35rem;margin:auto;padding:clamp(20px,5vw,44px) 22px}
header,.row,footer{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{font-size:18px;letter-spacing:-.5px;font-weight:720;margin-bottom:36px}
header svg{color:#fa6530;vertical-align:middle;margin-right:6px}
h1{font-size:clamp(24px,4vw,32px);line-height:1.2;letter-spacing:-.8px;margin:0 0 14px}
p{margin:0 0 18px}small,.quiet{color:var(--dim);font-size:14px;letter-spacing:0;font-weight:440}
.lead{font-size:19px;line-height:1.6;letter-spacing:-.18px}
button,input,select{font:inherit;color:inherit;accent-color:var(--accent)}
button,select,input[type=number]{min-height:46px;max-width:100%;border-radius:13px;cursor:pointer}
button{padding:9px 19px;border:0;background:var(--ink);color:var(--back);font-weight:600}
button:active{transform:scale(.98)}button:disabled{opacity:.5;cursor:wait}
button.minor{color:var(--dim);padding-inline:0;background:none}
select,input[type=number]{padding:8px 11px;border:1px solid var(--rule);background:var(--back);min-width:0}
input[type=number]{width:104px;cursor:text;font-variant-numeric:tabular-nums}
input[type=checkbox]{width:20px;height:20px;margin:1px 10px 0 0;flex:none}
label{display:flex;align-items:center;min-height:48px}
label.row{border-top:1px solid var(--rule);padding:8px 0}
footer{margin-top:22px;flex-wrap:wrap}
output{display:block;font-size:54px;font-weight:600;letter-spacing:-1.8px;line-height:1.2;font-variant-numeric:tabular-nums}
progress{height:6px;display:block;width:100%;margin:16px auto 28px;accent-color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
[role=alert]{color:var(--accent);margin-top:18px}
@media(max-width:450px){.row{flex-wrap:wrap;gap:6px}select{width:100%}header{margin-bottom:22px}}
@media(prefers-reduced-motion:reduce){button:active{transform:none}}
</style>`;

const html=(title,main,script)=>`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>${style}
<header><span><svg viewBox="0 0 25 25" width="25" height="25" fill="currentColor" aria-hidden="true"><path d="M2 11C4 4 11 4 24 4L15 8 2 11ZM4 23C6 15 9 11 16 10L10 16 8 22Z"/></svg>TripMate</span><small>${title}</small></header>
<main>${main}</main><p role="alert"></p><script>${script}</script></html>`;

export const brief=html('Buổi thử riêng',`<h1>Một buổi sáng ở Đà Lạt</h1>
<p class="lead">Bạn muốn đi dạo và uống cà phê vào sáng thứ Bảy, ngày 2/1/2027. Hãy chọn và lưu hai nơi, xếp chúng vào lịch buổi sáng rồi mở lại để kiểm tra.</p>
<p class="quiet">Bạn có 3 phút từ khi bấm Bắt đầu. Dùng thông tin giả. Bạn có thể dừng bất cứ lúc nào bằng cách đóng cửa sổ này.</p>
<footer><button id="start">Bắt đầu</button></footer>`,`
document.querySelector('#start').onclick=async e=>{
  e.target.disabled=true;
  await window.beginTask();
};`);

const options=list=>list.map((str,i)=>'<option value="'+i+'">'+str+'</option>').join('');
export const panel=id=>html('Quan sát · '+id,`
<form id="ready">
<h1>Trước khi giao máy</h1>
<p class="quiet">Chỉ ghi số liệu và bước vướng. Không ghi tên, lời nói, nội dung đã nhập hay ảnh màn hình.</p>
<label><input type="checkbox" required id="consent">Đồng ý tham gia và lưu kết quả ẩn danh</label>
<label><input type="checkbox" required id="first">Chưa từng dùng TripMate</label>
<label class="row">Khung trình duyệt<select id="device">${options(devices)}</select></label>
<footer><button type="button" class="minor" data-exit>Đóng</button><button id="open">Mở đề bài</button></footer>
</form>
<section id="watch" hidden>
<h1 id="phase">Đang đọc đề</h1>
<output id="clock" aria-live="off">3:00</output><progress max="180" value="0" aria-label="Thời gian đã dùng"></progress>
<p id="count">Chưa bắt đầu tính giờ</p>
<p class="quiet">Dừng khi nhìn thấy lịch đã mở lại. Đừng gợi ý cách làm. Khi hết giờ cửa sổ thử sẽ tự đóng.</p>
<footer><button class="minor" data-exit>Bỏ dữ liệu</button><button id="end" disabled>Dừng đồng hồ</button></footer>
</section>
<form id="review" hidden>
<h1>Ghi nhận lượt thử</h1><p id="elapsed"></p>
<label class="row">Số nơi đã lưu<input type="number" id="saved" min="0" max="999" required></label>
<label class="row">Giây đến nơi thứ hai<input type="number" id="second" min="0" max="180" step=".001"></label>
<label class="row">Mở lại đúng ngày, giờ và thứ tự<select id="result" required><option value="">Chọn</option>${options(outcomes)}</select></label>
<label class="row">Đã gợi ý cách làm<select id="hint" required><option value="">Chọn</option><option value="0">Không</option><option value="1">Có</option></select></label>
<label class="row">Số lần nhập lại<input type="number" id="retry" min="0" max="999" required></label>
<label class="row">Rời màn để tra thêm<input type="number" id="away" min="0" max="999" required></label>
<label class="row">Bước vướng đầu tiên<select id="block" required><option value="">Chọn</option>${options(blocks)}</select></label>
<footer><button class="minor" type="button" data-exit>Bỏ dữ liệu</button><button id="save">Lưu kết quả</button></footer>
</form>
<section hidden id="finish"><h1>Đã lưu trên máy</h1><p id="total"></p><p class="quiet">Đóng cửa sổ để kết thúc phiên. Mở lại tệp khởi động trước khi giao máy cho người tiếp theo.</p><button data-exit>Đóng</button></section>`,`
const get=id=>document.getElementById(id);
const alertText=msg=>document.querySelector('[role=alert]').textContent=msg;
const show=id=>{
  for(const el of document.querySelector('main').children)el.hidden=el.id!==id;
  alertText('');
  scrollTo(0,0);
};
for(const btn of document.querySelectorAll('[data-exit]'))btn.onclick=()=>{
  if(!(get('watch').hidden&&get('review').hidden)&&!confirm('Bỏ lượt này và không lưu dữ liệu?'))return;
  window.quitSession();
};
get('ready').onsubmit=async e=>{
  e.preventDefault();get('open').disabled=true;
  const ok=await window.prepareTask(get('consent').checked,get('first').checked,+get('device').value);
  if(!ok){alertText('Chưa mở được phiên sạch. Đóng và khởi động lại.');return}
  show('watch');
};
window.tick=(elapsed,saved,second)=>{
  get('phase').textContent='Đang quan sát';get('end').disabled=false;
  const left=Math.ceil((180000-elapsed)/1000);
  get('clock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  document.querySelector('progress').value=elapsed/1000;
  get('count').textContent='Đã lưu '+saved+' nơi'+(second===null?'':' · Đủ hai nơi sau '+second/1000+' giây');
};
get('end').onclick=()=>{get('end').disabled=true;window.stopTask()};
window.reviewTask=(ms,saved,second,expired)=>{
  show('review');
  get('elapsed').textContent=(expired?'Hết giờ · ':'Đã dừng · ')+(ms/1000).toLocaleString('vi-VN')+' giây';
  if(expired)get('result').value='1';
  get('saved').value=saved;
  get('second').max=ms/1000;
  get('second').value=second===null?'':second/1000;
};
get('review').onsubmit=async e=>{
  e.preventDefault();get('save').disabled=true;
  const val=id=>+get(id).value;
  const result=await window.recordTask({saved:val('saved'),secondMs:get('second').value===''?null:Math.round(val('second')*1000),
    outcome:val('result'),prompted:get('hint').value==='1',reentries:val('retry'),exits:val('away'),block:val('block')});
  if(!result){get('save').disabled=false;alertText('Kiểm tra số điểm, hai mốc thời gian và việc đã lưu mã phiên. Không ghi đè phiên cũ.');return}
  show('finish');
  get('total').textContent=result.total+' / 5 lượt'+(result.target===null?'':' · '+result.finished+' người tự hoàn thành trong 3 phút.');
};
`);
