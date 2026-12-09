const communityPeople = {
  mira: { name: 'Mira Vale', initials: 'MV', handle: 'mira', location: 'Marina Bay' },
  daniel: { name: 'Daniel Tan', initials: 'DT', handle: 'daniel', location: 'Chinatown' },
  theo: { name: 'Theo Nguyen', initials: 'TN', handle: 'theo', location: 'Singapore' },
};
const communityPosts = {
  gardens: {
    author: 'mira', title: 'Một buổi sáng dưới những tán Supertree',
    caption: 'Mình đi từ Bayfront lúc khu vườn còn vắng. Đoạn đường dưới những tán Supertree là chỗ mình muốn quay lại lần sau.',
    photos: ['grove', 'gardens'], place: 'Gardens by the Bay',
    placeFrame: 'gardens-place', tripFrame: 'choose-garden', time: '2 giờ trước', likes: 24,
    comments: [
      { author: 'daniel', text: 'Ánh sáng lúc này đẹp quá!' },
      { author: 'theo', text: 'Bạn bắt đầu đi từ phía nào?' },
      { author: 'mira', text: 'Mình đi từ lối Bayfront.' },
    ],
  },
  chinatown: {
    author: 'daniel', title: 'Một vòng Chinatown trước giờ trưa',
    caption: 'Đi bộ từ Pagoda Street tới Maxwell, rồi dành thêm một lúc để ngắm những dãy nhà phố.',
    photos: ['chinatown', 'food'], place: 'Maxwell Food Centre',
    placeFrame: 'place/maxwell', time: 'Hôm qua', likes: 16, comments: [],
  },
};
const demoStorageKey = 'tripmate-coastal-community-v1';
function readCommunityState() {
  try {
    return JSON.parse(sessionStorage.getItem(demoStorageKey)) || {};
  } catch {
    return {};
  }
}
const communityState = {
  liked: {}, saved: {}, comments: {}, messages: {}, following: { mira: true }, publications: {},
  ...readCommunityState(),
};
if (communityState.profile) Object.assign(communityPeople.theo, communityState.profile);
const photoPositions = {};
function storeCommunityState() {
  try {
    sessionStorage.setItem(demoStorageKey, JSON.stringify(communityState));
  } catch {
    // Some file viewers disable storage. The current page still works in memory.
  }
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}
function post(key) {
  if (Object.hasOwn(communityState.publications, key)) return communityState.publications[key];
  if (Object.hasOwn(communityPosts, key)) return communityPosts[key];
  return null;
}
function postComments(key) {
  return [...post(key).comments, ...(communityState.comments[key] || [])];
}
function peopleAvatar(key) {
  return '<span class="avatar avatar-' + key + '" aria-hidden="true">' + communityPeople[key].initials + '</span>';
}
function postButton(icon, label, attributes, extra = '') {
  return '<button class="social-action" type="button" aria-label="' + label + '" ' + attributes + '>' + ic(icon) + extra + '</button>';
}
function photosForPost(key) {
  const item = post(key);
  const index = photoPositions[key] || 0;
  const controls = item.photos.length < 2 ? '' :
    '<div class="photo-counter">' + (index + 1) + ' / ' + item.photos.length + '</div>' +
    '<button class="photo-next" type="button" aria-label="Ảnh tiếp theo" data-step="1">›</button>' +
    '<button class="photo-prev" type="button" aria-label="Ảnh trước" data-step="-1">‹</button>';
  return '<figure class="feed-photo" aria-label="Bộ ảnh của bài đăng">' + photo(item.photos[index]) + controls + '</figure>';
}
function travelPost(key, likedPreview = false) {
  const item = post(key);
  const author = communityPeople[item.author];
  const liked = likedPreview || Boolean(communityState.liked[key]);
  const saved = Boolean(communityState.saved[key]);
  const target = key === 'gardens' ? 'post' : 'post/' + key;
  const authorTarget = item.author === 'theo' ? 'profile' : 'author' + (item.author === 'mira' ? '' : '/' + item.author);
  return `<article class="travel-post" data-post="${key}">
    <header class="travel-byline">
      ${a(authorTarget, peopleAvatar(item.author) + '<span><b>' + escapeText(author.name) + '</b><small>' + author.location + ' · ' + item.time + '</small></span>', 'author-link')}
      ${a(target, 'Mở bài <span aria-hidden="true">↗</span>', 'full-post')}
    </header>
    ${photosForPost(key)}
    <div class="travel-copy">
      <div class="social-actions">
        ${postButton('heart', 'Thích', 'data-react="like" aria-pressed="' + liked + '"', '<span data-like-count>' + (item.likes + Number(liked)) + '</span>')}
        ${postButton('chat', 'Bình luận', 'data-panel="comments"', '<span data-comment-count>' + postComments(key).length + '</span>')}
        ${item.audience === 'Chỉ mình tôi' ? '' : postButton('send', 'Gửi bài', 'data-panel="send"')}
        ${postButton('saved', 'Lưu bài', 'data-react="save" aria-pressed="' + saved + '"')}
      </div>
      <h2>${a(target, escapeText(item.title))}</h2>
      <p>${escapeText(item.caption)}</p>
      ${item.placeFrame ? `<div class="travel-place">${a(item.placeFrame, ic('pin') + escapeText(item.place), 'travel-place-name')}
        ${item.tripFrame ? a(item.tripFrame, 'Thêm vào chuyến <span aria-hidden="true">＋</span>', 'travel-add') : ''}</div>` : ''}
    </div>
  </article>`;
}
function clubFeed(following = false, likedPreview = false) {
  const keys = ['gardens', 'chinatown'].filter(key =>
    !following || communityState.following[post(key).author]);
  if (!following) {
    const latest = Object.keys(communityState.publications).reverse()
      .filter(key => post(key).audience === 'Cộng đồng');
    keys.unshift(...latest);
  }
  return `<div class="community-shell">
    <header class="community-title"><div><h1>Cộng đồng</h1><p>Những nơi đáng ghé, qua ảnh và câu chuyện của người đi trước.</p></div>
      ${a('compose', ic('edit') + ' Viết bài', 'btn community-create')}
    </header>
    <div class="community-grid">
      <section class="community-stream" aria-label="Bảng tin">
        <nav class="stream-tabs" aria-label="Bộ lọc bảng tin">
          <a href="frame.html#feed" ${following ? '' : 'aria-current="page"'}>Dành cho bạn</a>
          <a href="frame.html#following" ${following ? 'aria-current="page"' : ''}>Đang theo dõi</a>
          ${a('inbox', ic('chat') + '<span>Hộp thư</span>', 'feed-inbox')}
        </nav>
        ${keys.length ? keys.map(key => travelPost(key, likedPreview && key === 'gardens')).join('') :
          '<div class="feed-empty"><h2>Chưa có bài mới</h2><p>Theo dõi một người để xem ảnh và câu chuyện của họ ở đây.</p>' + a('feed', 'Khám phá bài viết →', 'link') + '</div>'}
      </section>
      <aside class="community-side" aria-label="Khoảnh khắc và điểm đến">
        <section class="moments-panel"><h2>Khoảnh khắc</h2><div class="moment-links">
          ${a('compose', '<span class="moment-add">＋</span><span>Của bạn</span>')}
          ${a('post', photo('gardens') + '<span>Mira</span>')}
          ${a('moment', photo('chinatown') + '<span>Daniel</span>')}
        </div></section>
        <section class="community-pick"><h2>Cẩm nang từ cộng đồng</h2>
          ${a('guide', photo('bay') + '<div><small>Singapore · 2 ngày</small><strong>Dọc sông ra vịnh</strong><span aria-hidden="true">↗</span></div>')}
        </section>
      </aside>
    </div>
  </div>`;
}
function saveDemoPublication(draft) {
  if (!draft) return;
  const placeFrame = { 'Gardens by the Bay': 'gardens-place', 'Marina Bay': 'destination' }[draft.place];
  const key = 'own-' + (Object.keys(communityState.publications).length + 1);
  communityState.publications[key] = {
    author: 'theo', title: 'Bài đăng của Theo', caption: draft.caption,
    photos: draft.reverse ? ['bay', 'grove'] : ['grove', 'bay'],
    place: draft.place, placeFrame, tripFrame: placeFrame === 'gardens-place' ? 'choose-garden' : null,
    audience: draft.audience, time: 'Vừa xong', likes: 0, comments: [],
  };
  storeCommunityState();
  return key;
}
