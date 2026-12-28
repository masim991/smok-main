import { StyleSheet } from 'react-native';
import type { useTheme } from '@/contexts/ThemeContext';
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens';

// Built on every render by the settings screen and passed to its sections.
export function createSettingsStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    container: { flex: 1 },
    list: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
    settingCard: { gap: space.md },
    // The control drops under the text when both no longer fit (narrow screen, large text).
    settingRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
    settingText: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
    radioRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: minTouch, paddingVertical: space.sm, borderRadius: radius.sm },
    radioFocus: { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
    radioOuter: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
    radioDot: { width: 10, height: 10, borderRadius: 5 },
    settingLabel: { fontSize: fontSize.bodyLarge, fontWeight: '500', color: colors.text },
    settingDescription: { fontSize: fontSize.body, color: colors.textSecondary, marginTop: space.xs, lineHeight: 20 },
    choice: { minHeight: minTouch, flexGrow: 1, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: radius.sm, padding: space.md },
    choiceText: { fontSize: fontSize.body, fontWeight: '500', textAlign: 'center' },
    nicknameInput: { minHeight: minTouch, borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: space.md, fontSize: fontSize.bodyLarge },
  });
}

export type SettingsStyles = ReturnType<typeof createSettingsStyles>;
