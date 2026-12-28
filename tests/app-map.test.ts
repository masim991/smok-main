import { describe, afterEach, expect, it, vi } from 'vitest';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { directionsUrl, distanceText, zoneLines, zoneNames } from '../lib/zoneText';
import { circlePolygon, regionAround, regionToBounds, viewToRegion } from '../components/map/mapGeometry';
import { loadMapStyle, localizeStyle } from '../components/map/mapStyle';

const style = { version: 8, sources: {}, layers: [
  { id: 'road', type: 'symbol', source: 's', layout: { 'text-field': ['get', 'name:latin'] }, paint: { 'text-color': '#111' } },
  { id: 'shield', type: 'symbol', source: 's', layout: { 'text-field': ['get', 'ref'] } },
  { id: 'water', type: 'fill', source: 's' },
] } as unknown as StyleSpecification;
const layer = (s: StyleSpecification, id: string) => s.layers.find(l => l.id === id) as any;

afterEach(() => { vi.unstubAllGlobals(); });

it('shows Korean names first and leaves road numbers alone', () => {
  const ko = localizeStyle(style, 'ko', false);
  expect(layer(ko, 'road').layout['text-field'][1]).toEqual(['get', 'name:ko']);
  expect(layer(ko, 'road').paint['text-color']).toBe('#111');
  expect(layer(ko, 'shield').layout['text-field']).toEqual(['get', 'ref']);
  expect(layer(localizeStyle(style, 'en', true), 'road').layout['text-field'][1]).toEqual(['get', 'name:en']);
});

it('names stations on the dark map too, in the app language', () => {
  const withTiles = { ...style, sources: { openmaptiles: { type: 'vector' } } } as unknown as StyleSpecification;
  expect(layer(localizeStyle(withTiles, 'en', true), 'poi-transit').layout['text-field'][1]).toEqual(['get', 'name:en']);
  expect(layer(localizeStyle(withTiles, 'en', false), 'poi-transit')).toBeUndefined();
});

it('asks again after a failed download instead of keeping the failure', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ ok: true, json: async () => style });
  vi.stubGlobal('fetch', fetch);
  await expect(loadMapStyle('light', 'ko')).rejects.toThrow('offline');
  await loadMapStyle('light', 'ko');
  await loadMapStyle('light', 'ko');
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('keeps the visible region and the stay radius the right size', () => {
  const region = { latitude: 37.5, longitude: 127, latitudeDelta: 0.02, longitudeDelta: 0.01 };
  const back = viewToRegion({ bounds: regionToBounds(region) });
  for (const key of ['latitude', 'longitude', 'latitudeDelta', 'longitudeDelta'] as const) expect(back[key]).toBeCloseTo(region[key], 9);
  const ring = circlePolygon(region, 50).geometry.coordinates[0];
  expect(ring[0]).toEqual(ring[64]);
  expect((ring[0][0] - 127) * 111320 * Math.cos((37.5 * Math.PI) / 180)).toBeCloseTo(50, 3);
});

it('zooms so that a small stay circle can be seen', () => {
  const here = { latitude: 37.5, longitude: 127 };
  expect(regionAround(here, 30).latitudeDelta * 111000).toBeCloseTo(240, 6);
  expect(regionAround(here, 5).latitudeDelta).toBe(0.001);
  expect(regionAround(here, 100000).latitudeDelta).toBe(0.05);
});

it('writes a distance people can read', () => {
  expect([4, 344, 994, 996, 1240].map(distanceText)).toEqual(['0m', '340m', '990m', '1.0km', '1.2km']);
});

describe('zone details', () => {
  const zone = { id: 'z', title: '서울역 (15번 출구)', description: '의자 있음', latitude: 37.5, longitude: 127.1, created_at: '', created_by: null, kind: 'unknown', address: null, verified_on: null } as const;
  const t = (key: string) => key;
  it('always names the type first, because the details show it next to the pin', () => {
    expect(zoneLines(zone, t)).toEqual(['map.kind.unknown', '의자 있음']);
  });
  it('says when the words are a member\'s', () => {
    expect(zoneLines({ ...zone, created_by: 'u' }, t)[1]).toBe('map.memberNote');
  });
  it('opens the map app with the name, without brackets that would end it early', () => {
    expect(directionsUrl(zone, 'android')).toBe(`geo:37.5,127.1?q=37.5,127.1(${encodeURIComponent('서울역  15번 출구')})`);
    expect(directionsUrl(zone, 'ios')).toBe('https://maps.apple.com/?daddr=37.5,127.1');
  });
});

it('names an area in English with the Korean name of the sign second, when there is one', () => {
  const zone = { title: '안양역 흡연부스', title_en: 'Anyang Station smoking booth' };
  expect(zoneNames(zone, 'en-US')).toEqual([zone.title_en, zone.title]);
  expect(zoneNames(zone, 'ko')).toEqual([zone.title]);
  expect(zoneNames({ title: '회사 앞' }, 'en')).toEqual(['회사 앞']);
});
