import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { focusOutline, fontSize, minTouch, radius, space } from './tokens'

type SegmentedProps<T extends string> = {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  accessibilityLabel: string
}

export function Segmented<T extends string>({ value, options, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { colors } = useTheme()
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={[styles.segments, { backgroundColor: colors.border }]}>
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
              selected ? { backgroundColor: colors.surface, borderColor: colors.control } : null,
              (state as { focused?: boolean }).focused && focusOutline(colors),
            ]}
          >
            <Text style={[styles.label, { color: colors.text, fontWeight: selected ? '700' : '500' }]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', borderRadius: radius.md, padding: 2, gap: 2 },
  segment: { flex: 1, minHeight: minTouch, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  label: { fontSize: fontSize.body, textAlign: 'center' },
})
