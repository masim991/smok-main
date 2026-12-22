import { useEffect } from 'react'
import { AppState } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useData } from '@/components/contexts/DataContext'
import { Banner } from '@/components/ui/Banner'

export function SyncBanner() {
  const { syncError, retrySync, conflicts } = useData()
  const { t } = useTranslation()
  // A dropped connection usually heals by the time the user comes back to the app.
  useEffect(() => {
    if (!syncError) return
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void retrySync() })
    return () => subscription.remove()
  }, [syncError, retrySync])
  // An error comes first: while sync fails, a choice cannot reach the account either.
  if (!syncError && conflicts.length) {
    return <Banner tone="warning" message={t('sync.conflicts', { count: conflicts.length })} actions={[{ label: t('sync.review.open'), variant: 'secondary', onPress: () => router.push('/sync' as any) }]} />
  }
  if (!syncError) return null
  return <Banner tone="error" message={`${t('sync.problem')} ${syncError}`} actions={[{ label: t('sync.retry'), variant: 'secondary', onPress: () => { void retrySync() } }]} />
}
