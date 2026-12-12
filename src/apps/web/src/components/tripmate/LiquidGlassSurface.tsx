import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ComponentPropsWithoutRef } from 'react';
import { glassMaterials } from './glassMaterial';
import { cn } from '@/lib/utils';

type Preset = 'floating-dock' | 'photo-dock';
type SurfaceProps = ComponentPropsWithoutRef<'div'> & { preset: Preset };
const GlassLayer = lazy(async () => {
  const { prepareGlassEngine } = await import('@/components/liquid-glass/engine');
  if (!await prepareGlassEngine()) return { default: () => <></> };
  return import('@/components/liquid-glass/glass-layer');
});

const mediaQuery = '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (pointer: coarse)';
const glassLimit = 1;
const surfaces = new Set<HTMLDivElement>();
const subscriptions = new Set<() => void>();

function detectGlassSupport() {
  if (matchMedia(mediaQuery).matches) return false;
  if (/Safari\//.test(navigator.userAgent) && !/Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent)) return false;
  const hardware = navigator as Navigator & { deviceMemory?: number };
  if (hardware.hardwareConcurrency <= 2 || (hardware.deviceMemory ?? 8) < 4) return false;
  return typeof WebGL2RenderingContext !== 'undefined';
}

function subscribe(callback: () => void) {
  subscriptions.add(callback);
  const query = matchMedia(mediaQuery);
  query.addEventListener('change', callback);
  return () => {
    subscriptions.delete(callback);
    query.removeEventListener('change', callback);
  };
}

function updateSurface(node: HTMLDivElement, visible: boolean) {
  if (surfaces.has(node) === visible) return;
  if (visible) surfaces.add(node);
  else surfaces.delete(node);
  subscriptions.forEach(callback => callback());
}

export function LiquidGlassSurface({ children, className, preset, ...props }: SurfaceProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const material = preset === 'photo-dock' ? glassMaterials.photo : glassMaterials.dock;
  useEffect(() => {
    if (!host || host.closest('dialog') || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => updateSurface(host, entry.isIntersecting));
    observer.observe(host);
    return () => {
      observer.disconnect();
      updateSurface(host, false);
    };
  }, [host]);
  const shader = useSyncExternalStore(subscribe, () => (
    host !== null && [...surfaces].slice(0, glassLimit).includes(host) && detectGlassSupport()
  ), () => false);

  return (
    <div {...props} ref={setHost} data-glass-host="" className={cn('tm-glass tm-glass-fallback', `tm-glass--${preset}`, className)}>
      {shader && <Suspense fallback={null}><GlassLayer {...material} /></Suspense>}
      {children}
    </div>
  );
}
