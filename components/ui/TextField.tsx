import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens';

// Text input whose name stays visible while typing. A password can be shown, to find a typing mistake before sending it.
export function TextField({ label, secureTextEntry, ...input }: { label: string } & TextInputProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.control }]}>
        <TextInput
          accessibilityLabel={label}
          style={[styles.input, { color: colors.text }]}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={secureTextEntry && !shown}
          {...input}
        />
        {secureTextEntry ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t(shown ? 'auth.hidePassword' : 'auth.showPassword')} onPress={() => setShown(!shown)} style={styles.show}>
            <Text style={[styles.label, { color: colors.primary }]}>{t(shown ? 'auth.hide' : 'auth.show')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs, marginBottom: space.md },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  box: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.md },
  input: { flex: 1, padding: space.md, minHeight: minTouch, fontSize: fontSize.bodyLarge },
  show: { minWidth: minTouch, minHeight: minTouch, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center' },
});
