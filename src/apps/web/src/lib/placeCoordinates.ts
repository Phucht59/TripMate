export function metres([a,b]:[number,number],[c,d]:[number,number]){
  const rad=Math.PI/180;
  const h=Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2;
  return Math.round(12742000*Math.asin(Math.min(1,Math.sqrt(h))));
}

// The catalog treats [0, 0] as unknown. A single zero is valid.
export function hasCoordinates(p: unknown): p is [number, number] {
  return Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) &&
    Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && (p[0] !== 0 || p[1] !== 0);
}
