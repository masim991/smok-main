import i18n from 'i18next'

// Codes the sign-in server sends with its English sentences. `over_...` is its limit on tries.
const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'invalid', email_not_confirmed: 'notConfirmed', user_already_exists: 'exists', email_exists: 'exists',
  weak_password: 'weak', same_password: 'same', otp_expired: 'code', email_address_invalid: 'email',
  over_email_send_rate_limit: 'wait', over_request_rate_limit: 'wait',
  bad_jwt: 'session', session_expired: 'session', user_not_found: 'session', refresh_token_not_found: 'session',
  // The data server does not accept the sign-in any more.
  PGRST301: 'session', PGRST302: 'session', PGRST303: 'session',
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const code = 'code' in error && typeof error.code === 'string' && Object.hasOwn(AUTH_ERRORS, error.code) ? AUTH_ERRORS[error.code] : null
    if (code) return i18n.t(`auth.errors.${code}`)
    // What fetch says without a connection (React Native, browsers).
    return /network request failed|failed to fetch/i.test(error.message) ? i18n.t('sync.offline') : error.message
  }
  return String(error)
}
