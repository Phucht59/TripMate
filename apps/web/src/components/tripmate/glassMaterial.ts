import type { GlassLayerProps } from '@/components/liquid-glass/glass-layer';

const clear = {
  material: 'clear', tint: .32, blur: 5, swell: false, pull: false,
  optics: {
    bendMode: 'bezel', bendDepth: .38, refraction: .86, zoom: 1.012, dispersion: .08,
    rimShine: .36, mirror: .78, reflection: .72, fresnel: .7, caustic: .42,
    frostMix: .84, frostEdge: .38, saturation: 1.12, cursorLight: true,
    dark: { tint: .39, tintColor: '#191e29' },
  },
} satisfies GlassLayerProps;

export const glassMaterials = {
  dock: clear,
  photo: { ...clear, tint: .62, blur: 8, backdrop: '[data-today-backdrop]',
    optics: { ...clear.optics, tintColor: '#0d1320', dark: { tint: .62 }, rimShine: .42 } },
} satisfies Record<string, GlassLayerProps>;
