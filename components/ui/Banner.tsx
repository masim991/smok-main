import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { AlertCircle, AlertTriangle, Info } from 'lucide-react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { Button, type ButtonProps } from './Button'
import { bannerAccent, fontSize, radius, space, type BannerTone } from './tokens'

type BannerProps = { tone: BannerTone; message: string; actions?: [ButtonProps] | [ButtonProps, ButtonProps] }

const ICONS = { info: Info, warning: AlertTriangle, error: AlertCircle }

// Tone is shown by icon and edge color, never by color alone.
export function Banner({ tone, message, actions }: BannerProps) {
  const { colors } = useTheme()
  const accent = bannerAccent(tone, colors)
  const Icon = ICONS[tone]
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border, borderLeftColor: accent }]}
    >
      <View style={styles.row}>
        <Icon size={20} color={accent} />
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      </View>
      {actions ? (
        <View style={styles.actions}>
          {actions.map(a => <View key={a.label} style={styles.action}><Button {...a} /></View>)}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderLeftWidth: 4, borderRadius: radius.sm, padding: space.md, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  message: { flex: 1, fontSize: fontSize.body },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
})
