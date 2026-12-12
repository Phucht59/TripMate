const demoImages: Record<string, string> = {
  'demo-owner': '/assets/demo/owner.webp',
  'demo-companion': '/assets/demo/companion.webp',
  'demo-viewer': '/assets/demo/viewer.webp',
};

export function Avatar({ handle, name = handle, className = '' }: { handle: string; name?: string; className?: string }) {
  const photo = import.meta.env.DEV ? demoImages[handle] : undefined;
  return <span className={('tm-avatar ' + className).trim()} aria-hidden="true">
    {photo ? <img src={photo} alt="" /> : name.trim().slice(0, 1).toLocaleUpperCase('vi')}
  </span>;
}
