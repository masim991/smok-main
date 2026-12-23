import i18n from 'i18next'

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    // What fetch says without a connection (React Native, browsers).
    return /network request failed|failed to fetch/i.test(error.message) ? i18n.t('sync.offline') : error.message
  }
  return String(error)
}
