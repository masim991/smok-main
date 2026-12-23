import type { SmokingZone } from '@/lib/supabase'

type T = (key: string, options?: Record<string, unknown>) => string

// Lines under a zone's name: what it looks like, where it is, what a member wrote, and how old the information is.
export function zoneLines(zone: SmokingZone, t: T): string[] {
  return [...new Set([
    zone.kind === 'unknown' ? null : t(`map.kind.${zone.kind}`),
    zone.address,
    zone.description,
    zone.verified_on ? t('map.verifiedOn', { date: zone.verified_on.replaceAll('-', '.') }) : null,
  ].filter((line): line is string => !!line))]
}

// Straight-line distance, so rounded: 340 -> "340m", 1240 -> "1.2km".
export const distanceText = (meters: number) => {
  const tens = Math.round(meters / 10) * 10
  return tens < 1000 ? `${tens}m` : `${(meters / 1000).toFixed(1)}km`
}
