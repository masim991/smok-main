import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { DateObject } from 'react-native-calendars'
import { useTheme } from '@/contexts/ThemeContext'
import { minTouch, radius } from '@/components/ui/tokens'

export type DayMark = { accessibilityLabel: string; count: number; over: boolean; picked: boolean }
type DayCellProps = { date?: DateObject; state?: string; marking?: DayMark; onPress?: (date?: DateObject) => void; accessibilityLabel?: string }

// One calendar day with the number of cigarettes logged on it. A day without a log stays empty: that is not a zero.
export function DayCell({ date, state, marking, onPress, accessibilityLabel }: DayCellProps) {
  const { colors } = useTheme()
  const { count = 0, over = false, picked = false } = marking ?? {}
  const today = state === 'today'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: picked }}
      onPress={() => onPress?.(date)}
      style={[styles.cell, picked && { borderColor: colors.primary }]}
    >
      <Text maxFontSizeMultiplier={1.3} style={[styles.day, { color: state === 'disabled' ? colors.placeholder : colors.text }, today && styles.today]}>{date?.day}</Text>
      <View style={[styles.pill, over && { backgroundColor: colors.warning }]}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.count, { color: over ? colors.onStatus : colors.textSecondary }]}>{count > 0 ? count : ''}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: { width: '100%', maxWidth: 48, minHeight: minTouch + 8, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent', borderRadius: radius.sm },
  day: { fontSize: 16 },
  today: { fontWeight: '700', textDecorationLine: 'underline' },
  pill: { minWidth: 26, alignItems: 'center', borderRadius: 9, paddingHorizontal: 4 },
  count: { fontSize: 13, lineHeight: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
})
