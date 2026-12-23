import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

// Free map data without a key or an account. The service promises no uptime: to move to another one, change this address.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/';
const loaded = new Map<string, Promise<StyleSpecification>>();

/** Place names in the app's language first, and readable names on the dark map. */
export function localizeStyle(style: StyleSpecification, language: string, dark: boolean): StyleSpecification {
  const name = ['coalesce', ['get', language.startsWith('ko') ? 'name:ko' : 'name:en'], ['get', 'name']];
  return {
    ...style,
    layers: style.layers.map(layer => {
      if (layer.type !== 'symbol' || !JSON.stringify(layer.layout?.['text-field'] ?? '').includes('name')) return layer;
      return {
        ...layer,
        layout: { ...layer.layout, 'text-field': name },
        ...(dark && { paint: { ...layer.paint, 'text-color': '#e2e8f0', 'text-halo-color': '#1e293b', 'text-halo-width': 1.2 } }),
      } as typeof layer;
    }),
  };
}

export function loadMapStyle(theme: string, language: string): Promise<StyleSpecification> {
  const dark = theme === 'dark';
  const key = `${dark}:${language}`;
  let style = loaded.get(key);
  if (!style) {
    style = fetch(STYLE_URL + (dark ? 'fiord' : 'bright')).then(async response => {
      if (!response.ok) throw new Error(`map style ${response.status}`);
      return localizeStyle(await response.json(), language, dark);
    });
    style.catch(() => loaded.delete(key));
    loaded.set(key, style);
  }
  return style;
}
