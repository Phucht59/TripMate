import {usePortrait} from '@/lib/portraits';
const demoImages: Record<string, string> = {
  'demo-owner': '/assets/demo/owner.webp',
  'demo-companion': '/assets/demo/companion.webp',
  'demo-viewer': '/assets/demo/viewer.webp',
};

export function Avatar({ handle, name = handle, className = '' }: { handle: string; name?: string; className?: string }) {
  const photo = usePortrait(handle) ?? (import.meta.env.DEV ? demoImages[handle] : undefined);
  const words = (name.trim() || handle).split(/\s+/);
  const initials = [words[0], ...(words.length > 1 ? [words.at(-1)!] : [])]
    .map(word => Array.from(word)[0]).join('').toLocaleUpperCase('vi');
  const tone = Array.from(handle).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
  return <span data-initials={photo ? undefined : initials} data-tone={photo ? undefined : tone} className={('tm-avatar ' + className).trim()} aria-hidden="true">
    {photo && <img src={photo} alt="" />}
  </span>;
}
