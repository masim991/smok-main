import type { SmokeEntry } from '@/lib/dataTypes'
import { describeNote } from '@/lib/entryNotes'
import { localDayKey } from '@/lib/recordMetrics'

// Spreadsheets run a cell that starts with one of these as a formula; the apostrophe keeps it text.
const cell = (value: string | number) => {
  const text = String(value).replace(/^[=+\-@\t\r]/, "'$&")
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// One line per log, oldest first, in the phone's local time. The first character tells Excel that the text is UTF-8.
export function entriesCsv(entries: readonly SmokeEntry[], header: string[]): string {
  const rows = [...entries].sort((a, b) => a.date.localeCompare(b.date)).map(entry => {
    const { tags, text } = describeNote(entry.notes)
    const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
    const at = new Date(entry.date)
    const clock = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
    const tag = (kind: string) => tags.find(item => item.kind === kind)?.value ?? ''
    return [dayOnly ? entry.date : localDayKey(at), dayOnly ? '' : clock, entry.count, tag('emotion'), tag('context'), tag('place'), text]
  })
  return `\uFEFF${[header, ...rows].map(row => row.map(cell).join(',')).join('\r\n')}\r\n`
}
