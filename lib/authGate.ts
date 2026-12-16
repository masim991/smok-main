// What the signed-in-only tab area shows: wait for the restored session, then tabs or the login page.
export type AuthGate = 'wait' | 'login' | 'tabs'

export function authGate(state: { loading: boolean; isAuthenticated: boolean }): AuthGate {
  if (state.loading) return 'wait'
  return state.isAuthenticated ? 'tabs' : 'login'
}
