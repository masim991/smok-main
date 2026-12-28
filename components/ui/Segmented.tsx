import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, minTouch, radius, space } from './tokens'

type SegmentedProps<T extends string> = {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  accessibilityLabel: string
}

export function Segmented<T extends string>({ value, options, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { colors } = useTheme()
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[styles.segments, { borderColor: colors.border }]}>
      {options.map(o => {
        const selected = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(o.value)}
            style={(state) => [
              styles.segment,
              { backgroundColor: selected ? colors.primary : 'transparent' },
              (state as { focused?: boolean }).focused && { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
            ]}
          >
            <Text style={[styles.label, { color: selected ? colors.onPrimary : colors.text, fontWeight: selected ? '700' : '500' }]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md, padding: space.xs, gap: space.xs },
  segment: { flex: 1, minHeight: minTouch, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  label: { fontSize: fontSize.body, textAlign: 'center' },
})
