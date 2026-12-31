import { expect, it, vi } from 'vitest'
import { signedInFetch } from '../lib/signedInFetch'

it('asks for records only as the signed-in account', async () => {
  const send = vi.fn(async () => new Response('[]'))
  const request = signedInFetch('public', send as typeof fetch)
  const as = (key: string) => ({ headers: { Authorization: `Bearer ${key}` } })
  await expect(request('https://x.test/rest/v1/entries', as('public'))).rejects.toThrow('Network request failed')
  expect(send).not.toHaveBeenCalled()
  await request('https://x.test/rest/v1/entries', as('account'))
  await request('https://x.test/auth/v1/token', as('public'))
  expect(send).toHaveBeenCalledTimes(2)
})
