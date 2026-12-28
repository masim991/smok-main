// Entry notes hold trigger tags as "[trg] e=stress;c=after lunch;p=office", detection markers, or older free text.
export type TagKind = 'emotion' | 'context' | 'place'
export type EntryTag = { kind: TagKind; value: string }
const KINDS: Record<string, TagKind> = { e: 'emotion', c: 'context', p: 'place' }

export function formatTags(tags: Record<TagKind, string>): string | undefined {
  const parts = Object.entries(KINDS).flatMap(([key, kind]) => tags[kind].trim() ? [`${key}=${tags[kind].trim()}`] : [])
  return parts.length ? `[trg] ${parts.join(';')}` : undefined
}

// The same notes with other tags: how a log was made, or an older free text, stays in front.
export function withTags(notes: string | undefined, tags: Record<TagKind, string>): string | undefined {
  return [notes?.replace(/\[trg\][^]*$/, '').trim(), formatTags(tags)].filter(Boolean).join(' ') || undefined
}

// Used by both the entry list and the statistics, so they always agree.
// Splits only before a known key, so ";" and "=" inside what the user typed stay in the value.
export function parseTags(notes?: string | null): EntryTag[] {
  const body = notes?.match(/\[trg\]\s*([^]+)$/)?.[1]
  if (!body) return []
  return body.split(/;(?=\s*[ecp]=)/).flatMap(part => {
    const [, key, value] = part.match(/^\s*([ecp])=([^]*)$/) ?? []
    return key && value.trim() ? [{ kind: KINDS[key], value: value.trim() }] : []
  })
}

export function noteLines(notes: string | null | undefined, t: (key: string) => string): string[] {
  const { tags, source, text } = describeNote(notes)
  return [
    source ? t(`log.source.${source}`) : text,
    tags.map(tag => `${t(`triggers.${tag.kind}`)}: ${tag.value}`).join(' · '),
  ].filter(Boolean)
}

export function describeNote(notes?: string | null) {
  const text = (notes ?? '').replace(/\[trg\][^]*$/, '').trim()
  const source = /^\[#geo(fence)?\]/.test(text) ? 'location' as const : text.startsWith('[#audio]') ? 'audio' as const
    : text.startsWith('[#wearable]') ? 'wearable' as const : null
  return { tags: parseTags(notes), source, text: source ? '' : text }
}
