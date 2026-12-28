import { describe, expect, it } from 'vitest'
import { authGate } from '../lib/authGate'

describe('auth gate', () => {
  it('waits while the session is restoring, even if a user is cached', () => {
    expect(authGate({ loading: true, isAuthenticated: false })).toBe('wait')
    expect(authGate({ loading: true, isAuthenticated: true })).toBe('wait')
  })
  it('sends signed-out users to login and lets signed-in users in', () => {
    expect(authGate({ loading: false, isAuthenticated: false })).toBe('login')
    expect(authGate({ loading: false, isAuthenticated: true })).toBe('tabs')
  })
})
