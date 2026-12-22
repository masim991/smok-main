// shortcut: the public OSM tile server is for light use only; switch to a tile provider before shipping web to real users.
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

// react-native-maps regions use a longitude span; Leaflet uses zoom levels.
export const zoomForDelta = (longitudeDelta: number) =>
  Math.max(1, Math.min(19, Math.round(Math.log2(360 / Math.max(longitudeDelta, 1e-6)))))
// OpenStreetMap has no dark tiles; inverting the light ones keeps streets readable without a second provider.
export const DARK_TILE_CSS = '.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.85)}'
