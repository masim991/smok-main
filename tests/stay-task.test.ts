import { beforeEach, expect, it, vi } from 'vitest'
import { DETECTION_EVENTS_KEY, DETECTION_MODE_KEY, DETECTION_OWNER_KEY, parseEvents } from '../lib/detectionCandidates'

type Fix = { minute: number; north: number; accuracy: number }
const mocks = vi.hoisted(() => ({
  phone: new Map<string, string>(),
  task: null as null | ((body: unknown) => Promise<void>),
  alerts: 0,
}))
vi.mock('expo-task-manager', () => ({ defineTask: (_: string, task: (body: unknown) => Promise<void>) => { mocks.task = task } }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => mocks.phone.get(key) ?? null,
    setItem: async (key: string, value: string) => { mocks.phone.set(key, value) },
  },
}))
vi.mock('@/i18n', () => ({ default: { language: 'ko', getFixedT: () => (key: string) => key } }))
vi.mock('@/components/services/notifications/LocalNotifications', () => ({ scheduleLocal: async () => { mocks.alerts++ } }))

import { STORAGE_KEYS } from '../components/services/location/stayTask'

const START = Date.UTC(2026, 11, 29)
/** Reports positions one by one, `north` metres from the chosen place. */
async function walk(fixes: Fix[]) {
  for (const { minute, north, accuracy } of fixes) {
    await mocks.task!({ data: { locations: [{ timestamp: START + minute * 60_000, coords: { latitude: 37.5 + north / 111_195, longitude: 127, accuracy } }] } })
  }
  return { events: parseEvents(mocks.phone.get(DETECTION_EVENTS_KEY) ?? null).length, alerts: mocks.alerts }
}

beforeEach(() => {
  mocks.alerts = 0
  mocks.phone = new Map([
    [STORAGE_KEYS.settings, JSON.stringify({ latitude: 37.5, longitude: 127, radius: 50 })],
    [DETECTION_MODE_KEY, 'auto'], [DETECTION_OWNER_KEY, 'account-a'], ['stayMinutes', '2'],
  ])
})

const stay = (from: number): Fix[] => [0, 1, 2, 3].map(m => ({ minute: from + m, north: 5, accuracy: 20 }))

it('keeps one stay when an inaccurate position jumps out of the area', async () => {
  expect(await walk([...stay(0), { minute: 4, north: 90, accuracy: 100 }, ...stay(5)])).toEqual({ events: 1, alerts: 1 })
})
it('counts a second stay after the user has really left', async () => {
  expect(await walk([...stay(0), { minute: 4, north: 90, accuracy: 15 }, ...stay(5)])).toEqual({ events: 2, alerts: 2 })
  expect(await walk([{ minute: 20, north: 900, accuracy: 100 }, ...stay(21)])).toEqual({ events: 3, alerts: 3 })
})
