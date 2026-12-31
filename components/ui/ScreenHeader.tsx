import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { bodyLine, fontSize, space } from './tokens'

type ScreenHeaderProps = { title: string; subtitle?: string; right?: React.ReactNode; children?: React.ReactNode }

// The tab layout applies the top safe-area inset once, above the sync banner, so the header must not add it again.
export function ScreenHeader({ title, subtitle, right, children }: ScreenHeaderProps) {
  const { colors } = useTheme()
  return (
    <View style={[styles.header, { backgroundColor: colors.background }]}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text accessibilityRole="header" aria-level={1} style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingTop: space.lg, paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: space.xs },
  title: { fontSize: fontSize.title + 4, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body, lineHeight: bodyLine },
})
