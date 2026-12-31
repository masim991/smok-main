import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banner } from '@/components/ui/Banner';
import { Segmented } from '@/components/ui/Segmented';
import { bodyLine, fontSize, space } from '@/components/ui/tokens';
import { useSettings } from '@/contexts/SettingsContext';
import { useTheme } from '@/contexts/ThemeContext';

// Frame of the pages before sign-in. `error` stays on the page while the fields are corrected.
export function AuthScreen({ title, subtitle, error, children }: { title: string; subtitle: string; error?: string | null; children: React.ReactNode }) {
  const { colors } = useTheme();
  const { language, setLanguage } = useSettings();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Segmented
        value={language}
        options={[{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]}
        onChange={setLanguage}
        accessibilityLabel={t('settings.language')}
      />
      <View style={styles.heading}>
        <Text accessibilityRole="header" aria-level={1} style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
      <View>{children}</View>
      <Link href={{ pathname: '/info/[doc]', params: { doc: 'privacy' } } as any} style={[styles.legal, { color: colors.textSecondary }]}>{t('info.privacy.title')}</Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  heading: { marginTop: space.xl, gap: space.xs },
  title: { fontSize: fontSize.display, fontWeight: '700' },
  subtitle: { fontSize: fontSize.body, lineHeight: bodyLine },
  legal: { fontSize: fontSize.body, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: space.md, marginTop: 'auto' },
});
