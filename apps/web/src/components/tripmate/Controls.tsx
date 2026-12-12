import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { TripMateError } from '@/lib/api';
import { useViewportSpace } from '@/lib/useViewportSpace';

export function Message({ error, loading, retry }: { error?: Error; loading?: boolean; retry?: () => void }) {
  if (loading) return <p role="status" className="tm-muted tm-loading">Đang tải…</p>;
  if (!error) return null;
  return <div role="alert" className="tm-message">
    <p>{error.message}</p>
    {error instanceof TripMateError && error.status === 401
      ? <Link className="tm-button" to="/auth">Đăng nhập</Link>
      : retry && <button className="tm-button" type="button" onClick={retry}>Kiểm tra & thử lại</button>}
  </div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="tm-empty">{children}</p>;
}

export function Modal({ title, emblem, children, close, footer, className = '', preset = 'modal-surface', wide = false, alert = false, busy = false, sheet = false, drawer = false }: {
  title: string; emblem?: ReactNode; children: ReactNode; close: () => void; footer?: ReactNode; className?: string;
  preset?: 'modal-surface' | 'inspector-panel'; wide?: boolean;
  alert?: boolean; busy?: boolean; sheet?: boolean; drawer?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useViewportSpace(ref);
  const leaving = useRef(false);
  function dismiss() {
    if (busy) return;
    const dialog = ref.current;
    if (!dialog || matchMedia('(prefers-reduced-motion: reduce)').matches) return close();
    if (leaving.current) return;
    leaving.current = true;
    const offset = drawer ? '-12px 0' : sheet && matchMedia('(width < 768px)').matches ? '0 24px' : '0 6px';
    const animation = dialog.animate([{ opacity: 1 }, { opacity: 0, translate: offset }], {
      duration: 130, easing: 'ease-in',
    });
    const finish = () => {
      leaving.current = false;
      if (dialog.open && dialog === ref.current) close();
    };
    animation.onfinish = animation.oncancel = finish;
  }
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Skip a transient mount before forcing layout and native focus.
    let active = true;
    queueMicrotask(() => {
      if (!active || !dialog.isConnected) return;
      const initial = dialog.querySelector<HTMLElement>('[data-cancel], [data-initial-focus]');
      // Let showModal resolve focus once, without first focusing the close button.
      if (initial) initial.autofocus = true;
      dialog.showModal();
      if (initial && document.activeElement !== initial) initial.focus({ preventScroll: true });
    });
    return () => {
      active = false;
      if (!dialog.open) return;
      dialog.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} onClick={event => {
    if (event.target !== event.currentTarget || alert || busy || !(drawer || className === 'tm-dialog-composer')) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
  }} className={`tm-dialog ${wide ? 'tm-dialog-wide' : ''} ${sheet ? 'tm-dialog-sheet' : ''} ${drawer ? 'tm-dialog-drawer' : ''} ${className}`} aria-labelledby={id} role={alert ? 'alertdialog' : undefined}
    aria-describedby={alert ? id + '-body' : undefined} aria-busy={busy || undefined}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <div className={`tm-dialog-panel tm-dialog-panel--${preset}`}>
      <header className="tm-dialog-header">
        <h2 id={id}>{emblem}{title}</h2>
        {!alert && <button type="button" aria-label="Đóng" disabled={busy} className="tm-icon-button" onClick={dismiss}><X size={20} /></button>}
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
  return <Modal title={title} sheet={sheet} alert busy={pending} close={cancel} className="tm-confirm-removal" footer={<>
    <button type="button" data-cancel className="tm-button" disabled={pending} onClick={cancel}>{keep}</button>
    <button type="button" className="tm-button tm-destructive" disabled={pending} onClick={confirm}>
      {pending ? progress : label}
    </button>
  </>}>
    <p>{children}</p>
    <Message error={error} />
  </Modal>;
}

export function More({ cursor, pending, onMore }: { cursor?: string | null; pending?: boolean; onMore: () => void }) {
  return cursor && <button type="button" className="tm-button" disabled={pending} onClick={onMore}>Tải thêm</button>;
}
