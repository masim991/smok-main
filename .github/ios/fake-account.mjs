// Signs the app in to a made-up account and plays its server, with four weeks of logs and three smoking areas.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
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
    entries.push({ id: `s${day}-${n}`, date: at.toISOString(), count: 1, notes: n % 2 ? '[trg] c=식사 후' : null })
  }
}
const goal = {
  id: 'g1', type: 'reduction', target: 5, current_value: 5, status: 'active', difficulty: 'medium', icon: '',
  title: '5 or fewer a day', description: '', red_mean_title: 'DAILY LIMIT', start_date: entries.at(-1).date,
}
const values = {
  language: 'ko',
  '@SmokeTracker:supabase-auth': JSON.stringify(session),
}
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(values))

const zone = (kind, title, latitude, longitude) => ({ id: `z-${kind}`, kind, title, latitude, longitude, created_at: user.created_at, address: '시험용 주소', verified_on: '2026-12-01' })
const tables = {
  entries, goals: [goal],
  smoking_zones: [zone('open', '시험 개방형', 37.5555, 126.9695), zone('booth', '시험 부스', 37.5555, 126.9719), zone('unknown', '시험 기타', 37.5538, 126.9695)],
}
// shortcut: filters are ignored and only what the app sends in the screens flow works; extend it with the flow.
createServer(async (request, response) => {
  let body = ''
  for await (const chunk of request) body += chunk
  const { pathname } = new URL(request.url, 'http://localhost')
  const rows = tables[pathname.replace('/rest/v1/', '')]
  if (rows && request.method === 'POST') rows.push(...[JSON.parse(body)].flat())
  const answer = request.method === 'GET' && rows ? rows : pathname === '/auth/v1/user' ? user : []
  console.log(request.method, pathname)
  response.writeHead(request.method === 'POST' ? 201 : 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer))
}).listen(9999)
