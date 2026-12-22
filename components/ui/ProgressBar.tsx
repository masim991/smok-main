import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'

// Always the primary color: for a limit, a full bar is not success and an over-limit day is not an error.
export function ProgressBar({ percent, label, text }: { percent: number; label: string; text: string }) {
  const { colors } = useTheme()
  const now = Math.min(100, Math.max(0, Math.round(percent)))
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now, text }}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={now}
      aria-valuetext={text}
      style={[styles.track, { backgroundColor: colors.border }]}
    >
      <View style={[styles.fill, { width: `${now}%`, backgroundColor: colors.primary }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
})
