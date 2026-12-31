// Writes a signed-in account that does not exist on the server into the app's storage, with four weeks of logs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const id = '00000000-0000-4000-8000-0000000000aa'
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const expires_at = Math.floor(Date.now() / 1000) + 360000
const user = { id, aud: 'authenticated', role: 'authenticated', email: 'tester@example.test', user_metadata: { nickname: '테스터' }, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const session = {
  access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: id, exp: expires_at, role: 'authenticated' })}.none`,
  refresh_token: 'x', token_type: 'bearer', expires_in: 360000, expires_at, user,
}

const entries = []
for (let day = 1; day <= 28; day++) {
  for (let n = 0; n < 1 + (day * 7) % 6; n++) {
    const at = new Date()
    at.setDate(at.getDate() - day)
    at.setHours(8 + n * 3, (day * 13) % 60, 0, 0)
    entries.push({ id: `s${day}-${n}`, date: at.toISOString(), count: 1, notes: n % 2 ? '[trg] c=식사 후' : undefined })
  }
}
const goal = {
  id: 'g1', type: 'reduction', target: 5, currentValue: 5, status: 'active', difficulty: 'medium', icon: '',
  title: '5 or fewer a day', description: '', redMeanTitle: 'DAILY LIMIT', startDate: entries.at(-1).date,
}
const values = {
  language: 'ko',
  '@SmokeTracker:supabase-auth': JSON.stringify(session),
  [`@SmokeTracker:account:${id}:data:v1`]: JSON.stringify({ entries, goals: [goal], pending: [], legacyImported: true, conflicts: [] }),
}
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(values))
