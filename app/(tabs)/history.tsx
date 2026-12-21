import { useMemo, useState } from "react"

import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,

} from "react-native"
import { useTheme } from "@/contexts/ThemeContext"
import { useTranslation } from 'react-i18next'
import { useData } from "@/components/contexts/DataContext"
import { dailyCounts, localDayKey, weekSummary } from '@/lib/recordMetrics'
import { historyReports, historyStats, monthBuckets } from '@/lib/historyMetrics'
import { BarChart, type BarData } from '@/components/history/BarChart'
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
  const { colors, theme } = useTheme()
  const { t, i18n } = useTranslation()
  const { entries, getActiveGoals } = useData()
  const daysShort = useMemo(() => t('labels.daysShort', { returnObjects: true }) as string[], [t, i18n.language])
  const [activeTab, setActiveTab] = useState<'week' | 'month'>('week')
  const [isStatsExpanded, setIsStatsExpanded] = useState(true)
  const stats = useMemo(() => historyStats(entries, new Date()), [entries])
  const reports = useMemo(() => historyReports(entries), [entries])
  const dailyTotals = useMemo(() => dailyCounts(entries), [entries])

  // Helper function to get monthly trend data and marked dates
  const getMonthlyTrend = useMemo(() => {
    const monthlyData = monthBuckets(entries);
    // Generate weekly data for the current week
    const weeklyData: BarData[] = weekSummary(entries, new Date()).map((item, i) => ({
      ...item, day: daysShort?.[i] ?? item.day,
    }));

    return {
      monthlyData,
      weeklyData
    };
  }, [entries, daysShort]);


  const prevMonthTotal = getMonthlyTrend.monthlyData.length > 1
    ? getMonthlyTrend.monthlyData[getMonthlyTrend.monthlyData.length - 2]?.cigarettes
    : getMonthlyTrend.monthlyData[getMonthlyTrend.monthlyData.length - 1]?.cigarettes || 0;

  const percentageChange = prevMonthTotal > 0
    ? Math.round(((getMonthlyTrend.monthlyData[getMonthlyTrend.monthlyData.length - 1]?.cigarettes - prevMonthTotal) / prevMonthTotal) * 100)
    : 0;

  const styles = createHistoryStyles(colors);



  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {t('history.title')}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t('history.subtitle')}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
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
              <View style={[styles.tabSelector, { backgroundColor: colors.background }]}>
                <TouchableOpacity
                  style={[
                    styles.tabButton,
                    {
                      backgroundColor: activeTab === 'week' ? colors.primary : 'transparent',
                      borderColor: activeTab === 'week' ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => setActiveTab('week')}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.tabButtonText,
                    {
                      color: activeTab === 'week' ? colors.onPrimary : colors.text,
                      fontWeight: activeTab === 'week' ? '700' : '500',
                    }
                  ]}>
                    {t('history.weekly')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tabButton,
                    {
                      backgroundColor: activeTab === 'month' ? colors.primary : 'transparent',
                      borderColor: activeTab === 'month' ? colors.primary : colors.border,
                    }
                  ]}
                  onPress={() => setActiveTab('month')}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.tabButtonText,
                    {
                      color: activeTab === 'month' ? colors.onPrimary : colors.text,
                      fontWeight: activeTab === 'month' ? '700' : '500',
                    }
                  ]}>
                    {t('history.monthly')}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.statsContainer}>
                <View style={[styles.statCard, { backgroundColor: colors.background }]}>
                  <Text style={[styles.statValue, { color: colors.primary }]}>{stats.total}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: 12 }]}>{t('history.stats.total')}</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: colors.background }]}>
                  <Text style={[styles.statValue, { color: colors.primary }]}>{stats.average}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: 12 }]}>{t('history.stats.avgPerDay')}</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: colors.background }]}>
                  <Text
                    style={[
                      styles.statValue,
                      {
                        color: stats.trend < 0 ? colors.success : colors.error,
                        fontSize: 18
                      }
                    ]}
                  >
                    {stats.trend >= 0 ? '+' : ''}{stats.trend.toFixed(1)}%
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: 12 }]}>{t('history.stats.trend')}</Text>
                </View>
                <View style={[styles.statCard, { backgroundColor: colors.background }]}>
                  <Text style={[styles.statValue, { color: colors.primary }]}>{stats.streak}</Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary, fontSize: 12 }]}>{t('history.stats.dayStreak')}</Text>
                </View>
              </View>

              <View style={styles.chartContainer}>
                <View style={styles.chartHeader}>
                  <Text style={[styles.chartTitle, { color: colors.text }]}> 
                    {activeTab === 'week'
                      ? t('history.titles.week')
                      : t('history.titles.month')}
                  </Text>
                  {activeTab === 'month' && percentageChange !== 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                      {percentageChange > 0
                        ? <TrendingUp size={16} color={colors.error} />
                        : <TrendingDown size={16} color={colors.success} />}
                      <Text style={[styles.trendIndicator, {
                        color: percentageChange < 0 ? colors.success : colors.error
                      }]}>
                        {Math.abs(percentageChange)}%
                        {percentageChange > 0 ? ` ${t('history.change.increase')}` : ` ${t('history.change.decrease')}`}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.chartWrapper}>
                  <BarChart
                    data={activeTab === 'week' ? getMonthlyTrend.weeklyData : getMonthlyTrend.monthlyData.slice(-6)}
                    width={Dimensions.get('window').width - 64}
                    height={200}
                    color={colors.primary}
                    isMonthly={activeTab === 'month'}
                    daysShort={daysShort}
                  />
                </View>
              </View>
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
            {/* Weekday chart */}
            <Text style={[styles.chartTitle, { color: colors.text }]}>{t('history.reports.weekday')}</Text>
            <View style={styles.chartWrapper}>
              <BarChart
                data={reports.weekdays.map((cigarettes, i) => ({ cigarettes, day: daysShort?.[i] || '' }))}
                width={Dimensions.get('window').width - 64}
                height={160}
                color={colors.primary}
                daysShort={daysShort}
              />
            </View>

            {/* Hourly chart */}
            <Text style={[styles.chartTitle, { color: colors.text, marginTop: 16 }]}>{t('history.reports.hourly')}</Text>
            <View style={styles.chartWrapper}>
              <BarChart
                data={reports.hours.map(cigarettes => ({ cigarettes }))}
                width={Dimensions.get('window').width - 64}
                height={160}
                color={colors.primary}
                labels={Array.from({ length: 24 }, (_, i) => (i % 3 === 0 ? String(i) : ''))}
              />
            </View>

            {/* Goal vs Actual + Trend */}
            <View style={[styles.analysisRow, { marginTop: 16 }]}> 
              {(() => {
                const todayTotal = dailyTotals.get(localDayKey(new Date())) ?? 0
                const actGoals = getActiveGoals ? getActiveGoals() : []
                const dailyTarget = actGoals
                  .map(g => g.target)
                  .filter(tgt => typeof tgt === 'number' && tgt > 0 && tgt <= 10)
                  .sort((a, b) => a - b)[0]
                return (
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>{t('history.reports.goalVsActual.title')}</Text>
                    <Text style={[styles.cardValue, { marginBottom: 4 }]}>
                      {t('history.reports.goalVsActual.today')}: {todayTotal}
                      {typeof dailyTarget === 'number' ? ` / ${t('history.reports.goalVsActual.target')}: ${dailyTarget}` : ''}
                    </Text>
                  </View>
                )
              })()}

              {(() => {
                const pct = stats.trend
                const up = pct > 0
                const msg = pct === 0
                  ? '—'
                  : up
                  ? t('history.reports.trend.increase', { percent: Math.abs(pct) })
                  : t('history.reports.trend.decrease', { percent: Math.abs(pct) })
                return (
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>{t('history.reports.trend.title')}</Text>
                    <Text style={[styles.cardValue, { color: up ? colors.error : colors.success }]}>{msg}</Text>
                  </View>
                )
              })()}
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
