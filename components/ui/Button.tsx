import React from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { buttonColors, focusOutline, fontSize, minTouch, radius, space, type ButtonVariant } from './tokens'

export type ButtonProps = {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  // For the one action a screen is opened for.
  large?: boolean
  icon?: React.ReactNode
  disabled?: boolean
  // While true the button ignores presses. Taps before the parent re-renders still need a guard in the caller.
  loading?: boolean
  // For a short label that needs more words when read aloud; must contain the label.
  accessibilityLabel?: string
}

export function Button({ label, onPress, variant = 'primary', large, icon, disabled, loading, accessibilityLabel = label }: ButtonProps) {
  const { colors } = useTheme()
  const inactive = disabled || loading
  // Grey instead of faded, so the label of a button that cannot be used yet stays readable.
  const c = disabled && !loading ? { background: colors.border, text: colors.textSecondary, border: colors.border } : buttonColors(variant, colors)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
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
          large && styles.large,
          { backgroundColor: c.background, borderColor: c.border },
          // Outline sits outside the fill: primary's fill and border share the ring color.
          focused && focusOutline(colors),
          (pressed || loading) && styles.dimmed,
        ]
      }}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={c.text} /> : icon}
        <Text style={[styles.label, large && styles.largeLabel, { color: c.text }, variant === 'text' && styles.underline]}>{label}</Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { minHeight: minTouch, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.lg, paddingVertical: space.sm, justifyContent: 'center' },
  large: { minHeight: 56 },
  largeLabel: { fontSize: fontSize.heading, fontWeight: '700' },
  dimmed: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  label: { fontSize: fontSize.bodyLarge, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  underline: { textDecorationLine: 'underline' },
})
