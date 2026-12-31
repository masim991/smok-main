import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AuthProvider, useAuth } from '../contexts/AuthContext'
import { ENTRIES_STORAGE_KEY, writeAccountData } from '../lib/accountStorage'
import { candidatesKey, DETECTION_EVENTS_KEY } from '../lib/detectionCandidates'
import { accountDataKey } from '../lib/syncPolicy'
import i18n from 'i18next'
import ko from '../locales/ko.json'

const mocks = vi.hoisted(() => ({
  phone: new Map<string, string>(),
  functionResult: { data: null as null | { deleted: boolean; userId: string }, error: null as null | { message: string } },
  signOutCalls: 0,
  calls: [] as unknown[],
  updateError: null as null | { message: string },
  session: null as null | { user: { id: string } },
  emit: (_event: string, _session: null | { user: { id: string } }) => {},
  userError: null as null | { message: string; code: string },
  tableCalls: 0,
}))

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => mocks.phone.get(key) ?? null,
    setItem: async (key: string, value: string) => { mocks.phone.set(key, value) },
    multiRemove: async (keys: string[]) => { keys.forEach(key => mocks.phone.delete(key)) },
  },
}))
vi.mock('@/lib/supabase', () => ({
  SESSION_KEY: 'session',
  supabase: {
    auth: {
      onAuthStateChange: (emit: typeof mocks.emit) => { mocks.emit = emit; return { data: { subscription: { unsubscribe: () => undefined } } }; },
      getUser: async () => ({ data: { user: mocks.userError ? null : { id: 'account-a' } }, error: mocks.userError }),
      signOut: async (o?: unknown) => { mocks.signOutCalls++; mocks.calls.push(o); return { error: null } },
      verifyOtp: async (o: { token: string }) => { mocks.calls.push(o); return { error: o.token === '123456' ? null : { message: 'expired' } } },
      updateUser: async (o: unknown) => { mocks.calls.push(o); return { error: mocks.updateError } },
    },
    functions: { invoke: async () => mocks.functionResult },
    from: () => { mocks.tableCalls++; return {} },
  },
}))

let tree: ReactTestRenderer | undefined
let auth: ReturnType<typeof useAuth>
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(async () => { await i18n.init({ lng: 'ko', resources: { ko: { translation: ko } } }) })
beforeEach(() => { mocks.phone = new Map([[accountDataKey('account-a'), '{}']]); mocks.functionResult = { data: null, error: null }; mocks.signOutCalls = 0; mocks.tableCalls = 0; mocks.calls = []; mocks.updateError = null; mocks.session = null; mocks.userError = null })
afterEach(async () => { if (tree) await act(async () => { tree?.unmount() }); tree = undefined })

async function mount() {
  if (mocks.session) mocks.phone.set('session', JSON.stringify(mocks.session))
  function Probe() { auth = useAuth(); return null }
  await act(async () => { tree = create(<AuthProvider><Probe /></AuthProvider>) })
}

describe('account deletion confirmation', () => {
  it('does not report success or sign out when the server function fails', async () => {
    await mount()
    mocks.functionResult = { data: null, error: { message: 'unavailable' } }
    const result = await auth.deleteAccount()
    expect(result.error).toBe(ko.settings.deleteFailed)
    expect(mocks.phone.has(accountDataKey('account-a'))).toBe(true)
    expect(mocks.signOutCalls).toBe(0)
    expect(mocks.tableCalls).toBe(0)
  })
  it('requires an explicit matching server confirmation', async () => {
    await mount()
    mocks.functionResult = { data: { deleted: true, userId: 'another-user' }, error: null }
    const result = await auth.deleteAccount()
    expect(result.error).toBe(ko.settings.deleteFailed)
    expect(mocks.phone.has(accountDataKey('account-a'))).toBe(true)
    expect(mocks.signOutCalls).toBe(0)
  })
  it('cleans the phone on a second try when the server says the account is already gone', async () => {
    mocks.session = { user: { id: 'account-a' } }
    await mount()
    mocks.userError = { message: 'Invalid token', code: 'bad_jwt' }
    expect((await auth.deleteAccount()).error).toBe(ko.auth.errors.session)
    expect(mocks.phone.has(accountDataKey('account-a'))).toBe(true)
    mocks.userError = { message: 'User from sub claim in JWT does not exist', code: 'user_not_found' }
    await act(async () => { expect(await auth.deleteAccount()).toEqual({}) })
    expect(mocks.phone.has(accountDataKey('account-a'))).toBe(false)
    expect(mocks.signOutCalls).toBe(1)
  })
  it('signs out only after a matching confirmation', async () => {
    await mount()
    mocks.functionResult = { data: { deleted: true, userId: 'account-a' }, error: null }
    const result = await auth.deleteAccount()
    expect(result).toEqual({})
    expect(mocks.signOutCalls).toBe(1)
  })
  it('removes only the deleted account from the phone, and a late save does not bring it back', async () => {
    await mount()
    const snapshot = { entries: [], goals: [], pending: [], legacyImported: true }
    const event = (owner: string) => ({ key: `${owner}:stay:1`, owner, at: '2026-12-29T00:00:00Z', stayKey: 'stay:1' })
    mocks.phone = new Map([
      [accountDataKey('account-a'), JSON.stringify(snapshot)], [candidatesKey('account-a'), '[]'], [ENTRIES_STORAGE_KEY, '[]'],
      [accountDataKey('account-b'), 'b'], [DETECTION_EVENTS_KEY, JSON.stringify([event('account-a'), event('account-b')])],
    ])
    mocks.functionResult = { data: { deleted: true, userId: 'account-a' }, error: null }
    await auth.deleteAccount()
    await writeAccountData(AsyncStorage, 'account-a', snapshot)
    expect([...mocks.phone]).toEqual([[accountDataKey('account-b'), 'b'], [DETECTION_EVENTS_KEY, JSON.stringify([event('account-b')])]])
  })
})

it('signs out this phone only', async () => {
  await mount()
  await auth.signOut()
  expect(mocks.calls).toEqual([{ scope: 'local' }])
})

describe('starting with a sign-in stored on this phone', () => {
  const start = async () => { mocks.session = { user: { id: 'account-a' } }; await mount() }

  it('opens without waiting for the server, and stays open when it cannot be reached', async () => {
    await start()
    expect(auth).toMatchObject({ loading: false, isAuthenticated: true, authError: null })
    await act(async () => mocks.emit('INITIAL_SESSION', null))
    expect(auth).toMatchObject({ isAuthenticated: true, authError: null })
  })

  it('says why the login page opens when the server refuses the sign-in, until the next one', async () => {
    await start()
    await act(async () => mocks.emit('SIGNED_OUT', null))
    expect(auth).toMatchObject({ isAuthenticated: false, authError: ko.auth.expired })
    await act(async () => mocks.emit('SIGNED_IN', mocks.session))
    expect(auth).toMatchObject({ isAuthenticated: true, authError: null })
  })

  it('says nothing after the user signs out', async () => {
    await start()
    const signOut = auth.signOut()
    await act(async () => { mocks.emit('SIGNED_OUT', null); await signOut })
    expect(auth).toMatchObject({ isAuthenticated: false, authError: null })
  })

  it('shows the login page when the stored sign-in cannot be read', async () => {
    mocks.phone.set('session', '{broken')
    await mount()
    expect(auth).toMatchObject({ loading: false, isAuthenticated: false })
  })
})

describe('password reset', () => {
  it('changes nothing with a wrong code', async () => {
    await mount()
    expect(await auth.resetPassword('a@b.test', '000000', 'new')).toEqual({ error: 'expired', signedIn: false })
    expect(mocks.calls).toHaveLength(1)
  })

  it('signs other devices out, and does not need the used code again when the password was refused', async () => {
    await mount()
    mocks.updateError = { message: 'too short' }
    expect(await auth.resetPassword('a@b.test', '123456', 'x')).toEqual({ error: 'too short', signedIn: true })
    mocks.updateError = null
    mocks.calls = []
    expect(await auth.resetPassword('a@b.test', null, 'longer')).toEqual({ signedIn: true })
    expect(mocks.calls).toEqual([{ password: 'longer' }, { scope: 'others' }])
  })
})
