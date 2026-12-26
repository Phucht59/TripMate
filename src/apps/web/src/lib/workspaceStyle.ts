// Direct workspace links and local Vite builds already have the full CSS.
// Only a session that starts at / or /auth needs to upgrade the stylesheet.
let pending: Promise<void> | undefined;
export function workspaceStyleLink() {
  return typeof document === 'undefined' ? null : document.querySelector<HTMLLinkElement>('link[data-workspace-css]');
}

export function prepareWorkspaceStyle() {
  const entry = workspaceStyleLink();
  if (!entry?.dataset.workspaceCss) return;
  if (pending) return pending;
  const full = document.createElement('link');
  full.rel = 'stylesheet';
  full.crossOrigin = 'anonymous';
  full.href = entry.dataset.workspaceCss;
  pending = new Promise<void>((resolve, reject) => {
    full.onload = () => {
      entry.remove();
      resolve();
    };
    full.onerror = () => {
      full.remove();
      pending = undefined;
      reject(new Error('Workspace stylesheet unavailable'));
    };
    // Keep route-specific styles later in the cascade, even on a slow link.
    entry.after(full);
  });
  return pending;
}
