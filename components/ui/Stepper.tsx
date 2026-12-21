import React from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { Minus, Plus } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { stepValue } from '@/lib/stepper'
import { fontSize, minTouch, radius, space } from './tokens'

export type StepperProps = {
  label: string
  value: number
  min: number
  max: number
  onChange: (next: number) => void
  // Spoken and shown value, e.g. "5분". Defaults to the number.
  valueText?: string
}

// Native screen readers get one adjustable control (swipe up/down); the inner buttons are hidden from them.
// Web keeps two labelled buttons so keyboard users can tab to each.
export function Stepper({ label, value, min, max, onChange, valueText }: StepperProps) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const native = Platform.OS !== 'web'
  const text = valueText ?? String(value)
  const change = (delta: number) => {
    const next = stepValue(value, delta, min, max)
    if (next !== value) onChange(next)
  }
  const button = (delta: number) => {
    const disabled = delta < 0 ? value <= min : value >= max
    const name = t(delta < 0 ? 'common.decrease' : 'common.increase', { label })
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ disabled }}
        aria-disabled={disabled}
        disabled={disabled}
        importantForAccessibility={native ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={native}
        onPress={() => change(delta)}
        style={(state) => {
          const { pressed, focused } = state as { pressed: boolean; focused?: boolean }
          return [
            styles.button,
            { backgroundColor: colors.primary },
            focused && { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
            (pressed || disabled) && styles.dimmed,
          ]
        }}
      >
        {delta < 0 ? <Minus size={18} color={colors.onPrimary} /> : <Plus size={18} color={colors.onPrimary} />}
      </Pressable>
    )
  }
  return (
    <View
      style={styles.row}
      accessible={native}
      accessibilityRole={native ? 'adjustable' : undefined}
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text }}
      accessibilityActions={native ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      role={native ? undefined : 'group'}
      aria-label={native ? undefined : label}
    >
      {button(-1)}
      <Text style={[styles.value, { color: colors.text }]} aria-live="polite">{text}</Text>
      {button(1)}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: { width: minTouch, height: minTouch, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.4 },
  value: { minWidth: 48, textAlign: 'center', fontSize: fontSize.bodyLarge, fontWeight: '600' },
})
