// No URL lookup, album or cross-route cache. Only a live restricted tile
// can offer its own bytes, and only while the original element stays mounted.
export type RefreshTile = (stale: Blob) => Promise<Blob> | undefined;
const sources = new WeakMap<HTMLImageElement, { path: string; generation: number; file: Blob; refresh: RefreshTile }>();

export function markSource(image: HTMLImageElement, path: string, generation: number, file: Blob, refresh: RefreshTile) {
  sources.set(image, { path, generation, file, refresh });
  return () => { sources.delete(image); };
}

export function visibleFile(image: HTMLImageElement, path: string, generation: number) {
  const source = sources.get(image);
  // React can mount the blob before the browser decodes the image. The file
  // is already complete and still requires fresh authorization and a digest
  // match in openRestricted. Never lend a tile that has failed to load.
  if (source?.path === path && source.generation === generation && image.isConnected &&
      !document.hidden && (!image.complete || image.naturalWidth > 0)) return source;
}

// An early tap can join only the transfer behind its own loading indicator.
// Do not keep a settled file here or find another reader by URL.
type Transfer = { path: string; generation: number; file: Promise<Blob>; recover: (blob: Blob) => void; refresh: RefreshTile; active: () => boolean };
const transfers = new WeakMap<Element, Transfer>();

export function markLoading(indicator: Element, transfer: Transfer) {
  transfers.set(indicator, transfer);
  const clear = () => {
    if (transfers.get(indicator) === transfer) transfers.delete(indicator);
  };
  void transfer.file.then(clear, clear);
}

export function pendingFile(link: HTMLAnchorElement, path: string, generation: number) {
  const indicator = link.querySelector('[role="status"]');
  const transfer = indicator && transfers.get(indicator);
  if (transfer?.path === path && transfer.generation === generation && transfer.active()) return transfer;
}
