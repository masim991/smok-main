import React from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { buttonColors, fontSize, minTouch, radius, space, type ButtonVariant } from './tokens'

export type ButtonProps = {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  icon?: React.ReactNode
  disabled?: boolean
  // While true the button ignores presses, so a double tap cannot submit twice.
  loading?: boolean
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, loading }: ButtonProps) {
  const { colors } = useTheme()
  const c = buttonColors(variant, colors)
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      // react-native-web drops accessibilityState.busy; the aria prop reaches the DOM.
      aria-busy={!!loading}
      disabled={inactive}
      onPress={onPress}
      // `focused` comes from react-native-web (keyboard focus); native never sets it.
      style={(state) => {
        const { pressed, focused } = state as { pressed: boolean; focused?: boolean }
        return [
          styles.base,
          { backgroundColor: c.background, borderColor: focused ? colors.focusRing : c.border },
          focused && styles.focused,
          (pressed || inactive) && styles.dimmed,
        ]
      }}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={c.text} /> : icon}
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { minHeight: minTouch, borderRadius: radius.sm, borderWidth: 1, paddingHorizontal: space.lg, paddingVertical: space.sm, justifyContent: 'center' },
  focused: { borderWidth: 2 },
  dimmed: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  label: { fontSize: fontSize.bodyLarge, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
})
