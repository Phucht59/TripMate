import { useEffect, useRef, type ReactNode } from 'react';

export function ActionMenu({ trigger, label, children, className }: {
  trigger: ReactNode; label: string; children: ReactNode; className?: string;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (root.current?.open && !root.current.contains(event.target as Node)) root.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  return <details ref={root} className={['tm-action-menu', className].filter(Boolean).join(' ')} onKeyDown={event => {
    if (event.key === 'Escape' && root.current?.open) {
      event.stopPropagation();
      root.current.open = false;
      root.current.querySelector('summary')?.focus();
    }
  }}>
    <summary aria-label={label}>{trigger}</summary>
    <div className="tm-action-menu-panel tm-glass-fallback" onClick={event => {
      if ((event.target as Element).closest('button, a') && root.current) {
        root.current.open = false;
        root.current.querySelector('summary')?.focus();
      }
    }}>{children}</div>
  </details>;
}
