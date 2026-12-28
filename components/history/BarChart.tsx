import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, radius, space } from '@/components/ui/tokens'
import { chartLabel, chartPeak, type ChartItem } from '@/lib/chartSummary'

const BAR_MAX = 120

// The sentence says what the chart shows; an all-zero chart is left out because the sentence already covers it.
export function BarChart({ title, summary, items }: { title: string; summary: (total: number) => string; items: ChartItem[] }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const { total, max, names } = chartPeak(items)
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" aria-level={3} style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.summary, { color: colors.text }]}>
        {[summary(total), names.length ? t('history.chart.peak', { names: names.join(', '), max }) : ''].filter(Boolean).join(' ')}
      </Text>
      {total > 0 ? (
        <View accessible accessibilityRole="image" accessibilityLabel={chartLabel(title, items)} style={[styles.chart, { backgroundColor: colors.background }]}>
          {items.map(item => (
            <View key={item.name} style={styles.column}>
              <Text style={[styles.value, { color: colors.text }]}>{item.value}</Text>
              <View style={[styles.bar, { height: (item.value / max) * BAR_MAX, backgroundColor: colors.primary }]} />
              {/* A two-line hour label grows only as far as its column; any wider and it breaks between letters. */}
              <Text maxFontSizeMultiplier={item.label.includes('\n') ? 1.3 : undefined} style={[styles.label, { color: colors.textSecondary }]}>{item.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  title: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
  summary: { fontSize: fontSize.bodyLarge, lineHeight: 24 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', borderRadius: radius.md, padding: space.md },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  value: { fontSize: fontSize.caption, fontWeight: '600' },
  bar: { width: '64%', maxWidth: 40, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { fontSize: fontSize.caption, textAlign: 'center' },
})
