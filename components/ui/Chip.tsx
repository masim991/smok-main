import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { focusOutline, fontSize, minTouch, radius, space } from './tokens'

// A small button that fills in a value. `selected` only where tapping again takes the value out.
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={(state) => {
        const { pressed, focused } = state as { pressed: boolean; focused?: boolean }
        return [
          styles.chip,
          { borderColor: selected ? colors.primary : colors.control, backgroundColor: selected ? colors.primary : colors.surface },
          focused && focusOutline(colors),
          pressed && styles.pressed,
        ]
      }}
    >
      <Text style={[styles.text, { color: selected ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { minHeight: minTouch, minWidth: minTouch, maxWidth: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md, borderWidth: 1, borderRadius: radius.sm },
  text: { fontSize: fontSize.body },
  pressed: { opacity: 0.8 },
})
