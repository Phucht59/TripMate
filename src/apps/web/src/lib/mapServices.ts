// The public build can retain the existing host allowlist. The catalog,
// bundled routes, manual coordinates and OSM embed are available either way.
export const onlineMaps = import.meta.env.VITE_MAP_SERVICES !== 'local';
