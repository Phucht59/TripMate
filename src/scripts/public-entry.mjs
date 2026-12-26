import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChevronRight, MapPin } from 'lucide-react';

// Only genuine links work before the app mounts. Never put fields, account
// details or event handlers in the public HTML. Mirror AuthFrame's layout.
export async function publicEntry() {
  const mark=(await readFile('packages/design-tokens/assets/brand/mark.svg','utf8'))
    .replace(/#1f2430/i,'currentColor').replaceAll(/\r?\n/g,'');
  const brand='<span class="tm-brand"><span class="tm-brand-mark" aria-hidden="true">'+mark+'</span><span class="tm-wordmark">TripMate</span></span>';
  const icon=(type,size)=>renderToStaticMarkup(createElement(type,{size,'aria-hidden':true}));
  return `<main class="tm-auth" data-public-entry>
    <div class="tm-auth-image">
      <a href="/community" aria-label="TripMate · Về Cộng đồng">${brand}</a>
      <p class="tm-auth-intro">Lên lịch cùng bạn bè, chia tiền từng chặng.</p>
      <div class="tm-auth-caption">Tối nay, phố cổ lên đèn.<small>Lưu nơi bạn muốn ghé, rủ bạn đồng hành và cùng lên lịch.</small></div>
      <a class="tm-photo-origin" href="/places/hoi-an">${icon(MapPin,16)} Phố cổ Hội An ${icon(ChevronRight,16)}</a>
    </div>
    <section class="tm-auth-form">
      <a class="tm-auth-mobile-brand" href="/community">${brand}</a>
      <div class="tm-auth-title"><h1>Đăng nhập</h1></div>
      <div class="tm-guest-start"><a href="/explore" class="tm-inline-action">Khám phá không cần đăng nhập ${icon(ChevronRight,18)}</a></div>
      <p class="tm-muted" role="status">Đang tải biểu mẫu đăng nhập…</p>
    </section>
  </main>`.replaceAll(/\n +/g,'');
}
