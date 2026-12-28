import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/contexts/ThemeContext'
import { PageHeader } from '@/components/ui/PageHeader'
import { fontSize, space } from '@/components/ui/tokens'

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <PageHeader title={t(`info.${page}.title`)} />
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
  content: { padding: space.xl, gap: space.xl, maxWidth: 640 },
  section: { gap: space.sm },
  heading: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
  body: { fontSize: fontSize.bodyLarge, lineHeight: 26 },
})
