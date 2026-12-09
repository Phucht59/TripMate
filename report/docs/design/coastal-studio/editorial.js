// Screen compositions for the travel and community design frames.
function tripInvitation() {
  return `<div class="trip-invite">
    <figure class="trip-cover">${photo('bay')}<figcaption><span>${ic('pin')} Marina Bay</span><h2>Singapore</h2></figcaption></figure>
    <form class="trip-form" id="trip-form">
      ${a('trips','←　Chuyến đi của tôi','backlink')}
      <h1>Tạo chuyến đi</h1>
      <label>Tên chuyến đi<input name="name" maxlength="80" required value="Singapore dọc sông ra vịnh"></label>
      <label>Điểm đến<span class="control-icon">${ic('pin')}<input name="destination" required value="Singapore"></span></label>
      <div class="pair"><label>Ngày đi<input name="start" type="date" value="2026-12-04" required></label><label>Ngày về<input name="end" type="date" value="2026-12-05" required></label></div>
      <label class="zone">${ic('clock')} Múi giờ <select name="zone"><option>Singapore · UTC+8</option><option>Việt Nam · UTC+7</option><option>Nhật Bản · UTC+9</option></select></label>
      <fieldset><legend>Bắt đầu từ</legend><div class="origin-options">${[['edit','Tự lên lịch'],['explore','Cẩm nang'],['saved','Nơi đã lưu']].map(([k,n],i)=>'<label><input type="radio" name="origin" value="'+n+'" '+(!i?'checked':'')+'><span>'+ic(k)+n+'</span></label>').join('')}</div></fieldset>
      <p class="source-hint" id="source-hint"></p><p class="trip-error" role="alert"></p><button class="cta" type="submit">Kiểm tra chuyến　→</button>
    </form></div>`;
}
function mediaPair(reverse=false) {
 const keys=reverse?['bay','grove']:['grove','bay'];
 return '<div class="media-pair">'+keys.map(k=>photo(k)).join('')+'</div>';
}
function composerFrame() {
 const profile = ownProfile();
 return `<section class="writer"><div class="writer-breadcrumb">${a('feed','←　Cộng đồng','backlink')}${a('drafts','Bản nháp','link')}</div>
   <h1>Đăng bài</h1>
   <form class="manuscript" id="post-form"><header>${person('TN',escapeText(profile.name),'@' + escapeText(profile.handle))}<label class="audience">${ic('community')}<select name="audience" aria-label="Người xem"><option>Cộng đồng</option><option>Chỉ mình tôi</option></select></label></header>
   <textarea name="caption" required aria-label="Nội dung bài viết" maxlength="650">Buổi sáng cuối tuần ở Gardens by the Bay.</textarea>
   <div class="writer-media">${mediaPair()}<button type="button" id="swap">⇄　Đổi thứ tự ảnh</button></div>
   <div class="attach"><label>${ic('pin')}<select name="place" aria-label="Địa điểm"><option>Gardens by the Bay</option><option>Marina Bay</option><option>Không gắn địa điểm</option></select></label>
   <label>${ic('trips')}<select name="itinerary" aria-label="Đính kèm chuyến"><option>Gắn chuyến đi</option><option>Singapore dọc sông ra vịnh</option></select></label></div>
   <footer><button type="button" id="draft-save" class="textbutton">Lưu nháp</button><button class="cta">Xem trước　→</button></footer></form></section>`;
}
function setupEditors(id) {
 const tripForm=document.querySelector('#trip-form');
 if(tripForm){
   if(setupEditors.trip) for(const [key,value] of Object.entries(setupEditors.trip)) tripForm.elements.namedItem(key).value=value;
   const origin = tripForm.elements.origin;
   const description = {
     'Tự lên lịch': 'Bắt đầu với các ngày trống.',
     'Cẩm nang': 'Lấy các điểm dừng từ cẩm nang Dọc sông ra vịnh.',
     'Nơi đã lưu': 'Đưa địa điểm đã lưu vào mục Chưa xếp lịch.',
   };
   function describeOrigin() {
     tripForm.querySelector('#source-hint').textContent = description[origin.value];
   }
   tripForm.onchange = describeOrigin;
   describeOrigin();
   tripForm.onsubmit=e=>{
     e.preventDefault();
     const data=Object.fromEntries(new FormData(tripForm));
     if(data.end<data.start||!data.name.trim()||!data.destination.trim()){tripForm.querySelector('[role=alert]').textContent='Nhập tên, điểm đến và ngày về từ ngày đi trở đi.';return;}
     setupEditors.trip=data;location.hash='review';
   };
 }
 if(id==='review' && setupEditors.trip){
   const d=setupEditors.trip, parent=document.querySelector('.wrap article');
   parent.querySelector('h2').textContent=d.name;
   const rows=parent.querySelectorAll('.row');
   rows[0].querySelector('strong').textContent=d.destination;
   rows[0].querySelector('small').textContent=[d.start,d.end,d.zone].join('　·　');
   rows[1].querySelector('strong').textContent=d.origin;
   rows[1].querySelector('small').textContent={'Tự lên lịch':'Bắt đầu với lịch trống','Cẩm nang':'Dọc sông ra vịnh','Nơi đã lưu':'Điểm đã lưu nằm trong Chưa xếp lịch'}[d.origin];
   if(d.origin==='Nơi đã lưu')parent.querySelector('.btn').href='#unscheduled';
 }
 const form=document.querySelector('#post-form');
 if(form){
   const d=setupEditors.post;
   if(d)for(const key of ['caption','place','itinerary','audience'])form.elements.namedItem(key).value=d[key];
   let reverse=d?.reverse||false;
   const update=()=>form.querySelector('.media-pair').outerHTML=mediaPair(reverse);
   update();
   form.querySelector('#swap').onclick=()=>{reverse=!reverse;update();};
   const keep=()=>setupEditors.post={...Object.fromEntries(new FormData(form)),reverse};
   form.onsubmit=e=>{e.preventDefault();keep();location.hash='preview';};
   form.querySelector('#draft-save').onclick=()=>{keep();location.hash='drafts';};
 }
 if(id==='drafts'&&setupEditors.post){
   document.querySelector('.wrap .row strong').textContent=setupEditors.post.caption;
   document.querySelector('.wrap .row img').outerHTML=photo(setupEditors.post.reverse?'bay':'grove');
 }
 if(id==='preview'&&setupEditors.post){
   const d=setupEditors.post, wrap=document.querySelector('.wrap');
   wrap.querySelector('section .photo').outerHTML=mediaPair(d.reverse);
   wrap.querySelector('.paper p').textContent=d.caption;
   wrap.querySelector('.person small').textContent='Người xem · '+d.audience;
   const tagNode=wrap.querySelector('.tag');
   if(d.place==='Không gắn địa điểm')tagNode.remove();
   else {
     const placeLink = tagNode.querySelector('a');
     placeLink.textContent = d.place;
     if (d.place === 'Marina Bay') {
       placeLink.href = 'frame.html#destination';
       tagNode.querySelector('b')?.remove();
     }
   }
   wrap.querySelector('a[href$="#published"]').addEventListener('click', () => {
     setupEditors.publishedKey = saveDemoPublication(d);
   });
   if(d.itinerary!=='Gắn chuyến đi'){const note=document.createElement('small');note.textContent='Chuyến đi · '+d.itinerary;wrap.querySelector('.paper p').after(note);}
 }
 if(id==='published'&&setupEditors.post){
   const d=setupEditors.post, wrap=document.querySelector('.wrap');
   wrap.querySelector('.hint small').textContent=d.audience==='Chỉ mình tôi'?'Chỉ bạn xem được bài này trên hồ sơ.':'Bài xuất hiện trong Cộng đồng và hồ sơ của bạn.';
   wrap.querySelector('.card h3').textContent=d.caption;
   wrap.querySelector('.card small').textContent='Vừa xong · '+d.audience;
   if (setupEditors.publishedKey) {
     wrap.querySelector('.card').href = 'frame.html#post/' + setupEditors.publishedKey;
   }
 }
}
