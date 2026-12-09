const primaryNav = [
  ['today','Hôm nay','today'], ['explore','Khám phá','explore'],
  ['trips','Chuyến đi','trips'], ['community','Cộng đồng','feed'],
];
const utilityNav = [
  ['search','Tìm kiếm','search'], ['saved','Đã lưu','saved'], ['chat','Hộp thư','inbox'],
];
const tabPairs = [
  ['feed','following'],
  ['planner','day-two','unscheduled'],
];
const scrollByFrame = new Map();
let currentFrame;
history.scrollRestoration = 'manual';

function navLink([icon,label,to], compact = false) {
  return '<a href="frame.html#' + to + '" data-nav="' + icon + '" aria-label="' + label +
    '" title="' + label + '">' + ic(icon) + (compact ? '' : '<span>' + label + '</span>') + '</a>';
}
function mountShell() {
  const primary = primaryNav.map(item => navLink(item)).join('');
  const utilities = utilityNav.map(item => navLink(item, true)).join('');
  const brand = a('today','<i>' + ic('mount') + '</i>TripMate','club-brand');
  const account = `<details class="account-nav"><summary aria-label="Mở menu tài khoản">TN</summary><div>
    ${a('profile','Hồ sơ của tôi')}${a('drafts','Bản nháp')}${a('downloads','Ngoại tuyến')}${a('settings','Tùy chọn')}
    <button type="button" id="theme-toggle"></button></div></details>`;
  document.querySelector('#app').innerHTML =
    `<header class="club-nav"><div class="nav-inner">${brand}
      <nav class="primary-nav" aria-label="Điều hướng chính">${primary}</nav>
      <nav class="utility-nav" aria-label="Tiện ích">${utilities}${account}</nav></div></header>
     <main class="main" tabindex="-1"><div class="wrap"></div></main>
     <nav class="mobile-nav" aria-label="Điều hướng chính">${primary}</nav>`;
  document.querySelector('#theme-toggle').onclick = () => {
    communityState.dark = !document.body.classList.contains('dark');
    storeCommunityState();
    if (currentFrame === 'dark') location.hash = 'settings';
    else applyAppearance();
  };
}
function applyAppearance(forceDark = false) {
  document.body.classList.toggle('dark', Boolean(forceDark || communityState.dark));
  document.body.classList.toggle('reduce-motion', Boolean(communityState.reduceMotion));
  document.querySelector('#theme-toggle').textContent =
    document.body.classList.contains('dark') ? 'Giao diện sáng' : 'Giao diện tối';
}
function render(event) {
  const id = location.hash.slice(1);
  const sectionId = id.split('/')[0];
  const base = frames.find(frame => frame.id === id) ||
    frames.find(frame => frame.id === sectionId) || frames[0];
  const frame = {...base, id: base.id === sectionId ? id : base.id};
  const previousFrame = currentFrame;
  if (previousFrame) scrollByFrame.set(previousFrame, window.scrollY);
  currentFrame = frame.id;
  const wrap = document.querySelector('.wrap');
  const focusWasInPage = wrap.contains(document.activeElement) || Boolean(document.querySelector('.community-dialog[open]'));
  document.querySelector('.community-dialog')?.remove();
  document.querySelector('.account-nav').open = false;
  applyAppearance(frame.dark);
  document.body.dataset.screen = frame.id;
  document.title = frame.title + ' · TripMate';
  for (const item of document.querySelectorAll('[data-nav]')) {
    const active = item.dataset.nav === frame.section || item.dataset.nav === frame.id;
    if (active) item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  }
  wrap.innerHTML = liveCommunityFrame(frame.id) ?? frame.content;
  setupEditors(frame.id);
  setCommunityActions(frame.id);
  const motionToggle = wrap.querySelector('#motion-toggle');
  if (motionToggle) {
    function showMotionSetting() {
      motionToggle.setAttribute('aria-pressed', Boolean(communityState.reduceMotion));
      motionToggle.textContent = communityState.reduceMotion ? 'Đang bật' : 'Bật';
    }
    showMotionSetting();
    motionToggle.onclick = () => {
      communityState.reduceMotion = !communityState.reduceMotion;
      storeCommunityState();
      applyAppearance(frame.dark);
      showMotionSetting();
    };
  }
  const revisitFeed = frame.id === 'feed' || frame.id === 'following';
  window.scrollTo(0, revisitFeed && event ? (scrollByFrame.get(frame.id) || 0) : 0);
  if (event && focusWasInPage && !document.querySelector('.community-dialog[open]')) {
    document.querySelector('main').focus({preventScroll:true});
  }
  wrap.classList.remove('frame-enter');
  if (event && !wrap.querySelector('.overlay') && !document.querySelector('.community-dialog[open]')) {
    wrap.dataset.transition = tabPairs.some(group => group.includes(previousFrame) && group.includes(frame.id)) ? 'tab' : 'page';
    // Batch layout with the current frame, then restart even if navigation occurs mid-transition.
    requestAnimationFrame(() => {
      if (currentFrame === frame.id) wrap.classList.add('frame-enter');
    });
  }
}
mountShell();
window.addEventListener('hashchange',render);
render();
