import { useEffect, useState } from 'react';

type Controls = typeof import('./refracted');

// Refract 0.1.1 uses its refractive displacement filter on Chromium.
// Other engines already have the same blur through the CSS material.
// Keep the real links usable while this optional enhancement loads.
function canRefract() {
  const hints = (navigator as Navigator & { userAgentData?: { brands?: {brand:string}[] } }).userAgentData;
  return !!hints?.brands?.some(entry => entry.brand === 'Chromium')
    && !matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active), (prefers-contrast: more)').matches;
}

export function useGlassControls(enabled: boolean, target: string) {
  const [controls, setControls] = useState<Controls | null>(null);
  useEffect(() => {
    if (!enabled || controls || !canRefract()) return;
    // Don't replace a control between press and release or while it owns focus.
    let keepNative = !!document.activeElement?.closest(target);
    const pressed = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(target)) keepNative = true;
    };
    const detach = () => {
      document.removeEventListener('pointerdown', pressed, true);
      document.removeEventListener('focusin', pressed, true);
    };
    document.addEventListener('pointerdown', pressed, true);
    document.addEventListener('focusin', pressed, true);
    void import('./refracted').then(module => {
      if (!keepNative) setControls(module);
    }, () => { /* Offline visits retain fully functional CSS controls. */ }).finally(detach);
    return () => {
      keepNative = true;
      detach();
    };
  }, [enabled, target, controls]);
  return controls;
}
