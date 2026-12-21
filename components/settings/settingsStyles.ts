import { StyleSheet } from 'react-native';
import type { useTheme } from '@/contexts/ThemeContext';

// Built on every render by the settings screen (as before the split) and passed to its sections.
export function createSettingsStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    container: { flex: 1 },
    header: {
      paddingTop: 60,
      paddingHorizontal: 24,
      paddingBottom: 24,
    },
    timePickerButton: {
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      alignItems: 'center',
      marginTop: 4,
    },
    warningCard: {
      marginTop: 16,
      padding: 12,
      borderRadius: 8,
      borderWidth: 1,
    },
    title: {
      fontSize: 28,
      fontWeight: '700',
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '500',
    },
    content: {
      flex: 1,
    },
    section: { marginBottom: 32 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    sectionTitle: { fontSize: 20, fontWeight: '600', marginLeft: 8 },
    sectionContent: { paddingTop: 8, paddingHorizontal: 16 },
    settingCard: { backgroundColor: colors.surface, borderRadius: 12, padding: 20, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
    settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    radioRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 10, borderRadius: 8 },
    radioFocus: { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
    radioOuter: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
    radioDot: { width: 10, height: 10, borderRadius: 5 },
    settingLabel: { fontSize: 16, fontWeight: '500', color: colors.text },
    settingDescription: { fontSize: 14, color: colors.textSecondary, marginTop: 4, lineHeight: 20 },
    reminderControls: { flexDirection: 'row', alignItems: 'center' },
    reminderButton: { backgroundColor: colors.primary, borderRadius: 8, padding: 8, marginHorizontal: 8 },
    reminderCount: { fontSize: 18, fontWeight: '600', color: colors.text, minWidth: 30, textAlign: 'center' },
    themeButton: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', minWidth: 120, justifyContent: 'center' },
    themeButtonText: { color: colors.onPrimary, fontSize: 12, fontWeight: '600', marginLeft: 6, flexShrink: 1, textAlign: 'center' },
    notificationTypeButton: {
      borderWidth: 1,
      borderRadius: 8,
      padding: 12,
      alignItems: 'center',
    },
    notificationTypeText: {
      fontSize: 14,
      fontWeight: '500',
      textAlign: 'center',
    },
    unlockHint: { fontSize: 12, color: colors.textSecondary, fontStyle: 'italic', marginTop: 8 },
    languagePromptBox: { borderWidth: 1, borderRadius: 8, padding: 12 },
    languageOptionButton: { borderWidth: 1, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 12, alignItems: 'center' },
    languageOptionText: { fontSize: 14, fontWeight: '600' },
  });
}

export type SettingsStyles = ReturnType<typeof createSettingsStyles>;
