import type { Point, Region } from './AppMap.types';

type Bounds = [west: number, south: number, east: number, north: number];

export const regionToBounds = (r: Region): Bounds => [
  r.longitude - r.longitudeDelta / 2, r.latitude - r.latitudeDelta / 2,
  r.longitude + r.longitudeDelta / 2, r.latitude + r.latitudeDelta / 2,
];

export const viewToRegion = ({ bounds: [west, south, east, north] }: { bounds: Bounds }): Region => ({
  latitude: (south + north) / 2, longitude: (west + east) / 2,
  latitudeDelta: north - south, longitudeDelta: east - west,
});

/** MapLibre draws circles in pixels, so a radius in metres has to be a polygon. */
export function circlePolygon({ latitude, longitude }: Point, metres: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const lat = metres / 111320;
  const lon = lat / Math.cos((latitude * Math.PI) / 180);
  const ring = Array.from({ length: 65 }, (_, i) => {
    const angle = ((i % 64) / 64) * 2 * Math.PI;
    return [longitude + lon * Math.cos(angle), latitude + lat * Math.sin(angle)];
  });
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** A view about 8 radii tall, so a small circle is not hidden under its pin (1 degree of latitude is about 111 km). */
export function regionAround(center: Point, radius: number): Region {
  const delta = Math.min(0.05, Math.max(0.001, (radius * 8) / 111000));
  return { ...center, latitudeDelta: delta, longitudeDelta: delta };
}
