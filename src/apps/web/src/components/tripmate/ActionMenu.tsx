import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function ActionMenu({ trigger, label, children, className, onOpen, onClose }: {
  onOpen?: () => void; onClose?: (outside: Element | null) => void; trigger: ReactNode; label: string; children: ReactNode; className?: string;
}) {
  const root = useRef<HTMLDetailsElement>(null);
  const outside = useRef<Element | null>(null);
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
    // The comment and audience pickers are clipped by their dialog bodies.
    // Use the actual body so the menu also stays below the close controls.
    const body = node.matches('.tm-discussion-picker,.tm-audience-picker') ? node.closest('.tm-dialog-body') : null;
    // A pointer-opened summary may not receive focus in WebKit. Keep Escape
    // inside the picker, without taking focus back from someone already typing.
    if (body && !node.contains(document.activeElement)) node.querySelector('summary')?.focus({preventScroll:true});
    const shell = !node.closest('dialog') && node.closest('.tm-shell');
    const headers = shell ? [...shell.querySelectorAll<HTMLElement>(':scope > .tm-mobile-utility,:scope > .tm-topbar')] : [];
    const dock = shell ? shell.querySelector<HTMLElement>(':scope > .tm-mobile-bottom') : null;
    const align = () => {
      const rect = node.getBoundingClientRect();
      const bounds = body?.getBoundingClientRect();
      // Sticky navigation is painted above the feed. Reserve its actual
      // height, including safe areas, when deciding which side has room.
      const top = bounds?.top ?? Math.max(0,...headers.map(el=>el.getBoundingClientRect().bottom));
      const bottom = bounds?.bottom ?? (dock?.offsetHeight ? dock.getBoundingClientRect().top : innerHeight);
      const above = rect.top - top - 14;
      const below = bottom - rect.bottom - 14;
      // In short landscape views there is room for more than one option
      // beside the pin, but barely one above it.
      if (bounds && Math.max(above, below) < 105 && rect.right + 10 + panel.offsetWidth <= bounds.right) {
        panel.style.maxHeight = Math.max(0, bounds.height - 10) + 'px';
        panel.style.top = bounds.top + 5 - rect.top + 'px';
        panel.style.bottom = 'auto';
        panel.style.left = 'calc(100% + 5px)';
        panel.style.right = 'auto';
        panel.style.transformOrigin = 'left bottom';
        return;
      }
      if (shell && Math.max(above,below)<110 && rect.left-panel.offsetWidth>=15 && bottom-top>=120) {
        panel.style.maxHeight=bottom-top-16+'px';
        panel.style.top=top+8-rect.top+'px';
        panel.style.bottom='auto';
        panel.style.left='auto';
        panel.style.right='calc(100% + 5px)';
        panel.style.transformOrigin='right '+(rect.top+rect.height/2-top-8)+'px';
        return;
      }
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
      // Preserve the first dismissal target until the deferred toggle.
      // A following focus event can land on the dialog instead of the button.
      if (node.open && !node.contains(event.target as Node)) {
        outside.current = event.target instanceof Element ? event.target : null;
        close(false);
      }
    };
    align();
    const observer = body || shell ? new ResizeObserver(align) : null;
    if (body) observer?.observe(body);
    headers.forEach(el=>observer?.observe(el));
    if (dock) observer?.observe(dock);
    const viewport = body ? window.visualViewport : null;
    viewport?.addEventListener('resize', align);
    viewport?.addEventListener('scroll', align);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    window.addEventListener('resize', align);
    window.addEventListener('scroll', align, true);
    return () => {
      observer?.disconnect();
      viewport?.removeEventListener('resize', align);
      viewport?.removeEventListener('scroll', align);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      window.removeEventListener('resize', align);
      window.removeEventListener('scroll', align, true);
    };
  }, [open]);
  return <details ref={root} onToggle={event => {
    const expanded = event.currentTarget.open;
    setOpen(expanded);
    if (expanded) onOpen?.();
    else onClose?.(outside.current);
    outside.current = null;
  }}
    className={['tm-action-menu', className].filter(Boolean).join(' ')} onKeyDown={event => {
      const node = event.currentTarget;
      // Let the IME handle navigation while composing a place name.
      if (event.nativeEvent.isComposing) return;
      if (event.key === 'Escape' && node.open) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      if (!node.open && !event.key.startsWith('Arrow')) return;
      event.preventDefault();
      node.open = true;
      // Tab reaches the clear button. Arrow keys move from the search
      // field directly to a result, including when clear has focus.
      const actions = Array.from(node.querySelectorAll<HTMLElement>('.tm-action-menu-panel :is(input[type=search]:enabled,button:enabled:not(.tm-clear-address),a[href])'));
      const index = document.activeElement?.matches('.tm-clear-address') ? 0 : actions.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? actions.length - 1 :
        event.key === 'ArrowDown' ? (index + 1) % actions.length : index <= 0 ? actions.length - 1 : index - 1;
      const target=actions[next];
      target?.focus({preventScroll:true});
      const panel=target?.closest<HTMLElement>('.tm-action-menu-panel');
      if (panel && target) {
        const start=target.offsetTop;
        const end=start+target.offsetHeight;
        if(start<panel.scrollTop) panel.scrollTop=start;
        else if(end>panel.scrollTop+panel.clientHeight) panel.scrollTop=end-panel.clientHeight;
      }
    }}>
    <summary aria-label={label}>{trigger}</summary>
    <div className="tm-action-menu-panel tm-static-panel" onClick={event => {
      if ((event.target as Element).closest('button:enabled, a')) close();
    }}>{children}</div>
  </details>;
}
