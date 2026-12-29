import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTheme } from '@/contexts/ThemeContext'
import { Button, type ButtonProps } from './Button'
import { bodyLine, fontSize, space } from './tokens'

type EmptyStateProps = { icon: React.ReactNode; title: string; body?: string; action?: ButtonProps }

export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const { colors } = useTheme()
  return (
    <View style={styles.box}>
      {icon}
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: colors.textSecondary }]}>{body}</Text> : null}
      {action ? <View style={styles.action}><Button {...action} /></View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', padding: space.xl, gap: space.sm },
  title: { fontSize: fontSize.title, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: fontSize.body, textAlign: 'center', lineHeight: bodyLine },
  action: { marginTop: space.md },
})
