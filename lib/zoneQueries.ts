import { supabase, type SmokingZone } from '@/lib/supabase'

export type ZoneBounds = { latMin: number; latMax: number; lonMin: number; lonMax: number }

// Shared by the native and web maps so both read zones the same way.
export async function fetchZonesInBounds(b: ZoneBounds): Promise<SmokingZone[]> {
  const { data, error } = await supabase
    .from('smoking_zones')
    .select('*')
    .gte('latitude', b.latMin)
    .lte('latitude', b.latMax)
    .gte('longitude', b.lonMin)
    .lte('longitude', b.lonMax)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SmokingZone[]
}
