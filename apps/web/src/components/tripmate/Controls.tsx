import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { TripMateError } from '@/lib/api';
import { useViewportSpace } from '@/lib/useViewportSpace';
import { LiquidGlassSurface } from './LiquidGlassSurface';

export function Message({ error, loading, retry }: { error?: Error; loading?: boolean; retry?: () => void }) {
  if (loading) return <p role="status" className="tm-muted">Đang tải…</p>;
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

export function Modal({ title, children, close, footer, className = '', preset = 'modal-surface', wide = false, sheet = false, drawer = false }: {
  title: string; children: ReactNode; close: () => void; footer?: ReactNode; className?: string;
  preset?: 'modal-surface' | 'inspector-panel'; wide?: boolean;
  sheet?: boolean; drawer?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useViewportSpace(ref);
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
    onCancel={event => { event.preventDefault(); close(); }}>
    <LiquidGlassSurface preset={preset}>
      <header className="tm-dialog-header">
        <h2 id={id}>{title}</h2>
        <button type="button" aria-label="Đóng" className="tm-icon-button" onClick={close}><X size={20} /></button>
      </header>
      <div className="tm-dialog-body">{children}</div>
      {footer && <footer className="tm-dialog-footer">{footer}</footer>}
    </LiquidGlassSurface>
  </dialog>;
}
