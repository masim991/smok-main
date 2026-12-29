import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { focusOutline, fontSize, radius, space } from './tokens'

type CardProps = { title?: string; children?: React.ReactNode } & (
  | { onPress?: undefined; accessibilityLabel?: string }
  // A pressable card must say where it goes; its children may not read well as a label.
  | { onPress: () => void; accessibilityLabel: string }
)

export function Card({ title, children, onPress, accessibilityLabel }: CardProps) {
  const { colors } = useTheme()
  const body = (
    <>
      {title ? (
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
          {onPress ? <ChevronRight size={20} color={colors.textSecondary} /> : null}
        </View>
      ) : null}
      {children}
    </>
  )
  const box = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]
  // A pressable Card must not contain a Button: nested buttons break screen readers and clicks on web.
  if (!onPress) return <View style={box}>{body}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={(state) => {
        const { pressed, focused } = state as { pressed: boolean; focused?: boolean }
        return [box, focused && focusOutline(colors), pressed && styles.pressed]
      }}
    >
      {body}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: 1, padding: space.lg, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  title: { flexShrink: 1, fontSize: fontSize.heading, fontWeight: '700' },
  pressed: { opacity: 0.8 },
})
