import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'

// Decorative: hidden from screen readers, so always show the same progress as text next to it.
// `over`: past a daily limit. At the limit and past it the bar is equally full, so only the color tells them apart.
export function ProgressBar({ percent, over }: { percent: number; over?: boolean }) {
  const { colors } = useTheme()
  const now = Math.min(100, Math.max(0, Math.round(percent)))
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: colors.border, borderColor: colors.textSecondary }]}
    >
      <View style={[styles.fill, { width: `${now}%`, backgroundColor: over ? colors.error : colors.primary }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 10, borderRadius: 5, borderWidth: 1, overflow: 'hidden' },
  fill: { flex: 1 },
})
