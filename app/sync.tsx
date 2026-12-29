import { useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { CheckCircle2 } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SyncBanner } from '@/components/SyncBanner'
import { useData } from '@/components/contexts/DataContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { confirmAction, notify } from '@/components/ui/dialogs'
import { goBack, PageHeader } from '@/components/ui/PageHeader'
import { bodyLine, fontSize, space } from '@/components/ui/tokens'
import { useTheme } from '@/contexts/ThemeContext'
import { conflictLines, conflictTitle } from '@/lib/conflictText'
import { conflictKey } from '@/lib/syncPolicy'

type Keep = 'device' | 'account'

// The user picks which copy to keep when this device and the account disagree.
export default function SyncPage() {
  const { colors } = useTheme()
  const { t, i18n } = useTranslation()
  const insets = useSafeAreaInsets()
  const { conflicts, resolveConflicts, syncError } = useData()
  const [busy, setBusy] = useState<string | null>(null)
  const busyRef = useRef(false)
  // Settled items stay in place as one line, so the list and the screen-reader focus do not jump.
  const [done, setDone] = useState<Record<string, { title: string; result: 'device' | 'account' | 'removed' }>>({})
  const order = useRef<string[]>([])
  const open = new Map(conflicts.map(item => [conflictKey(item), item]))
  for (const key of open.keys()) if (!order.current.includes(key)) order.current.push(key)
  const missing = conflicts.filter(item => !item.server).length

  const choose = async (items: typeof conflicts, keep: Keep, id: string) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(id)
    try {
      await resolveConflicts(items, keep)
      setDone(current => ({ ...current, ...Object.fromEntries(items.map(item => [conflictKey(item), { title: conflictTitle(item, t, i18n.language), result: keep === 'account' && !item.server ? 'removed' as const : keep }])) }))
    } catch {
      notify(t('common.error'), t('sync.review.saveFailed'))
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }
  const button = (label: string, items: typeof conflicts, keep: Keep, id: string, variant: 'secondary' | 'danger' = 'secondary', confirm?: { title: string; message: string }) => (
    <Button
      label={label}
      variant={variant}
      loading={busy === id}
      disabled={busy !== null && busy !== id}
      onPress={() => {
        if (!confirm) { void choose(items, keep, id); return }
        confirmAction({ ...confirm, confirmLabel: label, cancelLabel: t('common.cancel'), destructive: keep === 'account', onConfirm: () => choose(items, keep, id) })
      }}
    />
  )
  const text = { color: colors.text, fontSize: fontSize.bodyLarge, lineHeight: 24 }
  const side = (name: string, lines: string[]) => (
    <View>
      <Text style={{ color: colors.textSecondary, fontSize: fontSize.body }}>{name}</Text>
      {lines.map(line => <Text key={line} style={text}>{line}</Text>)}
    </View>
  )

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <PageHeader title={t('sync.review.title')} />
      {syncError ? <SyncBanner /> : null}
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        {conflicts.length ? <Text style={text}>{t('sync.review.intro')}</Text> : null}
        {conflicts.length > 1 ? (
          <Card title={t('sync.review.all')}>
            {button(t('sync.review.allDevice'), conflicts, 'device', 'all-device', 'secondary', { title: t('sync.review.allDevice'), message: t('sync.review.allDeviceConfirm', { count: conflicts.length }) })}
            {button(t('sync.review.allAccount'), conflicts, 'account', 'all-account', 'secondary', {
              title: t('sync.review.allAccount'),
              message: [t('sync.review.allAccountConfirm', { count: conflicts.length }), missing ? t('sync.review.missingConfirm', { count: missing }) : ''].filter(Boolean).join(' '),
            })}
          </Card>
        ) : null}
        {order.current.map(key => {
          const item = open.get(key)
          if (!item) {
            const past = done[key]
            return past ? (
              <View key={key} style={styles.done} accessibilityLiveRegion="polite">
                <CheckCircle2 size={20} color={colors.success} />
                <Text style={[text, styles.flex]}>{past.title}: {t(`sync.review.kept.${past.result}`)}</Text>
              </View>
            ) : null
          }
          const title = conflictTitle(item, t, i18n.language)
          const lines = conflictLines(item, t, i18n.language)
          return (
            <Card key={key} title={title}>
              {item.server ? <>
                {side(t('sync.review.device'), lines.device)}
                {button(t('sync.review.keepDevice'), [item], 'device', `${key}-device`)}
                <View style={styles.second}>{side(t('sync.review.account'), lines.account)}</View>
                {button(t('sync.review.keepAccount'), [item], 'account', `${key}-account`, 'secondary', { title, message: t('sync.review.accountConfirm') })}
              </> : <>
                {lines.device.map(line => <Text key={line} style={text}>{line}</Text>)}
                <Text style={{ color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine }}>{t('sync.review.onlyHere')}</Text>
                {button(t('sync.review.keep'), [item], 'device', `${key}-device`)}
                {button(t('sync.review.remove'), [item], 'account', `${key}-account`, 'danger', { title, message: t('sync.review.removeConfirm') })}
              </>}
            </Card>
          )
        })}
        {/* While sync fails the list may be incomplete, so the banner above speaks instead. */}
        {conflicts.length === 0 && !syncError ? (
          <View style={styles.finished} role="status" accessibilityLiveRegion="polite">
            <Text style={text}>{t(Object.keys(done).length ? 'sync.review.finished' : 'sync.review.empty')}</Text>
            <Button label={t('common.back')} onPress={goBack} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: space.lg, gap: space.lg },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  second: { marginTop: space.md },
  finished: { gap: space.lg },
})
