import { expect, it } from 'vitest'
import { fetchAll } from '../lib/fetchAll'

const server = Array.from({ length: 2000 }, (_, i) => i)
const page = (from: number, to: number) => Promise.resolve({ data: server.slice(from, to + 1), error: null })

it('reads past the 1000-row limit, also when the last page is full', async () => {
  expect(await fetchAll(page)).toEqual(server)
})
it('fails as a whole when one page fails', async () => {
  await expect(fetchAll((from, to) => from ? Promise.resolve({ data: null, error: { message: 'offline' } }) : page(from, to))).rejects.toEqual({ message: 'offline' })
})
