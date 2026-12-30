import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  auth: { user: null as { id: string } | null, loading: false, authError: null as string | null },
  language: 'ko', legacy: 0, entries: [] as unknown[], calls: [] as string[],
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: m.language } }) }))
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => m.auth }))
vi.mock('@/contexts/SettingsContext', () => ({ useSettings: () => ({ loaded: true, notificationsEnabled: true, smartNotificationsEnabled: true }) }))
vi.mock('@/components/contexts/DataContext', () => ({ useData: () => ({ entries: m.entries, ready: true }) }))
vi.mock('@/components/services/notifications/LocalNotifications', () => ({
  notificationService: {
    cancelReminders: async () => { m.calls.push('cancel') },
    cancelSmartReminders: async () => { m.calls.push('cancel smart') },
    cancelLegacyReminders: async () => m.legacy,
    scheduleMotivationalReminders: async () => { m.calls.push('build') },
    smartReminderTimes: async () => ['07:00'],
    scheduleSmartReminders: async (times: string[]) => { m.calls.push(`smart ${times}`) },
  },
}))
import { useReminderSchedule } from '../components/settings/useReminderSchedule'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let tree: ReactTestRenderer | undefined
function Probe() { useReminderSchedule(); return null }
/** Shows the app in this state and returns what happened to the reminders. */
async function show(change: Partial<typeof m.auth> & { language?: string }) {
  const { language, ...auth } = change
  m.auth = { ...m.auth, ...auth }
  m.language = language ?? m.language
  m.calls = []
  await act(async () => { if (tree) tree.update(<Probe />); else tree = create(<Probe />) })
  return m.calls
}
const account = { id: 'a' }

beforeEach(() => { Object.assign(m, { auth: { user: null, loading: true, authError: null }, language: 'ko', legacy: 0 }) })
afterEach(async () => { await act(async () => { tree?.unmount() }); tree = undefined })

it('stops at sign-out and comes back at sign-in', async () => {
  await show({ user: account, loading: false })
  expect(await show({ user: null })).toEqual(['cancel', 'cancel smart'])
  expect(await show({ user: account })).toEqual(['build', 'smart 09:00,12:00,18:00'])
  expect(await show({})).toEqual([])
})
it('sets the saved reminders again at each start, at the same hours', async () => {
  expect(await show({ user: account, loading: false })).toEqual(['build', 'smart 07:00'])
  expect(await show({})).toEqual([])
})
it('leaves the reminders alone while loading and when the phone starts offline', async () => {
  expect(await show({})).toEqual([])
  expect(await show({ loading: false, authError: 'offline' })).toEqual([])
})
it('writes the reminders again in a new language at the same hours', async () => {
  await show({ user: account, loading: false })
  expect(await show({ language: 'en' })).toEqual(['build', 'smart 07:00'])
})
it('rebuilds reminders of an older version once', async () => {
  m.legacy = 2
  expect(await show({ user: account, loading: false })).toEqual(['build', 'smart 09:00,12:00,18:00'])
  expect(await show({})).toEqual([])
})
