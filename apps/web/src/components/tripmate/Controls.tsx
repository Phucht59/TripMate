import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { TripMateError } from '@/lib/api';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { LiquidGlassSurface } from './LiquidGlassSurface';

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

export function Modal({ title, emblem, children, close, footer, className = '', preset = 'modal-surface', wide = false, sheet = false, drawer = false }: {
  title: string; emblem?: ReactNode; children: ReactNode; close: () => void; footer?: ReactNode; className?: string;
  preset?: 'modal-surface' | 'inspector-panel'; wide?: boolean;
  sheet?: boolean; drawer?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useViewportSpace(ref);
  const leaving = useRef(false);
  function dismiss() {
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
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className={`tm-dialog ${wide ? 'tm-dialog-wide' : ''} ${sheet ? 'tm-dialog-sheet' : ''} ${drawer ? 'tm-dialog-drawer' : ''} ${className}`} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    <LiquidGlassSurface preset={preset}>
      <header className="tm-dialog-header">
        <h2 id={id}>{emblem}{title}</h2>
        <button type="button" aria-label="Đóng" className="tm-icon-button" onClick={dismiss}><X size={20} /></button>
      </header>
      <div className="tm-dialog-body">{children}</div>
      {footer && <footer className="tm-dialog-footer">{footer}</footer>}
    </LiquidGlassSurface>
  </dialog>;
}
