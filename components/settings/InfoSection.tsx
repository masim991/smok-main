import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { fontSize, minTouch, space } from '@/components/ui/tokens';

// Last block of the settings screen: privacy policy, how to read the map data, licences and version.
export function InfoSection() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const text = { color: colors.text, fontSize: fontSize.bodyLarge };
  return (
    <SettingsSection title={t('info.title')}>
      <View>
        {(['privacy', 'guide', 'licenses'] as const).map(doc => (
          <Pressable
            key={doc}
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/info/[doc]', params: { doc } } as any)}
            style={state => [
              styles.row,
              { borderColor: colors.border },
              state.pressed && { opacity: 0.6 },
              (state as { focused?: boolean }).focused && { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2 },
            ]}
          >
            <Text style={[text, styles.label]}>{t(`info.${doc}.title`)}</Text>
            <ChevronRight size={20} color={colors.textSecondary} />
          </Pressable>
        ))}
        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <Text style={[text, styles.label]}>{t('info.version')}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: fontSize.bodyLarge }}>{Constants.expoConfig?.version ?? '-'}</Text>
        </View>
      </View>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: minTouch + space.xs, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1 },
  label: { flex: 1 },
});
