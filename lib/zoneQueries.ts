import { supabase, type SmokingZone } from '@/lib/supabase'

export type ZoneBounds = { latMin: number; latMax: number; lonMin: number; lonMax: number }

const FRESH_MS = 5 * 60 * 1000
let version = 0
let loaded: { bounds: ZoneBounds; at: number; zones: SmokingZone[] } | null = null

const contains = (outer: ZoneBounds, b: ZoneBounds) =>
  outer.latMin <= b.latMin && outer.latMax >= b.latMax && outer.lonMin <= b.lonMin && outer.lonMax >= b.lonMax

// Call after adding, editing or deleting a zone.
export function forgetZones() { version++; loaded = null }

// Shared by the native and web maps so both read zones the same way.
// Loads one extra screen on every side, so small pans and zooming in need no request.
export async function fetchZonesInBounds(b: ZoneBounds): Promise<SmokingZone[]> {
  if (loaded && Date.now() - loaded.at < FRESH_MS && contains(loaded.bounds, b)) return loaded.zones
  const started = version
  const lat = b.latMax - b.latMin
  const lon = b.lonMax - b.lonMin
  const bounds = { latMin: b.latMin - lat, latMax: b.latMax + lat, lonMin: b.lonMin - lon, lonMax: b.lonMax + lon }
  const { data, error } = await supabase
    .from('smoking_zones')
    .select('id,title,title_en,description,latitude,longitude,created_at,created_by,kind,address,verified_on')
    .gte('latitude', bounds.latMin)
    .lte('latitude', bounds.latMax)
    .gte('longitude', bounds.lonMin)
    .lte('longitude', bounds.lonMax)
    .eq('status', 'open')
    // shortcut: the server returns 1000 rows at most; group pins on the server before the data grows past that.
    .order('created_at', { ascending: false })
  if (error) throw error
  const zones = (data ?? []) as SmokingZone[]
  // Not kept: an answer from before a change, and an empty one, which an expired session also produces.
  if (started === version && zones.length) loaded = { bounds, at: Date.now(), zones }
  return zones
}
