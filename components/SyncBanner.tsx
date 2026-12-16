import { useTranslation } from 'react-i18next'
import { useData } from '@/components/contexts/DataContext'
import { Banner } from '@/components/ui/Banner'

export function SyncBanner() {
  const { syncError, retrySync } = useData()
  const { t } = useTranslation()
  if (!syncError) return null
  return <Banner tone="error" message={`${t('sync.problem')} ${syncError}`} actions={[{ label: t('sync.retry'), variant: 'secondary', onPress: () => { void retrySync() } }]} />
}
