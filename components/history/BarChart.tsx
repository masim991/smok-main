import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, space } from '@/components/ui/tokens'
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
        <View accessible accessibilityRole="image" accessibilityLabel={chartLabel(title, items)} style={styles.chart}>
          <View style={styles.bars}>
          {items.map(item => (
            <View key={item.name} style={styles.column}>
              {/* Eight narrow columns: text grows only as far as its column, any wider and it breaks inside a word. */}
              <Text maxFontSizeMultiplier={item.label.includes('\n') ? 1.3 : undefined} style={[styles.value, { color: colors.text }]}>{item.upcoming ? '' : item.value}</Text>
              <View style={[styles.bar, { height: (item.value / max) * BAR_MAX, backgroundColor: colors.primary }]} />
            </View>
          ))}
          </View>
          {/* Their own row: a label that wraps must not lift its bar off the shared baseline. */}
          <View style={styles.labels}>
          {items.map(item => (
            <Text key={item.name} maxFontSizeMultiplier={item.label.includes('\n') ? 1.1 : undefined} style={[styles.label, { color: colors.text }]}>{item.label}</Text>
          ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  title: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
  summary: { fontSize: fontSize.bodyLarge, lineHeight: 24 },
  chart: { marginTop: space.sm, gap: space.xs },
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  labels: { flexDirection: 'row' },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  value: { fontSize: 14, fontWeight: '600' },
  bar: { width: '64%', maxWidth: 40, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { flex: 1, fontSize: 14, textAlign: 'center' },
})
