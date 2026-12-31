import React from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { AlertCircle, AlertTriangle, Info } from 'lucide-react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { Button, type ButtonProps } from './Button'
import { bannerAccent, fontSize, radius, space, type BannerTone } from './tokens'

type BannerProps = { tone: BannerTone; message: string; actions?: [ButtonProps] | [ButtonProps, ButtonProps] }

const ICONS = { info: Info, warning: AlertTriangle, error: AlertCircle }

// Tone is shown by icon shape and color, never by color alone.
export function Banner({ tone, message, actions }: BannerProps) {
  const { colors } = useTheme()
  const accent = bannerAccent(tone, colors)
  const Icon = ICONS[tone]
  // One button sits beside the text, unless large text needs the whole width.
  const inline = useWindowDimensions().fontScale <= 1.3 && actions?.length === 1
  return (
    <View
      role={tone === 'error' ? 'alert' : 'status'}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.box, inline && styles.inline, { backgroundColor: colors.surface }]}
    >
      <View style={[styles.row, inline && styles.beside]}>
        <Icon size={20} color={accent} />
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      </View>
      {actions ? (
        <View style={inline ? null : styles.actions}>
          {actions.map((a, i) => <View key={i} style={styles.action}><Button {...a} /></View>)}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, padding: space.md, gap: space.md },
  inline: { flexDirection: 'row', alignItems: 'center' },
  beside: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  message: { flex: 1, fontSize: fontSize.bodyLarge, lineHeight: 24 },
  // Large text puts the second button on its own row instead of breaking its label.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: { flexGrow: 1, maxWidth: '100%' },
})
