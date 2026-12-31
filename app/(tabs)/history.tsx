import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { useData } from '@/components/contexts/DataContext'
import { router } from 'expo-router'
import { EmptyState } from '@/components/ui/EmptyState'
import { dailyCounts, dailyLimitUsage, localDayKey, weekSummary } from '@/lib/recordMetrics'
import type { ChartItem } from '@/lib/chartSummary'
import { historyReports, historyStats, recentMonths, threeHourBlocks } from '@/lib/historyMetrics'
import { BarChart } from '@/components/history/BarChart'
import { WeekNav } from '@/components/history/WeekNav'
import { Card } from '@/components/ui/Card'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Segmented } from '@/components/ui/Segmented'
import { bodyLine, fontSize, space } from '@/components/ui/tokens'

export default function HistoryTab() {
  const { colors } = useTheme()
  const { t, i18n } = useTranslation()
  const { entries, getActiveGoals } = useData()
  const lang = i18n.language
  const daysShort = useMemo(() => t('labels.daysShort', { returnObjects: true }) as string[], [t, lang])
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  // A past week by its Sunday, so it does not slip when a new week begins; null follows this week.
  const [pastWeek, setPastWeek] = useState<string | null>(null)
  const today = localDayKey(new Date())
  const stats = useMemo(() => historyStats(entries, new Date()), [entries, today])
  const reports = useMemo(() => historyReports(entries), [entries])
  const dailyTotals = useMemo(() => dailyCounts(entries), [entries])

  const weekdayName = (i: number) => new Date(2023, 0, 1 + i).toLocaleDateString(lang, { weekday: 'long' }) // Jan 1 2023 is a Sunday
  const weekdayItem = (value: number, i: number): ChartItem => ({ label: daysShort?.[i] ?? '', name: weekdayName(i), value })
  const monthItem = ({ date, cigarettes }: { date: string; cigarettes: number }): ChartItem => {
    const day = new Date(`${date}-15T12:00:00`)
    const current = date === today.slice(0, 7)
    const month = day.toLocaleDateString(lang, { month: 'short' })
    return { label: current ? t('history.soFar', { month }) : month, current, name: day.toLocaleDateString(lang, { year: 'numeric', month: 'long' }), value: cigarettes }
  }
  // "오전 12시" does not say whether it is night, so 12 has its own words.
  const hourText = (hour: number) => hour % 12 === 0 ? t(hour % 24 === 0 ? 'history.midnight' : 'history.noon') : new Date(2023, 0, 1, hour).toLocaleTimeString(lang, { hour: 'numeric' })
  const dayAt = (key: string, offset = 0) => { const day = new Date(`${key}T12:00:00`); day.setDate(day.getDate() + offset); return day }
  const week = weekSummary(entries, pastWeek ? dayAt(pastWeek) : new Date())
  const thisSunday = weekSummary([], new Date())[0].date
  const firstLog = [...dailyTotals.keys()].sort()[0] ?? today
  const shortDay = (key: string) => dayAt(key).toLocaleDateString(lang, { month: 'short', day: 'numeric', year: week.some(d => d.date.slice(0, 4) === today.slice(0, 4)) ? undefined : 'numeric' })
  const showWeek = (offset: number) => { const sunday = localDayKey(dayAt(week[0].date, offset)); setPastWeek(sunday >= thisSunday ? null : sunday) }
  const limits = getActiveGoals().flatMap(goal => dailyLimitUsage(goal, entries, new Date()) ?? [])
  const dailyLimit = limits.length ? Math.min(...limits.map(usage => usage.limit)) : null
  const trendPercent = Math.round(Math.abs(stats.trend ?? 0))
  const trend = stats.trend === null ? t('history.stats.noTrend')
    : trendPercent === 0 ? t('history.stats.sameTrend')
    : `${trendPercent}% ${t(stats.trend > 0 ? 'history.change.increase' : 'history.change.decrease')}`

  const rows = (items: [string, string | number][]) => items.map(([label, value]) => (
    <View key={label} style={styles.row}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  ))
  const notes = ([['topEmotions', reports.emotion], ['topContexts', reports.context], ['topPlaces', reports.place]] as const).filter(([, list]) => list.length > 0)

  if (entries.length === 0) return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('history.title')} />
      <EmptyState icon={null} title={t('history.empty.title')} body={t('history.empty.body')} action={{ label: t('history.empty.action'), onPress: () => router.navigate({ pathname: '/(tabs)/log' } as any) }} />
    </View>
  )

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('history.title')} />
      <ScrollView contentContainerStyle={styles.list} contentInsetAdjustmentBehavior="automatic">
        <Card title={t('history.byPeriod')}>
          <Segmented
            value={period}
            options={[{ value: 'week', label: t('history.weekly') }, { value: 'month', label: t('history.monthly') }]}
            onChange={setPeriod}
            accessibilityLabel={t('history.byPeriod')}
          />
          {period === 'week' ? (
            <BarChart
              title={`${shortDay(week[0].date)}–${shortDay(week[6].date)}`}
              head={<WeekNav title={`${shortDay(week[0].date)}–${shortDay(week[6].date)}`} onPrev={week[0].date > firstLog ? () => showWeek(-7) : undefined} onNext={pastWeek ? () => showWeek(7) : undefined} />}
              summary={total => t(pastWeek ? 'history.chart.pastWeek' : 'history.chart.week', { total })}
              items={week.map((item, i) => ({
                value: item.cigarettes, name: weekdayName(i), current: item.date === today, blank: item.date > today || item.date < firstLog,
                label: item.date === today ? t('history.today') : `${daysShort?.[i] ?? ''} ${Number(item.date.slice(8))}`,
              }))}
            />
          ) : (
            <BarChart
              title={t('history.titles.month')}
              summary={total => t('history.chart.month', { total })}
              items={recentMonths(entries, new Date()).map(monthItem)}
              wide
            />
          )}
        </Card>

        <Card title={t('history.allTime')}>
          {rows([
            [t('history.stats.total'), t('log.cigarettesCount', { count: stats.total })],
            [t('history.stats.avgPerDay'), stats.average === null ? t('history.stats.avgLater') : t('log.cigarettesCount', { count: stats.average })],
            [t('history.stats.trend'), trend],
            [t('history.stats.dayStreak'), t('history.days', { count: stats.streak })],
            [t('history.summary.smokingDays'), t('history.days', { count: stats.smokingDays })],
            [t('history.summary.days'), t('history.days', { count: stats.smokeFreeDays })],
          ])}
          <Text style={[styles.label, { color: colors.textSecondary }]}>{t('history.stats.note')}</Text>
        </Card>

        {dailyLimit === null ? null : (
          <Card title={t('history.todayLimit')}>
            <Text style={[styles.value, { color: colors.text }]}>
              {t('home.limitUsed', { used: dailyTotals.get(localDayKey(new Date())) ?? 0, limit: dailyLimit })}
            </Text>
          </Card>
        )}

        <Card title={t('history.reports.title')}>
          <View style={styles.charts}>
            <BarChart
              title={t('history.reports.weekday')}
              summary={total => t('history.chart.all', { total })}
              items={reports.weekdays.map(weekdayItem)}
            />
            <BarChart
              title={t('history.reports.hourly')}
              summary={total => t('history.chart.all', { total })}
              items={threeHourBlocks(reports.hours).map((value, i) => ({
                label: `${hourText(i * 3)}–${hourText(i * 3 + 3)}`, name: `${hourText(i * 3)}–${hourText(i * 3 + 3)}`, value,
              }))}
              wide
            />
            {reports.untimed > 0 ? <Text style={[styles.label, { color: colors.textSecondary }]}>{t('history.noTimeNote', { total: reports.untimed })}</Text> : null}
          </View>
        </Card>

        <Card title={t('triggers.analysisTitle')}>
          {notes.length === 0 ? <Text style={[styles.label, { color: colors.textSecondary }]}>{t('triggers.none')}</Text> : null}
          {notes.map(([key, list]) => (
            <View key={key} style={styles.group}>
              <Text accessibilityRole="header" aria-level={3} style={[styles.groupTitle, { color: colors.text }]}>{t(`triggers.${key}`)}</Text>
              {rows(list.map(([name, count]) => [name, t('log.cigarettesCount', { count })]))}
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  charts: { gap: space.xl },
  group: { gap: space.xs },
  groupTitle: { fontSize: fontSize.body, fontWeight: '700' },
  // The value drops under a long label instead of squeezing it.
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.md, paddingVertical: space.xs },
  label: { flexShrink: 1, fontSize: fontSize.body, lineHeight: bodyLine },
  value: { fontSize: fontSize.bodyLarge, fontWeight: '600' },
})
