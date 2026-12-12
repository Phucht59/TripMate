import mark from '../../../../../packages/design-tokens/assets/brand/mark.svg?raw';
import { cn } from '@/lib/utils';

const markSvg = mark.replace(/#1f2430/i, 'currentColor');
const icons = import.meta.glob('../../../../../packages/design-tokens/assets/icons/**/*.svg', {
  eager: true, import: 'default', query: '?raw',
}) as Record<string, string>;

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <span className="tm-brand">
      <span className="tm-brand-mark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markSvg }} />
      <span className={cn(compact && 'sr-only', 'tm-wordmark')}>TripMate</span>
    </span>
  );
}

export function BrandIcon({ name, selected, className }: { name: string; selected?: boolean; className?: string }) {
  const prefix = '../../../../../packages/design-tokens/assets/icons/';
  const source = icons[`${prefix}${selected ? 'selected/' : ''}${name}.svg`] ?? icons[`${prefix}${name}.svg`];
  return <span aria-hidden="true" className={cn('tm-brand-icon', className)} dangerouslySetInnerHTML={{ __html: source ?? '' }} />;
}
