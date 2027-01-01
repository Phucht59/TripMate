import { ArrowDownRight, ChevronDown, CircleHelp, X } from 'lucide-react';
import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/lib/language';
import { useSession } from '@/lib/session';
import { usePageVisibility } from '@/lib/pageVisibility';
import { useDesktop } from '@/lib/useDesktop';
import { helpScreen, screenNames, supportNote, type HelpScreen } from './contextHelp';
import { useLedgerControl } from './ledgerHelp';
import { setAskOnly, useAskOnly } from './useAskOnly';
import './helpMenu.css';

export function MobileTripHelp() {
  const desktop = useDesktop();
  const {pathname} = useLocation();
  return !desktop && pathname.startsWith('/trips/') ? <HelpMenu/> : null;
}

export function HelpMenu({sidebar = false}: {sidebar?: boolean}) {
  const generation = useSession(state => state.generation);
  const {key} = useLocation();
  return <HelpTrigger sidebar={sidebar} key={generation + ':' + key}/>;
}

function HelpTrigger({sidebar}: {sidebar:boolean}) {
  const {pathname} = useLocation();
  const [screen, setScreen] = useState<HelpScreen>();
  const en = useLanguage(state => state.language === 'en');
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  const label = en ? 'Need help?' : 'Cần giúp?';
  usePageVisibility(hidden => { if (hidden) setScreen(undefined); });
  const close = useCallback((restore: boolean) => {
    setScreen(undefined);
    if (restore) opener.current?.focus({preventScroll:true});
  }, []);
  function toggle() {
    if (screen) return close(true);
    setScreen(document.querySelector('#main-content .tm-offline') ? 'offline'
      : document.querySelector('#main-content .tm-trip-unavailable') ? 'access' : helpScreen(pathname));
  }
  return <>
    <button type="button" className="tm-nav-link tm-help-entry" ref={opener}
      aria-label={label} title={label} aria-haspopup="dialog" onClick={toggle}
      aria-controls={screen && id} aria-expanded={!!screen}>
      <CircleHelp aria-hidden size={22} strokeWidth={1.85}/>
      {sidebar && <span className="tm-nav-label">{label}</span>}
    </button>
    {screen && createPortal(<HelpPanel id={id} trigger={opener} close={close}
      en={en} screen={screen} label={label}/>,document.body)}
  </>;
}

const destinations = {
  add: 'button.tm-add-day-stop',
  map: 'button.tm-atlas-toggle,button.tm-toggle-streets',
  roles: 'button[aria-controls="trip-role-guide"]',
  invite: '.tm-invite-launch button',
  pending: 'button[data-expense-check]',
  directions: '.tm-day-home a[href^="https://www.google.com/maps/"]',
  agenda: '.tm-today-agenda',
  trips: '.tm-trip-unavailable a[href="/trips"]',
  itinerary: '.tm-trip-tabs a[href$="/planner"]',
  footprints: '.tm-memory-home [data-memory-map]',
  downloaded: '.tm-offline a',
};
type Destination = keyof typeof destinations;
function findControl(key: Destination) {
  return Array.from(document.querySelectorAll<HTMLElement>(destinations[key])).find(item =>
    item.closest('#main-content') && !item.closest('[inert]') && !item.matches(':disabled') && item.getClientRects().length);
}

function HelpPanel({id, trigger, close, screen, en, label}: {
  id: string; trigger: RefObject<HTMLButtonElement | null>; close: (restore: boolean) => void;
  screen: HelpScreen; en: boolean; label: string;
}) {
  const panel = useRef<HTMLElement>(null);
  const ledger = useLedgerControl();
  const [failure, fail] = useState(false);
  const [recent] = useState(() => ledger?.current?.recent);
  const [pending] = useState(() => !!findControl('pending'));
  const [trip] = useState(() => {
    const workspace=Array.from(document.querySelectorAll<HTMLElement>('#main-content .tm-trip-workspace'))
      .find(el=>el.getClientRects().length && !el.closest('[inert]'));
    return {role:workspace?.dataset.role,stage:workspace?.dataset.tripPhase};
  });
  const reader=trip.role==='VIEWER';
  useLayoutEffect(() => {
    const node = panel.current!;
    const opener = trigger.current;
    const rail = opener?.closest('.tm-topbar');
    const align = () => {
      if (!opener || !rail) return;
      const box = opener.getBoundingClientRect();
      const x = rail.getBoundingClientRect().right + 12;
      const top = Math.min(box.top - 12, window.innerHeight - node.offsetHeight - 18);
      node.style.setProperty('--help-left', Math.min(x, window.innerWidth - node.offsetWidth - 18) + 'px');
      node.style.setProperty('--help-top', Math.max(18, top) + 'px');
    };
    const observer = rail && new ResizeObserver(align);
    if (rail && observer) {
      observer.observe(rail);
      observer.observe(node);
      rail.addEventListener('scroll', align, {passive:true});
      window.addEventListener('resize', align);
      align();
    }
    node.querySelector('button')?.focus({preventScroll:true});
    const outside = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && !node.contains(target) && !trigger.current?.contains(target)) close(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      close(true);
    };
    document.addEventListener('keydown',escape,true);
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside,true);
    return () => {
      observer?.disconnect();
      rail?.removeEventListener('scroll', align);
      window.removeEventListener('resize', align);
      document.removeEventListener('keydown',escape,true);
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside,true);
    };
  },[close,trigger]);

  function topic(title: string, description: string, actions?: ReactNode) {
    return <details name={id}><summary>{title}<ChevronDown size={17} aria-hidden/></summary>
      <p>{description}</p>{actions}</details>;
  }
  function action(title: string, run: () => boolean) {
    return <button type="button" className="tm-help-action" onClick={() => {
      if (run()) close(false);
      else fail(true);
    }}>{title}<ArrowDownRight size={17} aria-hidden/></button>;
  }
  // Focus the existing control. Do not click it, even for a directions link.
  function jump(key: Destination, title: string) {
    if (!findControl(key)) return null;
    return action(title, () => {
      const item = findControl(key);
      if (!item) return false;
      if (item.tagName === 'SECTION') item.tabIndex = -1;
      item.focus({preventScroll:true});
      item.scrollIntoView({block:'center',behavior:'instant'});
      return true;
    });
  }
  const ledgerAction = (scope: 'recent'|'private'|'shared', text: string) =>
    action(text, () => !!ledger?.current?.reveal(scope));
  const memories=screen==='memories';
  const guidance=memories && trip.role
    ? reader
      ? en?'Viewers can see the itinerary, but cannot open albums or footprints.':'Bạn đang ở chế độ Chỉ xem. Bạn có thể xem lịch trình, nhưng không mở được album hoặc dấu chân.'
      : trip.stage==='upcoming' || trip.stage==='undated'
        ? en?'Your trip hasn’t started. During the trip, confirm visits in Today to put them on your private map.':'Chuyến đi chưa bắt đầu. Khi đang đi, xác nhận Đã ghé trong Hôm nay để lưu dấu chân riêng của bạn.'
        : trip.stage==='past' || trip.stage==='closed'
          ? en?'Your map only contains visits you confirmed. Editing the itinerary won’t add a visit.':'Bản đồ chỉ hiện những lần bạn xác nhận đã ghé. Sửa lịch trình không tạo thêm dấu chân.'
          : en?'Confirm a stop in Today after visiting it. Only you can edit your private memories.':'Sau khi đến nơi, chọn Đã ghé trong Hôm nay. Chỉ bạn sửa được kỷ niệm riêng của mình.'
    : reader && screen==='expenses'
      ? en?'Viewers cannot open the trip ledger. Check your role in the trip.':'Người chỉ xem không mở được sổ chi phí. Kiểm tra lại vai trò của bạn trong chuyến.'
    : trip.role==='OWNER'
      ? en?'You own this trip. Check that the trip is open and reload any recent changes.':'Bạn là trưởng chuyến. Kiểm tra chuyến còn mở và tải lại các thay đổi mới nhất.'
      : en?'Check the account that accepted the invitation and your role in the trip.':'Kiểm tra tài khoản đã nhận lời mời và vai trò của bạn trong chuyến.';
  const access = topic(en ? 'Why can’t I edit?' : 'Sao mình không sửa được?',
    memories && trip.role==='OWNER' ? (en?'You own this trip. ':'Bạn là trưởng chuyến. ')+guidance : guidance,
    memories && trip.role
      ? !reader && (trip.stage==='past'||trip.stage==='active'||trip.stage==='closed')
        ? jump('footprints',en?'Find my map':'Đến nút Bản đồ dấu chân')
        : jump('itinerary',en?'Find my itinerary':'Đến lịch trình')
      : jump('trips',en ? 'Find my trips' : 'Tìm lối về Chuyến đi'));
  return <aside id={id} ref={panel} className="tm-help-panel" role="dialog" aria-labelledby={id+'-title'}>
    <header>
      <div><small>{screenNames[screen][en?1:0]}</small><h2 id={id+'-title'}>{label}</h2></div>
      <button type="button" aria-label={en?'Close help':'Đóng trợ giúp'} onClick={() => close(true)}>
        <X size={20} aria-hidden/>
      </button>
    </header>
    {screen === 'expenses' && !reader && <>
      {topic(en ? 'Where is my last expense?' : 'Khoản vừa lưu ở đâu?',
        pending ? en ? 'A save still needs checking. Review that operation before entering another expense.'
          : 'Có khoản cần kiểm tra. Xem lại lần lưu đó trước khi ghi khoản mới.'
        : en ? 'A private expense only appears in Only me. Open a ledger to clear category filters. If the row is missing, load more entries before trying to save again.'
          : 'Khoản riêng chỉ hiện ở Chỉ mình tôi. Mở sổ để bỏ lọc danh mục. Nếu chưa thấy dòng cần tìm, hãy tải thêm các khoản trước khi ghi lại.',
        pending ? jump('pending',en?'Find Check expense':'Đến nút Kiểm tra khoản chi') : <>
          {recent && ledgerAction('recent', recent === 'private'
            ? en ? 'View last save in Only me' : 'Xem lần lưu gần nhất ở Chỉ mình tôi'
            : en ? 'View last save in shared expenses' : 'Xem lần lưu gần nhất ở Chi phí chung')}
          {recent !== 'private' && ledgerAction('private',en?'Open Only me':'Mở Chỉ mình tôi')}
          {recent !== 'shared' && ledgerAction('shared',en?'Open shared expenses':'Mở Chi phí chung')}
        </>)}
      {topic(en?'What if the connection drops?':'Mất mạng lúc lưu thì sao?',
        en?'Keep the form open. Reconnect and check that save before entering anything again. Similar amounts do not prove duplication.'
          :'Giữ nguyên biểu mẫu. Khi có mạng, kiểm tra lần lưu đó trước khi nhập lại. Hai khoản cùng số tiền vẫn có thể là hai lần chi khác nhau.')}
    </>}
    {screen === 'planner' && <>
      {!reader && topic(en?'How do I plan a stop?':'Tự thêm hoặc đổi giờ thế nào?',
        en?'Pick the day, then Add activity. To change a time, open the stop and edit its time. Check the other stops before saving.'
          :'Chọn ngày rồi chọn Thêm hoạt động. Muốn đổi giờ, mở điểm dừng và sửa giờ. Kiểm tra các chặng còn lại trước khi lưu.',
        jump('add',en?'Find Add activity':'Đến nút Thêm hoạt động'))}
      {topic(en?'Where is the map?':'Xem các điểm trên bản đồ ở đâu?',
        en?'Select the day and open the map. Only stops with coordinates have a pin. The list works without a map.'
          :'Chọn ngày rồi mở bản đồ. Chỉ điểm có tọa độ mới hiện ghim. Bạn vẫn xem được lịch theo danh sách khi bản đồ không tải được.',
        jump('map',en?'Find map controls':'Đến nút bản đồ'))}
    </>}
    {screen === 'today' && <>
      {topic(en?'How do I get directions?':'Tìm đường đến điểm tiếp theo?',
        en?'Check the next stop. Directions opens an external map only when you select it. You can enter the starting point yourself.'
          :'Kiểm tra điểm tiếp theo. Khi bạn bấm Chỉ đường, bản đồ bên ngoài sẽ mở. Bạn có thể tự nhập điểm xuất phát.',
        jump('directions',en?'Find the map link':'Đến nút bản đồ'))}
      {topic(en?'What is still on today?':'Hôm nay còn những chặng nào?',
        en?'Check the trip and date, then review the stops in order. If no stops are listed, check your itinerary.'
          :'Kiểm tra tên chuyến và ngày, rồi xem các điểm theo thứ tự. Nếu chưa có điểm nào, hãy kiểm tra lại Lịch trình.',
        jump('agenda',en?'Find today’s stops':'Đến lịch trong ngày'))}
    </>}
    {screen === 'members' && <>
      {topic(en?'Who can see or edit the trip?':'Ai có thể xem hoặc sửa chuyến?',
        en?'Check the role guide. Managing the trip fund requires a separate permission.'
          :'Mở Quyền từng vai trò. Quyền quản lý quỹ do chủ chuyến cấp riêng.',
        jump('roles',en?'Find the role guide':'Đến Quyền từng vai trò'))}
      {topic(en?'How do I invite someone?':'Mời người đi cùng thế nào?',
        en?'If you can invite, select the recipient and role. Sending an invitation does not add anyone to the group chat.'
          :'Nếu có quyền mời, chọn đúng người và vai trò rồi xem lại trước khi gửi. Lời mời không tự thêm người vào nhóm chat.',
        jump('invite',en?'Find Invite':'Đến nút Mời bạn đồng hành'))}
    </>}
    {screen === 'offline' && topic(en?'Can I keep working?':'Mình còn xem được gì?',
      en?'Trip access must be rechecked when online. Keep any open draft and check its status before retrying.'
        :'Khi có mạng, TripMate sẽ kiểm tra lại quyền truy cập. Giữ bản nhập đang mở và xem lại trạng thái trước khi thử lưu lần nữa.',
      jump('downloaded',en?'Find downloaded copy':'Đến bản đã tải'))}
    {screen === 'trips' && topic(en?'How do I start a trip?':'Bắt đầu chuyến mới thế nào?',
      en?'Choose Create trip, enter a name and destination, then check the dates before saving. You can invite people later.'
        :'Chọn Tạo chuyến đi, nhập tên và điểm đến rồi kiểm tra ngày trước khi lưu. Bạn có thể mời bạn đồng hành sau.')}
    {screen === 'community' && topic(en?'A post asks for my private details':'Bài viết yêu cầu thông tin riêng?',
      en?'Posts are written by community members. Never share a sign-in code, payment details or your private itinerary. Use the post menu to report the post.'
        :'Bài viết là nội dung của thành viên. Đừng chia sẻ mã đăng nhập, thông tin thanh toán hay lịch riêng. Bạn có thể báo cáo ở menu bài viết.')}
    {screen === 'place' && <>
        {topic(en?'Is this place open?':'Xem giờ mở cửa ở đâu?',en?'Open Before you go for hours and sources. If hours are missing, check with the venue or ask in Q&A.':'Mở Trước khi đi để xem giờ và nguồn. Nếu chưa có giờ, liên hệ địa điểm hoặc đặt câu hỏi ở Hỏi đáp.')}
        {topic(en?'How do I add a stop?':'Thêm vào lịch thế nào?',en?'Sign in and choose Add to trip. Pick a trip and a day, then review before saving.':'Đăng nhập và chọn Thêm vào chuyến đi. Chọn chuyến, ngày rồi xem lại trước khi lưu.')}
        {topic(en?'Is the pin wrong?':'Ghim trên bản đồ bị sai?',en?'Check the address in the map. Copy a description of the problem below. Leave out private addresses.':'Đối chiếu địa chỉ trên bản đồ. Bạn có thể soạn và sao chép mô tả bên dưới. Nhớ bỏ địa chỉ riêng tư.')}
      </>}
      {screen === 'search' && topic(en?'How do I search nearby?':'Tìm quanh một nơi thế nào?',en?'Try “cà phê gần Hồ Xuân Hương”. Distances are straight lines. If a pin is missing, search by city.':'Thử “cà phê gần Hồ Xuân Hương”. Khoảng cách tính theo đường thẳng. Nếu thiếu ghim, thử tìm theo thành phố.')}
      {['planner','expenses','members','memories','trips','today','access'].includes(screen) && access}
    {topic(en?'Describe an issue':'Soạn mô tả sự cố',
      en?'Live support is unavailable. TripMate won’t send this note.'
        :'Chưa có hỗ trợ trực tiếp. TripMate không gửi nội dung này.',
      <SupportNote key={screen} screen={screen} en={en}/>)}
    {failure && <p role="status">{en?'That control is unavailable. Check your connection and access.':'Mục này chưa sẵn sàng. Kiểm tra kết nối và quyền truy cập.'}</p>}
    <AskOnly en={en}/>
  </aside>;
}

function AskOnly({en}: {en:boolean}) {
  const uid = useSession(state => state.verified ? state.user?.uid : undefined);
  const enabled = useAskOnly();
  const [temporary, setTemporary] = useState(false);
  if (!uid) return null;
  return <footer>
    <button type="button" role="switch" aria-checked={enabled}
      onClick={()=>setTemporary(!setAskOnly(uid,!enabled))}>
      {en?'Only when I ask':'Chỉ khi tôi hỏi'}<i aria-hidden/>
    </button>
    <small>{temporary ? en?'This choice only lasts for this session.':'Lựa chọn chỉ có hiệu lực trong phiên này.'
      : en?'Silence optional trip suggestions on this device. Save status stays visible.'
        :'Tắt gợi ý tùy chọn cho mọi chuyến trên thiết bị này. Bạn vẫn thấy trạng thái lưu.'}</small>
  </footer>;
}

function SupportNote({screen,en}: {screen:HelpScreen; en:boolean}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [copied,setCopied] = useState<boolean>();
  const [pending,setPending] = useState(false);
  const [empty,setEmpty] = useState(false);
  async function copy() {
    const field = input.current;
    const text = field?.value.trim();
    if (!field || !text || pending) return;
    setPending(true);
    setCopied(undefined);
    // A permission dialog can outlive this panel or the text the user chose.
    // Never announce or select a new draft for the previous copy request.
    const current = () => input.current === field && field.value.trim() === text;
    try {
      await navigator.clipboard.writeText(text);
      if (current()) setCopied(true);
    } catch {
      if (current()) { setCopied(false); field.select(); }
    } finally {
      setPending(false);
    }
  }
  return <>
    <textarea ref={input} rows={5} maxLength={500} autoComplete="off" spellCheck={false}
      aria-label={en?'Support note':'Mô tả cần hỗ trợ'} defaultValue={supportNote(screen,en)}
      onChange={event=>{setEmpty(!event.currentTarget.value.trim()); setCopied(undefined);}}/>
    <button type="button" className="tm-help-action" onClick={copy} disabled={empty}
      aria-disabled={pending || empty} aria-busy={pending}>{en?'Copy note':'Sao chép mô tả'}</button>
    {copied !== undefined && <p role="status">{copied ? en?'Copied.':'Đã sao chép.'
      : en?'Copy the selected text manually.':'Hãy sao chép thủ công phần đã chọn.'}</p>}
  </>;
}
