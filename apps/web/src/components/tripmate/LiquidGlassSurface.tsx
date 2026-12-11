import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

type Preset = 'nav-pill' | 'segmented-bar' | 'floating-dock' | 'photo-dock' | 'modal-surface' | 'inspector-panel';
type SurfaceProps = ComponentPropsWithoutRef<'div'> & { preset: Preset };
const GlassLayer = lazy(() => import('@/components/liquid-glass/glass-layer'));

const mediaQuery = '(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (pointer: coarse)';
const glassLimit = 3;
const surfaces = new Set<HTMLDivElement>();
const subscriptions = new Set<() => void>();
let gpuAvailable: boolean | undefined;

function detectGlassSupport() {
  if (matchMedia(mediaQuery).matches) return false;
  if (/Safari\//.test(navigator.userAgent) && !/Chrome\/|Chromium\/|Edg\//.test(navigator.userAgent)) return false;
  const hardware = navigator as Navigator & { deviceMemory?: number };
  if (hardware.hardwareConcurrency <= 2 || (hardware.deviceMemory ?? 8) < 4) return false;
  if (gpuAvailable === undefined) {
    try {
      const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      gpuAvailable = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      gpuAvailable = false;
    }
  }
  return gpuAvailable;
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
  const optical = ['segmented-bar', 'floating-dock', 'photo-dock'].includes(preset);
  useEffect(() => {
    if (!host || !optical || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => updateSurface(host, entry.isIntersecting));
    observer.observe(host);
    return () => {
      observer.disconnect();
      updateSurface(host, false);
    };
  }, [host, optical]);
  const shader = useSyncExternalStore(subscribe, () => (
    optical && host !== null && [...surfaces].slice(0, glassLimit).includes(host) && detectGlassSupport()
  ), () => false);

  return (
    <div {...props} ref={setHost} className={cn('tm-glass tm-glass-fallback', `tm-glass--${preset}`, className)}>
      {shader && <Suspense fallback={null}><GlassLayer swell={false} pull={false} tint={0.7} blur={14}
        optics={{ cursorLight: false, saturation: 1.6 }} /></Suspense>}
      {children}
    </div>
  );
}
