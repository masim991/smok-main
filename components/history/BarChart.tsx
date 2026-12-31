import React from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, space } from '@/components/ui/tokens'
import { chartLabel, chartPeak, type ChartItem } from '@/lib/chartSummary'

// The sentence says what the chart shows; an all-zero chart is left out because the sentence already covers it.
// Bars lie on their side: names and four-digit totals then fit a narrow phone and large text.
// `head` takes the place of the title, which is then only read out. `wide` is for names such as "6 AM–9 AM".
export function BarChart({ title, head, summary, items, wide }: { title: string; head?: React.ReactNode; summary: (total: number) => string; items: ChartItem[]; wide?: boolean }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  // Large text takes the whole line, so the bar goes under it.
  const stacked = useWindowDimensions().fontScale > 1.3
  const { total, max, names } = chartPeak(items)
  return (
    <View style={styles.block}>
      {head ?? <Text accessibilityRole="header" aria-level={3} style={[styles.title, { color: colors.text }]}>{title}</Text>}
      <Text style={[styles.summary, { color: colors.text }]}>
        {[summary(total), names.length ? t('history.chart.peak', { names: names.join(', '), max }) : ''].filter(Boolean).join(' ')}
      </Text>
      {total > 0 ? (
        <View accessible accessibilityRole="image" accessibilityLabel={chartLabel(title, items)} style={styles.chart}>
          {items.map(item => {
            const weight = { color: colors.text, fontWeight: item.current ? '700' : '400' } as const
            const bar = (
              <View style={[styles.track, stacked && styles.under]}>
                <View style={[styles.bar, { width: `${(item.value / max) * 100}%`, backgroundColor: item.current ? colors.primary : colors.bar }]} />
              </View>
            )
            return (
              <View key={item.name}>
                <View style={styles.row}>
                  <Text style={[styles.label, stacked ? styles.grow : { width: wide ? 132 : 64 }, weight]}>{item.label}</Text>
                  {stacked ? null : bar}
                  <Text style={[styles.value, weight]}>{item.blank ? '' : item.value}</Text>
                </View>
                {stacked ? bar : null}
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  title: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
  summary: { fontSize: fontSize.bodyLarge, lineHeight: 24 },
  chart: { marginTop: space.xs, gap: space.xs },
  row: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { fontSize: fontSize.body },
  grow: { flex: 1 },
  track: { flex: 1, height: 14 },
  under: { flex: 0, marginBottom: space.sm },
  bar: { height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  value: { minWidth: 32, textAlign: 'right', fontSize: fontSize.body, fontVariant: ['tabular-nums'] },
})
