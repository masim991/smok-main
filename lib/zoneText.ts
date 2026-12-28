import type { SmokingZone } from '@/lib/supabase'

type T = (key: string, options?: Record<string, unknown>) => string

// The name to show. In English the Korean one comes second, because the sign at the place is in Korean.
export const zoneNames = (zone: Pick<SmokingZone, 'title' | 'title_en'>, language: string): string[] =>
  language.startsWith('en') && zone.title_en ? [zone.title_en, zone.title] : [zone.title]

// Lines under a zone's name: always first what it looks like, where it is, what a member wrote, and how old the information is.
export function zoneLines(zone: SmokingZone, t: T): string[] {
  return [...new Set([
    t(`map.kind.${zone.kind}`),
    zone.address,
    // What a member wrote was not checked, so it says whose words these are.
    zone.description && zone.created_by ? t('map.memberNote', { note: zone.description }) : zone.description,
    zone.verified_on ? t('map.verifiedOn', { date: zone.verified_on.replaceAll('-', '.') }) : null,
  ].filter((line): line is string => !!line))]
}

// Android opens the map app the user chose, or asks: in Korea that is often not Google Maps.
export const directionsUrl = (zone: Pick<SmokingZone, 'title' | 'latitude' | 'longitude'>, os: string) => {
  const at = `${zone.latitude},${zone.longitude}`
  if (os === 'ios') return `https://maps.apple.com/?daddr=${at}`
  return `geo:${at}?q=${at}(${encodeURIComponent(zone.title.replace(/[()]/g, ' ').trim())})`
}

// Straight-line distance, so rounded: 340 -> "340m", 1240 -> "1.2km".
export const distanceText = (meters: number) => {
  const tens = Math.round(meters / 10) * 10
  return tens < 1000 ? `${tens}m` : `${(meters / 1000).toFixed(1)}km`
}
