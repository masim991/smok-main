import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'

// Decorative: hidden from screen readers, so always show the same progress as text next to it.
// Always the primary color: for a limit, a full bar is not success and an over-limit day is not an error.
export function ProgressBar({ percent }: { percent: number }) {
  const { colors } = useTheme()
  const now = Math.min(100, Math.max(0, Math.round(percent)))
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: colors.border, borderColor: colors.textSecondary }]}
    >
      <View style={[styles.fill, { width: `${now}%`, backgroundColor: colors.primary }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 10, borderRadius: 5, borderWidth: 1, overflow: 'hidden' },
  fill: { flex: 1 },
})
