// A post may move while the tab is hidden. Save only its ID and geometry.
// Always resolve it against the newly authorized cards, never the old DOM.
export function postAnchor() {
  const row = Array.from(document.querySelectorAll<HTMLElement>('.tm-discovery-content [data-feed-id], .tm-place-post-grid [data-feed-id]'))
    .find(item => item.getBoundingClientRect().bottom > 120 && item.getBoundingClientRect().top < innerHeight);
  return row && { id: row.dataset.feedId, top: row.getBoundingClientRect().top };
}

export function returnToResults(top: number, anchor?: ReturnType<typeof postAnchor>) {
  const row = anchor && Array.from(document.querySelectorAll<HTMLElement>('[data-feed-id]'))
    .find(item => item.dataset.feedId === anchor.id);
  if (row && anchor) window.scrollBy(0, row.getBoundingClientRect().top - anchor.top);
  else window.scrollTo(0, top);
}
