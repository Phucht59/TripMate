// Run before styles can paint, even when the app bundle or session is delayed.
(() => {
  let value;
  try { value = localStorage.getItem('tripmate.theme'); } catch { /* System palette. */ }
  document.documentElement.dataset.theme = value === 'dark' || value === 'light'
    ? value : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
})();
