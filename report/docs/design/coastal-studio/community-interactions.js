function routePost(key) {
  return key === 'gardens' ? 'post' : 'post/' + key;
}
function conversationFrame(active, illustrative = false) {
  const recipient = communityPeople[active];
  const conversation = communityState.messages[active] || [];
  const history = [
    ...(active === 'mira' ? [
      { mine: true, text: 'Mira ơi, bạn đi vào Gardens từ phía nào vậy?' },
      { text: 'Mình bắt đầu ở Bayfront. Đây là điểm dừng nhé.' },
      { place: true },
    ] : []),
    ...(illustrative && !conversation.length ? [{ mine: true, post: 'gardens' }] : []),
    ...conversation,
  ];
  const contacts = ['mira', 'daniel'].map(key => {
    const person = communityPeople[key];
    const latest = communityState.messages[key]?.at(-1);
    const preview = latest?.text || (latest?.post ? 'Bạn đã gửi một bài đăng' : '@' + person.handle);
    return '<a class="thread-link" ' + (key === active ? 'aria-current="page"' : '') +
      ' href="frame.html#inbox/' + key + '" data-contact="' + person.name.toLowerCase() + ' @' + person.handle + '">' + peopleAvatar(key) + '<span><b>' + person.name + '</b><small>' + escapeText(preview) + '</small></span></a>';
  }).join('');
  const thread = recipient ? `<section class="message-thread">
    <header>${a('inbox','←','message-back')}${peopleAvatar(active)}<div><h2>${recipient.name}</h2><small>@${recipient.handle}</small></div></header>
    <div class="message-body" aria-live="polite">${history.length ? history.map(messageBubble).join('') : '<p>Chưa có tin nhắn. Bạn có thể bắt đầu bằng một câu hỏi về chuyến đi.</p>'}</div>
    <form class="message-form" data-recipient="${active}"><input name="message" aria-label="Tin nhắn" maxlength="500" placeholder="Viết tin nhắn…" required><button class="btn">Gửi</button></form>
  </section>` : `<section class="message-thread inbox-empty">
    <div class="inbox-symbol">${ic('send')}</div><h2>Chọn một cuộc trò chuyện</h2>
    <p>Gửi bài viết, địa điểm hoặc tin nhắn cho bạn đồng hành.</p>
    <button type="button" class="btn" data-focus-contacts>Tìm người</button>
  </section>`;
  return `<div class="message-workspace"><h1>Hộp thư</h1><p class="demo-note">Hội thoại mẫu · lưu trong tab này</p>
    <div class="message-layout ${active ? 'has-thread' : ''}"><div class="thread-list">
      <label class="contact-search">${ic('search')}<input type="search" placeholder="Tìm theo tên hoặc @username" aria-label="Tìm người trong hộp thư"></label>
      <nav aria-label="Các cuộc trò chuyện">${contacts}</nav><p class="contact-empty" hidden>Không tìm thấy người phù hợp.</p>
    </div>${thread}</div></div>`;
}
function messageBubble(item) {
  const linked = item.post ? post(item.post) : null;
  const content = linked && linked.audience !== 'Chỉ mình tôi'
    ? a(routePost(item.post), photo(linked.photos[0]) + '<b>' + escapeText(linked.title) + '</b>', 'message-card')
    : item.place ? a('gardens-place', photo('gardens') + '<b>Gardens by the Bay</b>', 'message-card')
    : escapeText(item.text || 'Bài đăng không còn khả dụng');
  return '<div class="message-bubble ' + (item.mine ? 'mine' : '') + '">' + content + '</div>';
}
function commentsMarkup(key) {
  const comments = postComments(key);
  return comments.length ? comments.map(comment =>
    '<div class="reply-row">' + peopleAvatar(comment.author) + '<div><b>' +
    escapeText(communityPeople[comment.author].name) + '</b><p>' + escapeText(comment.text) + '</p></div></div>'
  ).join('') : '<p class="demo-note">Chưa có bình luận. Hãy bắt đầu cuộc trò chuyện.</p>';
}
function communityDialog(kind, key, onClose) {
  const dialog = document.createElement('dialog');
  dialog.className = 'community-dialog' + (kind === 'comments' ? ' comments-dialog' : '');
  dialog.setAttribute('aria-labelledby', 'community-dialog-title');
  const item = post(key);
  const heading = '<div class="dialog-heading"><h2 id="community-dialog-title">' +
    (kind === 'comments' ? 'Bình luận' : 'Gửi bài đăng') + '</h2>' +
    '<button class="social-action close-dialog" type="button" aria-label="Đóng">×</button></div>';
  if (kind === 'comments') {
    dialog.innerHTML = `<div class="focus-media">${photosForPost(key)}</div>
      <section class="focus-discussion">${heading}
        <div class="focus-story">${communityAvatarRow(item.author, communityPeople[item.author])}
          <h3>${escapeText(item.title)}</h3><p>${escapeText(item.caption)}</p></div>
        <div class="reply-list" aria-live="polite">${commentsMarkup(key)}</div>
        ${item.placeFrame ? '<div class="focus-location">' + a(item.placeFrame, ic('pin') + escapeText(item.place), 'link') +
          (item.tripFrame ? a(item.tripFrame, 'Thêm vào chuyến ＋', 'link') : '') + '</div>' : ''}
        <form class="message-form"><input name="text" aria-label="Bình luận của bạn" required maxlength="400" placeholder="Viết bình luận…"><button class="btn">Đăng</button></form>
      </section>`;
    dialog.querySelector('.focus-media').addEventListener('click', event => {
      const button = event.target.closest('[data-step]');
      if (button) changePostPhoto(key, button);
    });
  } else {
    dialog.innerHTML = heading + `<div class="dialog-context">${photo(item.photos[0])}<b>${escapeText(item.title)}</b></div>
      <form class="share-form"><fieldset><legend>Người nhận</legend>${['mira','daniel'].map(contact =>
        '<label>' + peopleAvatar(contact) + '<span>' + communityPeople[contact].name +
        '</span><input name="recipient" type="radio" value="' + contact + '" required></label>').join('')}
      </fieldset><button class="btn">Gửi vào hộp thư</button></form>`;
  }
  document.querySelector('#app').append(dialog);
  function closeDialog() {
    if (dialog.classList.contains('is-closing')) return;
    const duration = parseFloat(getComputedStyle(dialog).getPropertyValue('--time-exit'));
    if (!duration) {
      dialog.close();
      return;
    }
    dialog.classList.add('is-closing');
    const fallback = setTimeout(finish, duration + 48);
    function finish() {
      clearTimeout(fallback);
      if (dialog.open && dialog.isConnected) dialog.close();
    }
    dialog.addEventListener('animationend', event => {
      if (event.target === dialog && event.animationName === 'dialog-out') finish();
    });
  }
  dialog.querySelector('.close-dialog').onclick = closeDialog;
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeDialog();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (kind === 'comments') {
      const value = fields.get('text').trim();
      if (!value) return;
      (communityState.comments[key] ||= []).push({ author: 'theo', text: value });
      dialog.querySelector('.reply-list').innerHTML = commentsMarkup(key);
      dialog.querySelector('.reply-list').lastElementChild.scrollIntoView({ block: 'nearest' });
      const inlineReplies = document.querySelector('.detail-replies .inline-replies');
      if (inlineReplies) inlineReplies.innerHTML = commentsMarkup(key);
      document.querySelectorAll('[data-post="' + key + '"] [data-comment-count]').forEach(
        count => count.textContent = postComments(key).length,
      );
      event.currentTarget.reset();
      event.currentTarget.elements.text.focus();
    } else {
      const recipient = fields.get('recipient');
      (communityState.messages[recipient] ||= []).push({ mine: true, post: key });
      location.hash = 'inbox/' + recipient;
    }
    storeCommunityState();
  };
  dialog.showModal();
}
function liveCommunityFrame(id) {
  if (id === 'comments' || id === 'send-post') return clubFeed();
  if (id === 'compose') return composerFrame();
  if (id === 'profile' || id === 'profile/moments' || id === 'profile/saved') return travelProfile(id);
  if (id === 'edit-profile') return editTravelProfile();
  if (id === 'place/maxwell') {
    return head('Maxwell Food Centre', 'Ẩm thực · Chinatown, Singapore') +
      split(photo('food', 'bigphoto'),
        paper('<h2>Ghé ăn trưa ở Chinatown</h2><p class="lead">1 Kadayanallur Street, Singapore</p>' +
          acts(btn('Mở bài của Daniel', 'post/chinatown'), btn('Về Cộng đồng', 'feed', 'alt'))));
  }
  if (id === 'feed' || id === 'following' || id === 'liked') return clubFeed(id === 'following', id === 'liked');
  if (id === 'inbox' || id === 'chat' || id === 'sent-daniel' || /^inbox\/(mira|daniel)$/.test(id)) {
    const recipient = id === 'chat' ? 'mira' : id === 'sent-daniel' ? 'daniel' : id.split('/')[1];
    return conversationFrame(recipient, id === 'sent-daniel');
  }
  const key = id === 'post' ? 'gardens' : id.startsWith('post/') ? id.slice(5) : '';
  if (!key || !post(key)) return null;
  return '<div class="community-detail">' + a('feed', '← Cộng đồng', 'backlink') +
    '<h1>Bài đăng</h1><div class="detail-layout">' + travelPost(key) +
    '<section class="detail-replies"><h2>Bình luận</h2><div data-post="' + key + '">' +
    '<div class="inline-replies">' + commentsMarkup(key) + '</div>' +
    postButton('chat', 'Viết bình luận', 'data-panel="comments"', 'Viết bình luận') +
    '</div>' + (key === 'gardens' ? a('recognize', 'Tìm địa điểm trong ảnh ↗', 'link') : '') + '</section></div></div>';
}
function setCommunityActions(id) {
  const section = document.querySelector('.wrap');
  if (id === 'comments' || id === 'send-post') {
    communityDialog(id === 'comments' ? 'comments' : 'send', 'gardens', () => {
      if (location.hash === '#' + id) location.hash = 'feed';
    });
  }
  if (id === 'saved') {
    const keys = Object.keys(communityState.saved).filter(key => communityState.saved[key] && post(key));
    if (keys.length) {
      section.querySelector('.heading').insertAdjacentHTML('afterend',
        sec('Bài đăng đã lưu', grid(...keys.map(key => card(post(key).photos[0], escapeText(post(key).title), escapeText(communityPeople[post(key).author].name), routePost(key))))));
    }
  }
  const editor = section.querySelector('#profile-editor');
  if (editor) editor.onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(editor));
    data.name = data.name.trim();
    data.bio = data.bio.trim();
    data.handle = data.handle.trim();
    if (!data.name || !/^[a-zA-Z0-9._]{2,24}$/.test(data.handle)) {
      editor.querySelector('[role=alert]').textContent = 'Nhập tên và tên người dùng từ 2 đến 24 ký tự, gồm chữ, số, dấu chấm hoặc gạch dưới.';
      return;
    }
    communityState.profile = data;
    Object.assign(communityPeople.theo, data);
    storeCommunityState();
    location.hash = 'profile';
  };
  const contactSearch = section.querySelector('.contact-search input');
  if (contactSearch) {
    section.querySelector('[data-focus-contacts]')?.addEventListener('click', () => contactSearch.focus());
    contactSearch.oninput = () => {
      const query = contactSearch.value.trim().toLowerCase();
      const contacts = [...section.querySelectorAll('[data-contact]')];
      for (const contact of contacts) contact.hidden = !contact.dataset.contact.includes(query);
      section.querySelector('.contact-empty').hidden = contacts.some(contact => !contact.hidden);
    };
  }
  if (id === 'author' || id === 'author/daniel') {
    const key = id === 'author' ? 'mira' : 'daniel';
    const person = communityPeople[key];
    const heading = section.querySelector('.spread');
    heading.querySelector('.person').outerHTML = communityAvatarRow(key, person);
    const buttons = heading.querySelector('.toolbar');
    buttons.innerHTML = btn('Nhắn tin', 'inbox/' + key) +
      '<button type="button" class="btn alt" aria-pressed="' + Boolean(communityState.following[key]) + '">' +
      (communityState.following[key] ? 'Đang theo dõi' : 'Theo dõi') + '</button>';
    const follow = buttons.querySelector('button');
    follow.onclick = () => {
      const next = !communityState.following[key];
      communityState.following[key] = next;
      follow.setAttribute('aria-pressed', next);
      follow.textContent = next ? 'Đang theo dõi' : 'Theo dõi';
      storeCommunityState();
    };
    const keyForAuthor = key === 'mira' ? 'gardens' : 'chinatown';
    const item = post(keyForAuthor);
    section.querySelector('.lead').textContent = key === 'mira' ? 'Những buổi sáng đi bộ qua các khu phố cũ.' : 'Những bữa trưa ở hawker centre và các con phố nhỏ.';
    section.querySelector('.grid').innerHTML = card(item.photos[0], item.title, person.location, routePost(keyForAuthor));
  }
  section.onclick = event => {
    const control = event.target.closest('button');
    const key = control?.closest('[data-post]')?.dataset.post;
    if (!key || !post(key)) return;
    if (control.dataset.panel) communityDialog(control.dataset.panel, key);
    if (control.dataset.step) changePostPhoto(key, control);
    if (control.dataset.react) {
      const toggles = control.dataset.react === 'like' ? communityState.liked : communityState.saved;
      toggles[key] = control.getAttribute('aria-pressed') !== 'true';
      control.setAttribute('aria-pressed', toggles[key]);
      if (control.dataset.react === 'like') control.querySelector('[data-like-count]').textContent = post(key).likes + Number(toggles[key]);
      storeCommunityState();
    }
  };
  const messageForm = section.querySelector('.message-form[data-recipient]');
  if (messageForm) {
    const body = section.querySelector('.message-body');
    body.scrollTop = body.scrollHeight;
    messageForm.onsubmit = event => {
      event.preventDefault();
      const value = messageForm.elements.message.value.trim();
      if (!value) return;
      const message = { mine: true, text: value };
      (communityState.messages[messageForm.dataset.recipient] ||= []).push(message);
      storeCommunityState();
      if (!body.querySelector('.message-bubble')) body.replaceChildren();
      body.insertAdjacentHTML('beforeend', messageBubble(message));
      body.scrollTop = body.scrollHeight;
      messageForm.reset();
      messageForm.elements.message.focus();
    };
  }
}
function communityAvatarRow(key, person) {
  return '<div class="person">' + peopleAvatar(key) + '<div><b>' + escapeText(person.name) +
    '</b><small>@' + escapeText(person.handle) + ' · Singapore</small></div></div>';
}

function changePostPhoto(key, control) {
  const size = post(key).photos.length;
  photoPositions[key] = ((photoPositions[key] || 0) + Number(control.dataset.step) + size) % size;
  const template = document.createElement('template');
  template.innerHTML = photosForPost(key);
  for (const figure of document.querySelectorAll('[data-post="' + key + '"] .feed-photo, .focus-media .feed-photo')) {
    figure.querySelector('img').replaceWith(template.content.querySelector('img').cloneNode());
    figure.querySelector('.photo-counter').textContent = (photoPositions[key] + 1) + ' / ' + size;
  }
}

function ownProfile() {
  return {name:'Theo Nguyen', handle:'theo', bio:'Ghi lại những quán ăn và lối đi bộ mình muốn quay lại.',
    ...communityState.profile};
}
function travelProfile(id) {
  const profile = ownProfile();
  const own = Object.keys(communityState.publications).reverse();
  const saved = Object.keys(communityState.saved).filter(key => communityState.saved[key] && post(key));
  const mode = id.split('/')[1];
  const keys = mode === 'saved' ? saved : own;
  const cards = keys.map(key => {
    const item = post(key);
    return card(item.photos[0], escapeText(item.caption), item.audience || item.place, routePost(key));
  });
  if (!mode) cards.push(
    card('chinatown', 'Dạo quanh Chinatown', 'Ảnh chuyến đi · Singapore', 'moment'),
    card('bay', 'Một chiều bên vịnh', 'Ảnh chuyến đi · Singapore', 'destination'),
    card('gallery', 'Hẹn nhau ở phòng tranh', 'Ảnh chuyến đi · Singapore', 'place'));
  if (mode === 'moments') {
    cards.splice(0, cards.length,
      card('bay', 'Marina Bay', 'Khoảnh khắc Singapore', 'destination'),
      card('chinatown', 'Phố Pagoda', 'Khoảnh khắc Singapore', 'moment'));
  }
  return `<div class="travel-profile"><div class="profile-cover">${photo('bay')}</div>
    <div class="profile-bio"><span class="profile-avatar">${peopleAvatar('theo')}</span>
      <div><h1>${escapeText(profile.name)}</h1><small>@${escapeText(profile.handle)} · Singapore</small><p>${escapeText(profile.bio)}</p></div>
      <div class="profile-tools">${btn('Sửa hồ sơ','edit-profile','alt')}${a('drafts','Bản nháp','btn quiet')}</div>
    </div>
    <nav class="stream-tabs profile-tabs" aria-label="Nội dung hồ sơ">
      ${[['profile','Bài đăng'],['profile/moments','Khoảnh khắc'],['profile/saved','Bài đã lưu']].map(([path,label]) =>
        '<a href="frame.html#' + path + '" ' + (id === path ? 'aria-current="page"' : '') + '>' + label + '</a>').join('')}
    </nav>
    ${cards.length ? grid(...cards) : '<p class="profile-empty">Các bài bạn lưu từ Cộng đồng sẽ hiện ở đây.</p>'}
  </div>`;
}
function editTravelProfile() {
  const profile = ownProfile();
  return `<div class="writer">${a('profile','← Hồ sơ','backlink')}<h1>Chỉnh sửa hồ sơ</h1>
    <form id="profile-editor" class="manuscript profile-editor">
      <label>Tên hiển thị<input name="name" maxlength="60" required value="${escapeText(profile.name)}"></label>
      <label>Tên người dùng<input name="handle" maxlength="24" required value="${escapeText(profile.handle)}"></label>
      <label>Giới thiệu<textarea name="bio" maxlength="180">${escapeText(profile.bio)}</textarea></label>
      <p class="trip-error" role="alert"></p><footer>${a('profile','Hủy','backlink')}<button class="btn">Lưu hồ sơ</button></footer>
    </form></div>`;
}
