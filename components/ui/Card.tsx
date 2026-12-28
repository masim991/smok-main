import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, radius, space } from './tokens'

type CardProps = { title?: string; children?: React.ReactNode } & (
  | { onPress?: undefined; accessibilityLabel?: string }
  // A pressable card must say where it goes; its children may not read well as a label.
  | { onPress: () => void; accessibilityLabel: string }
)

export function Card({ title, children, onPress, accessibilityLabel }: CardProps) {
  const { colors } = useTheme()
  const body = (
    <>
      {title ? <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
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
        return [box, focused && { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 }, pressed && styles.pressed]
      }}
    >
      {body}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.md, borderWidth: 1, padding: space.lg, gap: space.sm },
  title: { fontSize: fontSize.bodyLarge, fontWeight: '600' },
  pressed: { opacity: 0.8 },
})
