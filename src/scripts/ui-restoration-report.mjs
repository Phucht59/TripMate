import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const folder = resolve('../report/beta2/design/ui-restoration');
const targetDirectory = resolve('../report/beta2/design-handoff-v2/06-ui-screens-png');
const targets = (await readdir(targetDirectory, { recursive: true })).map(path => path.replaceAll('\\', '/')).filter(path => path.endsWith('.png'))
  .sort((a, b) => a.split('/').at(-1).localeCompare(b.split('/').at(-1)));
assert.equal(targets.length, 23);
const readAudit = async run => JSON.parse(await readFile(resolve(folder, run, 'dom-audit.json'), 'utf8'));
const [before, after] = await Promise.all([readAudit('before'), readAudit('after')]);
const oldEvidence = new Map(before.evidence.map(item => [item.image, item]));
assert.equal(after.captureOnly, false);
assert.equal(after.evidence.length, before.evidence.length);
async function pngSize(path) {
  const png = await readFile(path);
  assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR', path);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}
for (const item of after.evidence) {
  assert.deepEqual(item.issues, [], item.image);
  assert.deepEqual(item.viewport, oldEvidence.get(item.image)?.viewport, item.image);
  const sizes = await Promise.all(['before', 'after'].map(run => pngSize(resolve(folder, run, item.image))));
  sizes.forEach(size => assert.deepEqual(size, item.viewport, item.image));
}

const screens = [
  ['Cộng đồng', 'community'], ['Hôm nay', 'today'], ['Khám phá', 'explore'], ['Địa điểm', 'place'],
  ['Planner', 'planner'], ['Chi phí', 'expenses'], ['Đã lưu · Chọn nhiều', 'saved-select'], ['Tin nhắn', 'inbox'],
  ['Hồ sơ · Kỷ niệm', 'profile-memories'], ['Xác minh email', 'auth-otp'], ['Quyền riêng tư', 'privacy'],
  ['Viewer', 'viewer'], ['Post Composer', 'composer'], ['Post Detail', 'post-detail'],
  ['Thông báo', 'notifications'], ['Share Preview', 'share-preview'], ['Conflict 409', 'conflict'],
  ['Cộng đồng sáng', 'community', 'desktop-light'], ['Planner sáng', 'planner', 'desktop-light'],
  ['Cộng đồng mobile', 'community', 'mobile-dark'], ['Hôm nay mobile', 'today', 'mobile-dark'],
  ['Khám phá mobile', 'explore', 'mobile-dark'], ['Ghi nhanh chi phí mobile', 'expense-sheet', 'mobile-dark'],
  ['Tạo · Chưa có PNG tương ứng', 'create'], ['Cài đặt · Tổng quan', 'settings'], ['Hồ sơ · Bài viết', 'profile'],
  ['Đã lưu · Duyệt', 'saved-browse'], ['Chuyến đi · Danh sách', 'trips'], ['Chuyến đi · Tạo', 'trip-new'],
  ['Viewer · Không khả dụng', 'viewer-unavailable'],
];

const afterEvidence = new Map(after.evidence.map(item => [item.image, item]));
const frame = (path, caption) => '<figure><a href="' + path + '"><img loading="lazy" src="' + path + '" alt="' + caption + '"></a><figcaption>' + caption + '</figcaption></figure>';
const number = value => Number(value.toFixed(2));
const geometry = (first, second) => Object.fromEntries(Object.entries(second).flatMap(([name, measured]) => {
  const prior = first[name];
  if (!prior) return [];
  return [[name, Object.fromEntries(['x', 'y', 'width', 'height'].map(field => [field, number(measured[field] - prior[field])]))]];
}));
const landmarks = after.evidence.map(item => ({
  screenshot: item.image, viewport: item.viewport, before: oldEvidence.get(item.image).geometry, after: item.geometry,
  change: geometry(oldEvidence.get(item.image).geometry, item.geometry),
}));
await writeFile(resolve(folder, 'landmarks.json'), JSON.stringify(landmarks, null, 2) + '\n');

const sections = await Promise.all(screens.map(async ([title, name, preferredVariant], index) => {
  const variant = preferredVariant ?? (index < 17 && afterEvidence.has('dark-1920/' + name + '.png') ? 'dark-1920' : 'desktop-dark');
  const file = variant + '/' + name + '.png';
  assert(afterEvidence.has(file), file);
  const target = targets[index] ? frame('../../design-handoff-v2/06-ui-screens-png/' + targets[index],
    'Target · PNG ' + (index + 1) + ' · ' + (await pngSize(resolve(targetDirectory, targets[index]))).join('×')) : '';
  const variants = after.evidence.filter(item => item.image.endsWith('/' + name + '.png'))
    .map(item => '<a href="after/' + item.image + '">' + item.viewport.join('×') + ' · ' + item.image.split('/')[0] + '</a>');
  return '<section id="s' + (index + 1) + '"><h2>' + title + '</h2><div class="pair">'
    + target + frame('after/' + file, 'After · ' + afterEvidence.get(file).viewport.join('×') + ' · ' + variant) + '</div>'
    + '<details><summary>Before, After và các kích thước khác</summary><div class="variant-links">' + variants.join('') + '</div>'
    + '<div class="pair">' + frame('before/' + file, 'Before · ' + variant) + '<figure class="overlay">'
    + '<img loading="lazy" src="before/' + file + '" alt="Before"><img loading="lazy" src="after/' + file + '" alt="After" class="new">'
    + '<figcaption><label>Độ mờ ảnh After <input type="range" min="0" max="100" value="55"></label></figcaption></figure></div></details></section>';
}));

const css = 'body{max-width:1540px;margin:auto;padding:24px;background:#111318;color:#f5f6f8;font:16px/1.5 system-ui,sans-serif}a{color:#ffad9b}nav,.variant-links{display:flex;flex-wrap:wrap;gap:.6rem 1rem}section{margin:1.75rem 0;padding-top:1rem;border-top:1px solid #424754}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;align-items:start}figure{margin:0;background:#21242c;border-radius:12px;overflow:hidden}img{display:block;width:100%;height:auto;max-height:68vh;object-fit:contain}figcaption,summary{padding:.6rem .75rem}summary{cursor:pointer}.overlay{position:relative}.overlay .new{position:absolute;inset:0;opacity:var(--opacity,.55)}@media(max-width:600px){body{padding:12px}.pair{gap:.4rem}figcaption{font-size:.75rem}}';
const toc = screens.map(([title], index) => '<a href="#s' + (index + 1) + '">' + title + '</a>').join('');
const page = '<!doctype html>\n<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + '<title>TripMate · So sánh thiết kế</title><style>' + css + '</style><body><h1>TripMate · So sánh thiết kế</h1>'
  + '<p>Target ở trái, ảnh Web ở phải. Overlay dùng Before và After cùng viewport. Khác biệt về thời điểm, dữ liệu mockup và ảnh được đối chiếu theo cấu trúc.</p>'
  + '<p><a href="landmarks.json">Geometry đo từ DOM</a> · <a href="after/dom-audit.json">Kết quả kiểm tra</a></p><nav>' + toc + '</nav>'
  + sections.join('\n') + '<script>document.addEventListener("input",e=>{if(e.target.type==="range")e.target.closest("figure").style.setProperty("--opacity",e.target.value/100)})</script></body></html>\n';
await writeFile(resolve(folder, 'index.html'), page);
console.log('Compared ' + landmarks.length + ' before/after screenshots with matched viewport.');
