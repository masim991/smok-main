import type { TFunction } from 'i18next'
import type { SyncConflict } from '@/components/contexts/useAccountStore'
import type { Goal, SmokeEntry } from '@/lib/dataTypes'
import { noteLines } from '@/lib/entryNotes'
import { goalText } from '@/lib/goalTemplates'

const when = (date: string, language: string) =>
  new Date(date).toLocaleString(language, { month: 'long', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' })

export const conflictTitle = (item: SyncConflict, t: TFunction, language: string) =>
  item.table === 'entries' ? when(item.local.date, language) : goalText(item.local, t).title

// What each side holds. Fields that are equal on both sides are left out, except a log's count.
export function conflictLines(item: SyncConflict, t: TFunction, language: string): { device: string[]; account: string[] } {
  let device: string[]
  let account: string[]
  if (item.table === 'entries') {
    const { local, server } = item
    const dated = !!server && Date.parse(local.date) !== Date.parse(server.date)
    const lines = (e: SmokeEntry) => [t('log.cigarettesCount', { count: e.count }), ...(dated ? [when(e.date, language)] : []), ...noteLines(e.notes, t)]
    device = lines(local)
    account = server ? lines(server) : []
  } else {
    const { local, server } = item
    const lines = (g: Goal, other: Goal | null) => {
      const [mine, theirs] = [goalText(g, t), other && goalText(other, t)]
      return [
        ...(theirs && mine.title !== theirs.title ? [mine.title] : []),
        ...(theirs && mine.description !== theirs.description && mine.description ? [mine.description] : []),
        t(g.status === 'active' ? 'goals.tabs.active' : 'goals.tabs.completed'),
        ...(other && g.target !== other.target ? [t('sync.review.target', { value: g.target })] : []),
        ...(other && g.currentValue !== other.currentValue ? [t('sync.review.current', { value: g.currentValue })] : []),
      ]
    }
    device = lines(local, server)
    account = server ? lines(server, local) : []
  }
  if (item.server && device.join('\n') === account.join('\n')) {
    device.push(t('sync.review.otherDevice'))
    account.push(t('sync.review.otherAccount'))
  }
  return { device, account }
}
