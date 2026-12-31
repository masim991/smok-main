import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import { fontSize, minTouch } from '@/components/ui/tokens'

// Steps through weeks; a missing handler means there is no week on that side.
export function WeekNav({ title, onPrev, onNext }: { title: string; onPrev?: () => void; onNext?: () => void }) {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const arrow = (Icon: typeof ChevronLeft, label: string, onPress?: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !onPress }} disabled={!onPress} onPress={onPress} style={styles.arrow}>
      <Icon size={24} color={onPress ? colors.primary : colors.border} />
    </Pressable>
  )
  return (
    <View style={styles.row}>
      {arrow(ChevronLeft, t('history.prevWeek'), onPrev)}
      <Text accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={[styles.title, { color: colors.text }]}>{title}</Text>
      {arrow(ChevronRight, t('history.nextWeek'), onNext)}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontSize: fontSize.bodyLarge, fontWeight: '700' },
})
