export const RADII_KM = [1, 2, 5, 10, 25];

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

// Region that fits a circle of radiusKm around the centre, with a margin.
export function regionFor(latitude: number, longitude: number, radiusKm: number) {
  const latitudeDelta = (2.4 * radiusKm) / 111;
  const longitudeDelta = latitudeDelta / Math.max(Math.cos((latitude * Math.PI) / 180), 0.01);
  return { latitude, longitude, latitudeDelta, longitudeDelta };
}

// Self-check: node --experimental-strip-types lib/geo.ts
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('geo.ts')) {
  const assert = (ok: boolean, msg: string) => { if (!ok) throw new Error(msg); };
  assert(formatDistance(640) === '640 m', '640');
  assert(formatDistance(999) === '999 m', '999');
  assert(formatDistance(1000) === '1.0 km', '1000');
  assert(formatDistance(2340) === '2.3 km', '2340');
  const r = regionFor(0, 0, 1);
  assert(Math.abs(r.latitudeDelta - 2.4 / 111) < 1e-9 && r.longitudeDelta === r.latitudeDelta, 'region at equator');
  assert(regionFor(60, 0, 1).longitudeDelta > regionFor(0, 0, 1).longitudeDelta, 'region widens with latitude');
  console.log('geo ok');
}
