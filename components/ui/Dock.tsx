import React from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { space } from './tokens'

// Holds a screen's main button just above the tab bar, so it stays in one place while the page scrolls.
// Put notices before the button: they then open above it and do not move it.
export function Dock({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme()
  return <View style={[styles.dock, { backgroundColor: colors.background, borderTopColor: colors.border }]}>{children}</View>
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm, borderTopWidth: 1 },
})
