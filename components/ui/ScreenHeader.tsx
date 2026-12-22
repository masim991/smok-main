import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, space } from './tokens'

type ScreenHeaderProps = { title: string; subtitle?: string; right?: React.ReactNode; children?: React.ReactNode }

export function ScreenHeader({ title, subtitle, right, children }: ScreenHeaderProps) {
  const { colors } = useTheme()
  return (
    <View style={[styles.header, { backgroundColor: colors.surface }]}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { paddingTop: 60, paddingHorizontal: space.xl, paddingBottom: space.xl },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  text: { flex: 1 },
  title: { fontSize: fontSize.display, fontWeight: '700', marginBottom: space.sm },
  subtitle: { fontSize: fontSize.bodyLarge, lineHeight: 22, fontWeight: '500' },
})
