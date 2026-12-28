import { supabase } from '@/lib/supabase'

export const REPORT_REASONS = ['gone', 'moved', 'no_smoking', 'other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

const UNIQUE_VIOLATION = '23505'

// The server allows writing only, one report per member and place: 'already' means this member told us before.
export async function reportZone(zoneId: string, reason: ReportReason, note: string): Promise<'sent' | 'already'> {
  const { error } = await supabase.from('zone_reports').insert({ zone_id: zoneId, reason, note: note.trim() || null })
  if (error?.code === UNIQUE_VIOLATION) return 'already'
  if (error) throw error
  return 'sent'
}
