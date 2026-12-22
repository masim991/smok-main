import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useData } from '@/components/contexts/DataContext'
import { Banner } from '@/components/ui/Banner'

export function SyncBanner() {
  const { syncError, retrySync } = useData()
  const { t } = useTranslation()
  // A dropped connection usually heals by the time the user comes back to the app.
  useEffect(() => {
    if (!syncError) return
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void retrySync() })
    return () => subscription.remove()
  }, [syncError, retrySync])
  if (!syncError) return null
  return <Banner tone="error" message={`${t('sync.problem')} ${syncError}`} actions={[{ label: t('sync.retry'), variant: 'secondary', onPress: () => { void retrySync() } }]} />
}
