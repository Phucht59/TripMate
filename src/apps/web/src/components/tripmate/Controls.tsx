import './decision.css';
import { canMove, motion } from '@/lib/motion';
import { expandGlass, foldGlass } from './glassMotion';
import { useTranslate } from '@/lib/language';
import { useId, useLayoutEffect, useRef, type KeyboardEventHandler, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { TripMateError } from '@/lib/api';
import { useViewportSpace } from '@/lib/useViewportSpace';

export function Message({ error, loading, retry }: { error?: Error; loading?: boolean; retry?: () => void }) {
  const t = useTranslate();
  if (loading) return <p role="status" className="tm-muted tm-loading">{t("Đang tải…")}</p>;
  if (!error) return null;
  return <div role="alert" className="tm-message">
    <p>{t(error.message)}</p>
    {error instanceof TripMateError && error.status === 401
      ? <Link className="tm-button" to="/auth">{t("Đăng nhập")}</Link>
      : retry && <button className="tm-button" type="button" onClick={retry}>{t("Kiểm tra & thử lại")}</button>}
  </div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="tm-empty">{children}</p>;
}

// React reconnects effects inside out when an Activity resumes. Native
// dialogs stack in showModal order, so give each closed ancestor its turn
// first. Walk up the DOM once, without polling or delaying a paint.
function queueDialogOpen(dialog: HTMLDialogElement, show: () => void) {
  const parent = dialog.parentElement?.closest<HTMLDialogElement>('dialog.tm-dialog:not([open])');
  if (parent) queueMicrotask(() => queueDialogOpen(parent, show));
  else queueMicrotask(show);
}

// showModal makes the page inert, but browsers can still move Tab into
// their address bar. Keep native navigation inside the form and only wrap
// its two boundaries. Recompute when tabbing: sections and buttons change.
const cycleDialog: KeyboardEventHandler<HTMLDialogElement> = event => {
  const dialog = event.currentTarget;
  if (event.key !== 'Tab' || event.defaultPrevented || event.nativeEvent.isComposing ||
      event.ctrlKey || event.altKey || event.metaKey || !dialog.open ||
      !(event.target instanceof HTMLElement) || event.target.closest('dialog') !== dialog) return;
  const active = event.target;
  const targets = Array.from(dialog.querySelectorAll<HTMLElement>(
    'button,a[href],input,select,textarea,summary,[contenteditable="true"],[tabindex],video[controls],audio[controls],iframe',
  )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
    el.closest('dialog') === dialog && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
  // Do not trap a field with its own internal Tab order (date, media, etc.).
  const heading = dialog.querySelector('.tm-dialog-header h2');
  if (active !== heading && !active.matches('button,summary,a[href],textarea,input[type="checkbox"]')) return;
  const first = targets[0], last = targets.at(-1);
  const next = event.shiftKey ? (active === first || active === heading) && last : active === last && first;
  if (!next) return;
  next.focus();
  if (document.activeElement === next) event.preventDefault();
};

export function Modal({ onKeyDown, dismissInPlace, title, emblem, headerAction, children, close, footer, className = '', preset = 'modal-surface', wide = false, alert = false, busy = false, sheet = false, drawer = false }: {
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
  dismissInPlace?: boolean;
  title: string; emblem?: ReactNode; headerAction?: ReactNode; children: ReactNode; close: () => void; footer?: ReactNode; className?: string;
  preset?: 'modal-surface' | 'inspector-panel'; wide?: boolean;
  alert?: boolean; busy?: boolean; sheet?: boolean; drawer?: boolean;
}) {
  const t = useTranslate();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useViewportSpace(ref);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open || className !== 'tm-dialog-composer') return;
    dialog.querySelector('.tm-dialog-body')?.scrollTo({top:0,behavior:'instant'});
    dialog.querySelector<HTMLElement>('.tm-dialog-header h2')?.focus({preventScroll:true});
  }, [title,className]);
  const leaving = useRef(false);
  const startedInside = useRef(false);
  function dismiss() {
    if (busy) return;
    const dialog = ref.current;
    if (dismissInPlace || !dialog || !canMove()) return close();
    if (className === 'tm-create-sheet' || (className === 'tm-attachment-sheet' && matchMedia('(max-width:767px)').matches)) return foldGlass(dialog, () => { if (dialog.open && dialog === ref.current) close(); });
    if (leaving.current) return;
    leaving.current = true;
    dialog.dataset.closing = "true";
    // Keep fixed gallery controls anchored to the viewport during dismissal.
    const offset = dialog.classList.contains('tm-dialog-post-detail') && matchMedia('(min-width:1024px)').matches
      ? 'none' : drawer ? '-12px 0' : sheet && matchMedia('(width < 768px)').matches ? '0 24px' : '0 6px';
    const animation = dialog.animate([{ opacity: 1 }, { opacity: 0, translate: offset }], {
      duration: className === 'tm-dialog-composer' ? motion.standardMs : motion.fastMs, easing: motion.exit,
    });
    const finish = () => {
      leaving.current = false;
      delete dialog.dataset.closing;
      if (dialog.open && dialog === ref.current) close();
    };
    animation.onfinish = animation.oncancel = finish;
  }
  // Close and restore focus during the removal commit. Passive cleanup can
  // run after the browser already moved focus to the document body.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let previous: HTMLElement | null = null;
    // Skip a transient mount before forcing layout and native focus.
    let active = true;
    queueDialogOpen(dialog, () => {
      if (!active || !dialog.isConnected) return;
      previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const initial = dialog.querySelector<HTMLElement>('[data-cancel], [data-initial-focus]');
      // Let showModal resolve focus once, without first focusing the close button.
      const heading = dialog.querySelector<HTMLElement>('.tm-dialog-header h2');
      if (initial) initial.autofocus = true;
      else if (heading) heading.autofocus = true;
      dialog.showModal();
      const create = dialog.classList.contains('tm-create-sheet');
      if (create || (dialog.classList.contains('tm-attachment-sheet') && matchMedia('(max-width:767px)').matches)) {
        const anchor = document.querySelector<HTMLElement>(create ? '.tm-mobile-bottom nav' : '.tm-inbox-thread .tm-chat-input');
        if (anchor) expandGlass(dialog, anchor);
      }
      if (!initial && heading) heading.focus({preventScroll:true});
      if (initial && document.activeElement !== initial) initial.focus({ preventScroll: true });
    });
    return () => {
      active = false;
      if (!dialog.open) return;
      dialog.close();
      previous?.focus({ preventScroll: true });
      // A parent form can reflow while a nested dialog is open (e.g. text
      // zoom). Reveal only its restored control, never scroll the page below.
      const trigger=previous;
      const body=trigger?.closest<HTMLElement>('.tm-dialog-body');
      if(trigger && body)requestAnimationFrame(()=>{
        if(document.activeElement!==trigger || !body.closest('dialog[open]'))return;
        const bounds=body.getBoundingClientRect();
        const rect=trigger.getBoundingClientRect();
        const gap=6;
        if(rect.height+2*gap>body.clientHeight || !rect.height)return;
        const top=bounds.top+body.clientTop+gap;
        const bottom=top+body.clientHeight-2*gap;
        if(rect.top<top)body.scrollTop+=Math.floor(rect.top-top);
        else if(rect.bottom>bottom)body.scrollTop+=Math.ceil(rect.bottom-bottom);
      });
    };
  }, []);
  return <dialog ref={ref} onKeyDown={event => {
    onKeyDown?.(event);
    cycleDialog(event);
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing ||
        !(event.target instanceof Element) || event.target.closest('dialog') !== event.currentTarget) return;
    // Chromium can deliver two cancel events from a segmented time field.
    // The second may not be cancelable. Give the native picker first refusal,
    // then dispatch the same single dismiss as the header close button.
    const temporal = event.target.matches('input:is([type=time],[type=date],[type=datetime-local],[type=month],[type=week])');
    if (temporal && CSS.supports('selector(:open)') && event.target.matches(':open')) return;
    if (!temporal && className !== 'tm-dialog-composer') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) dismiss();
  }} onPointerDownCapture={event => {
    // Dragging an attachment choice onto the backdrop also fires a click
    // on the dialog. Keep the query when the press started on the panel.
    if (event.isPrimary) startedInside.current = event.target !== event.currentTarget;
  }} onClick={event => {
    const desktopPost = event.currentTarget.classList.contains('tm-dialog-post-detail') && matchMedia('(min-width:1024px)').matches;
    if ((desktopPost || className === 'tm-attachment-sheet') && startedInside.current && event.detail > 0) return;
    if (event.target !== event.currentTarget || alert || busy || !(desktopPost || drawer || className === 'tm-dialog-composer' || className === 'tm-create-sheet' || className === 'tm-attachment-sheet')) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
  }} className={`tm-dialog ${alert?'tm-decision':''} ${wide ? 'tm-dialog-wide' : ''} ${sheet ? 'tm-dialog-sheet' : ''} ${drawer ? 'tm-dialog-drawer' : ''} ${className}`} aria-labelledby={id} role={alert ? 'alertdialog' : undefined}
    aria-describedby={alert ? id + '-body' : undefined} aria-busy={busy || undefined}
    onCancel={event => {
      // A nested portal also dispatches its React cancel event to this dialog.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      dismiss();
    }}>
    <div className={`tm-dialog-panel tm-dialog-panel--${preset}`}>
      <header className="tm-dialog-header">
        <h2 tabIndex={-1} id={id}>{emblem}{title}</h2>
        {headerAction}
        {!alert && <button type="button" aria-label={t("Đóng")} disabled={busy} className="tm-icon-button" onClick={dismiss}><X size={20} /></button>}
      </header>
      <div id={id + '-body'} className="tm-dialog-body">{children}</div>
      {footer && <footer className="tm-dialog-footer">{footer}</footer>}
    </div>
  </dialog>;
}

export function ConfirmRemoval({ sheet = false, title, children, pending, error, cancel, confirm, label = 'Xác nhận xóa', keep = 'Giữ lại', progress = 'Đang xóa…' }: {
  sheet?: boolean; title: string; children: ReactNode; pending: boolean; error?: Error; cancel: () => void;
  confirm: () => void; label?: string; keep?: string; progress?: string;
}) {
  const t = useTranslate();
  return <Modal title={title} sheet={sheet} alert busy={pending} close={cancel} className="tm-confirm-removal" footer={<>
    <button type="button" data-cancel className="tm-button" disabled={pending} onClick={cancel}>{t(keep)}</button>
    <button type="button" className="tm-button tm-destructive" disabled={pending} onClick={confirm}>
      {t(pending ? progress : label)}
    </button>
  </>}>
    <p>{children}</p>
    <Message error={error} />
  </Modal>;
}

export function More({ cursor, pending, onMore }: { cursor?: string | null; pending?: boolean; onMore: () => void }) {
  const t = useTranslate();
  return cursor && <button type="button" className="tm-button" disabled={pending} onClick={onMore}>{t("Tải thêm")}</button>;
}
