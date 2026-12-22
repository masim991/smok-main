import { useMemo, useState } from "react"

import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,

} from "react-native"
import { useTheme } from "@/contexts/ThemeContext"
import { useTranslation } from 'react-i18next'
import { useData } from "@/components/contexts/DataContext"
import { dailyCounts, dailyLimitUsage, localDayKey, weekSummary } from '@/lib/recordMetrics'
import type { ChartItem } from '@/lib/chartSummary'
import { historyReports, historyStats, recentMonths, threeHourBlocks } from '@/lib/historyMetrics'
import { BarChart } from '@/components/history/BarChart'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Segmented } from '@/components/ui/Segmented'
import { createHistoryStyles } from '@/components/history/historyStyles'
import {
  ChevronDown,
  ChevronUp,
  Activity,
  Target as TargetIcon,
  TrendingUp,
  TrendingDown
} from "lucide-react-native"



export default function HistoryTab() {
  const { colors } = useTheme()
  const { t, i18n } = useTranslation()
  const { entries, getActiveGoals } = useData()
  const daysShort = useMemo(() => t('labels.daysShort', { returnObjects: true }) as string[], [t, i18n.language])
  const [activeTab, setActiveTab] = useState<'week' | 'month'>('week')
  const [isStatsExpanded, setIsStatsExpanded] = useState(true)
  const stats = useMemo(() => historyStats(entries, new Date()), [entries])
  const reports = useMemo(() => historyReports(entries), [entries])
  const dailyTotals = useMemo(() => dailyCounts(entries), [entries])

  const lang = i18n.language
  const weekdayName = (i: number) => new Date(2023, 0, 1 + i).toLocaleDateString(lang, { weekday: 'long' }) // Jan 1 2023 is a Sunday
  const weekdayItem = (value: number, i: number): ChartItem => ({ label: daysShort?.[i] ?? '', name: weekdayName(i), value })
  const monthItem = ({ date, cigarettes }: { date: string; cigarettes: number }): ChartItem => {
    const day = new Date(`${date}-15T12:00:00`)
    return { label: day.toLocaleDateString(lang, { month: 'short' }), name: day.toLocaleDateString(lang, { year: 'numeric', month: 'long' }), value: cigarettes }
  }
  const limits = getActiveGoals().flatMap(goal => dailyLimitUsage(goal, entries, new Date()) ?? [])
  const dailyLimit = limits.length ? Math.min(...limits.map(usage => usage.limit)) : null

  const styles = createHistoryStyles(colors);



  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('history.title')} subtitle={t('history.subtitle')} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: 100, // Proper padding for tab bar
        }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.sectionContainer}>
          <TouchableOpacity
            style={styles.sectionHeader}
            onPress={() => setIsStatsExpanded(!isStatsExpanded)}
            activeOpacity={0.7}
            accessibilityRole="button"
            aria-expanded={isStatsExpanded}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Activity size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>{t('history.progressOverview')}</Text>
            </View>
            {isStatsExpanded ? (
              <ChevronUp size={20} color={colors.text} />
            ) : (
              <ChevronDown size={20} color={colors.text} />
            )}
          </TouchableOpacity>

          {isStatsExpanded && (
            <View style={styles.sectionContent}>
              <View style={{ marginBottom: 16 }}>
                <Segmented
                  value={activeTab}
                  options={[{ value: 'week', label: t('history.weekly') }, { value: 'month', label: t('history.monthly') }]}
                  onChange={setActiveTab}
                  accessibilityLabel={t('history.progressOverview')}
                />
              </View>

              <View style={styles.statGrid}>
                {[
                  { label: t('history.stats.total'), value: stats.total },
                  { label: t('history.stats.avgPerDay'), value: stats.average },
                ].map(stat => (
                  <View key={stat.label} style={styles.statCard}>
                    <Text style={styles.statValue}>{stat.value}</Text>
                    <Text style={styles.statLabel}>{stat.label}</Text>
                  </View>
                ))}
                <View style={styles.statCard}>
                  {stats.trend === null ? (
                    <Text style={styles.statNote}>{t('history.stats.noTrend')}</Text>
                  ) : stats.trend === 0 ? (
                    <Text style={styles.statNote}>{t('history.stats.sameTrend')}</Text>
                  ) : (
                    <View style={styles.trendRow}>
                      {stats.trend > 0
                        ? <TrendingUp size={18} color={colors.error} />
                        : <TrendingDown size={18} color={colors.success} />}
                      <Text style={[styles.statValue, { color: stats.trend > 0 ? colors.error : colors.success }]}>
                        {Math.abs(stats.trend)}% {t(stats.trend > 0 ? 'history.change.increase' : 'history.change.decrease')}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.statLabel}>{t('history.stats.trend')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.streak}</Text>
                  <Text style={styles.statLabel}>{t('history.stats.dayStreak')}</Text>
                </View>
              </View>

              {activeTab === 'week' ? (
                <BarChart
                  title={t('history.titles.week')}
                  summary={total => t('history.chart.week', { total })}
                  items={weekSummary(entries, new Date()).map((item, i) => weekdayItem(item.cigarettes, i))}
                />
              ) : (
                <BarChart
                  title={t('history.titles.month')}
                  summary={total => t('history.chart.month', { total })}
                  items={recentMonths(entries, new Date()).map(monthItem)}
                />
              )}
            </View>
          )}
        </View>


        {/* Stats Summary */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TargetIcon size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>
                {t('history.summary.title')}
              </Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {stats.smokeFreeDays}
                </Text>
                <Text style={styles.statLabel}>{t('history.summary.days')}</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {stats.trackedDays}
                </Text>
                <Text style={styles.statLabel}>{t('history.summary.trackedDays')}</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {stats.smokingDays}
                </Text>
                <Text style={styles.statLabel}>{t('history.summary.smokingDays')}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Pattern Analysis */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Activity size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>{t('history.reports.title')}</Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            <View style={{ gap: 24 }}>
              <BarChart
                title={t('history.reports.weekday')}
                summary={total => t('history.chart.all', { total })}
                items={reports.weekdays.map(weekdayItem)}
              />
              <BarChart
                title={t('history.reports.hourly')}
                summary={total => t('history.chart.all', { total })}
                items={threeHourBlocks(reports.hours).map((value, i) => ({
                  label: String(i * 3), name: t('history.chart.hours', { from: i * 3, to: i * 3 + 3 }), value,
                }))}
              />
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('history.reports.goalVsActual.title')}</Text>
                <Text style={styles.cardValue}>
                  {t('history.reports.goalVsActual.today')}: {dailyTotals.get(localDayKey(new Date())) ?? 0}
                  {dailyLimit === null ? '' : ` / ${t('history.reports.goalVsActual.target')}: ${dailyLimit}`}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Trigger Analysis */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Activity size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>{t('triggers.analysisTitle')}</Text>
            </View>
          </View>
          <View style={styles.sectionContent}>
            {reports.emotion.length === 0 && reports.context.length === 0 && reports.place.length === 0
              ? <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>{t('triggers.none')}</Text>
              : <View style={{ gap: 12 }}>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>{t('triggers.topEmotions')}</Text>
                    {reports.emotion.map(([k, v]) => (
                      <View key={`e-${k}`} style={styles.listItem}>
                        <Text style={styles.listText}>{k}</Text>
                        <Text style={styles.listCount}>{v}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>{t('triggers.topContexts')}</Text>
                    {reports.context.map(([k, v]) => (
                      <View key={`c-${k}`} style={styles.listItem}>
                        <Text style={styles.listText}>{k}</Text>
                        <Text style={styles.listCount}>{v}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>{t('triggers.topPlaces')}</Text>
                    {reports.place.map(([k, v]) => (
                      <View key={`p-${k}`} style={styles.listItem}>
                        <Text style={styles.listText}>{k}</Text>
                        <Text style={styles.listCount}>{v}</Text>
                      </View>
                    ))}
                  </View>
                </View>}

          </View>
        </View>
      </ScrollView>
    </View>
  );
}
