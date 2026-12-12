import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function ActionMenu({ trigger, label, children, className }: {
  trigger: ReactNode; label: string; children: ReactNode; className?: string;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  function close(restore = true) {
    const node = root.current;
    if (!node) return;
    node.open = false;
    if (restore) node.querySelector('summary')?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    const node = root.current;
    const panel = node?.querySelector<HTMLElement>('.tm-action-menu-panel');
    if (!node || !panel || !open) return;
    const align = () => {
      const rect = node.getBoundingClientRect();
      const above = rect.top - 14;
      const below = innerHeight - rect.bottom - 14;
      const flip = below < panel.scrollHeight && above > below;
      panel.style.maxHeight = Math.max(60, flip ? above : below) + 'px';
      panel.style.top = flip ? 'auto' : 'calc(100% + 5px)';
      panel.style.bottom = flip ? 'calc(100% + 5px)' : 'auto';
      const end = rect.left + panel.offsetWidth > innerWidth - 10 || node.matches('.tm-post-menu,.tm-mobile-overflow');
      const left = Math.max(10, Math.min(innerWidth - panel.offsetWidth - 10, end ? rect.right - panel.offsetWidth : rect.left));
      panel.style.left = left - rect.left + 'px';
      panel.style.right = 'auto';
      panel.style.transformOrigin = (rect.left - left + rect.width / 2) + 'px ' + (flip ? 'bottom' : 'top');
    };
    const dismiss = (event: Event) => {
      // WebKit can focus the surrounding main or dialog between pointerdown
      // and click on a menu button. Outside presses still dismiss on pointerdown.
      if (event.type === 'focusin' && event.target === node.closest('dialog, main')) return;
      if (!node.contains(event.target as Node)) close(false);
    };
    align();
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    window.addEventListener('resize', align);
    window.addEventListener('scroll', align, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      window.removeEventListener('resize', align);
      window.removeEventListener('scroll', align, true);
    };
  }, [open]);
  return <details ref={root} onToggle={event => setOpen(event.currentTarget.open)}
    className={['tm-action-menu', className].filter(Boolean).join(' ')} onKeyDown={event => {
      const node = event.currentTarget;
      if (event.key === 'Escape' && node.open) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      if (!node.open && !event.key.startsWith('Arrow')) return;
      event.preventDefault();
      node.open = true;
      const actions = Array.from(node.querySelectorAll<HTMLElement>('.tm-action-menu-panel :is(button:enabled,a[href])'));
      const index = actions.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? actions.length - 1 :
        event.key === 'ArrowDown' ? (index + 1) % actions.length : index <= 0 ? actions.length - 1 : index - 1;
      actions[next]?.focus();
    }}>
    <summary aria-label={label}>{trigger}</summary>
    <div className="tm-action-menu-panel tm-static-panel" onClick={event => {
      if ((event.target as Element).closest('button:enabled, a')) close();
    }}>{children}</div>
  </details>;
}
