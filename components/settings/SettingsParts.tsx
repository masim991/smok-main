import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { fontSize, radius, space } from '@/components/ui/tokens';

// One box per topic; rows inside are separated by spacing only.
export function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface }]}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header" aria-level={3}>{title}</Text>
      {children}
    </View>
  );
}

// Group label above related sections; level 2 so screen readers can jump between groups.
export function SettingsGroupHeader({ title }: { title: string }) {
  const { colors } = useTheme();
  return <Text accessibilityRole="header" aria-level={2} style={[styles.group, { color: colors.textSecondary }]}>{title}</Text>;
}

const styles = StyleSheet.create({
  section: { borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  title: { fontSize: fontSize.heading, fontWeight: '700' },
  group: { marginTop: space.md, fontSize: fontSize.body, fontWeight: '700' },
});
