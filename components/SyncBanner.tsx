import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useData } from '@/components/contexts/DataContext'
import { Banner } from '@/components/ui/Banner'
import { supabase } from '@/lib/supabase'

// For a tap on "Retry". The server can refuse a sign-in the phone still holds as good, and then the same try fails again:
// a new one is asked for first. If that is refused too, the account is signed out and the login page opens.
export function useSyncNow() {
  const { retrySync } = useData()
  return async () => {
    await supabase.auth.refreshSession().catch(() => undefined)
    await retrySync()
  }
}

// `connection`: the server could not be reached or refused. The logs on this phone are right, so only Home says it.
// `device`: a failed read or save here, or records that differ, can make any screen show wrong numbers.
export function SyncBanner({ kind }: { kind?: 'connection' | 'device' }) {
  const { syncError, syncRetryable, conflicts } = useData()
  const { t } = useTranslation()
  const syncNow = useSyncNow()
  const shown = syncError ? (syncRetryable ? 'connection' : 'device') : 'device'
  if (kind && kind !== shown) return null
  // An error comes first: while sync fails, a choice cannot reach the account either.
  if (!syncError && conflicts.length) {
    return <Banner tone="warning" message={t('sync.conflicts', { count: conflicts.length })} actions={[{ label: t('sync.review.open'), variant: 'secondary', onPress: () => router.push('/sync' as any) }]} />
  }
  if (!syncError) return null
  const retry = { label: t('sync.retry'), variant: 'secondary' as const, onPress: () => { void syncNow() } }
  return syncRetryable
    ? <Banner tone="warning" message={t('sync.waiting')} actions={[retry]} />
    : <Banner tone="error" message={`${t('sync.problem')} ${syncError}`} actions={[retry]} />
}
