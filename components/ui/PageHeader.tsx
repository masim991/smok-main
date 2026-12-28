import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, minTouch, space } from './tokens'

export const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/' } as any))

// Header with a back button for pages outside the tabs.
export function PageHeader({ title }: { title: string }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  return (
    <View style={[styles.header, { borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={goBack} style={styles.back}>
        <ArrowLeft size={24} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" aria-level={1} style={[styles.title, { color: colors.text }]}>{title}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.sm, borderBottomWidth: 1 },
  back: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: '700' },
})
