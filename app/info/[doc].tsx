import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { ArrowLeft } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, minTouch, space } from '@/components/ui/tokens'

const DOCS = ['privacy', 'guide', 'licenses'] as const
type Section = { title: string; body: string[] }

// Outside the tabs, so the privacy policy can also be read before signing up.
export default function InfoPage() {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const { doc } = useLocalSearchParams<{ doc: string }>()
  const page = DOCS.find(name => name === doc) ?? 'privacy'
  const sections = t(`info.${page}.sections`, { returnObjects: true }) as Section[]
  const back = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/' } as any))

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={back} style={styles.back}>
          <ArrowLeft size={24} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" aria-level={1} style={[styles.title, { color: colors.text }]}>{t(`info.${page}.title`)}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
        {sections.map(section => (
          <View key={section.title} style={styles.section}>
            <Text accessibilityRole="header" aria-level={2} style={[styles.heading, { color: colors.text }]}>{section.title}</Text>
            {section.body.map(line => <Text key={line} selectable style={[styles.body, { color: colors.text }]}>{line}</Text>)}
          </View>
        ))}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.sm, borderBottomWidth: 1 },
  back: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: '700' },
  content: { padding: space.xl, gap: space.xl, maxWidth: 640 },
  section: { gap: space.sm },
  heading: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
  body: { fontSize: fontSize.bodyLarge, lineHeight: 26 },
})
