import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens';

// Text input whose name stays visible while typing.
export function TextField({ label, ...input }: { label: string } & TextInputProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.control }]}
        placeholderTextColor={colors.placeholder}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs, marginBottom: space.md },
  label: { fontSize: fontSize.body, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: radius.md, padding: space.md, minHeight: minTouch, fontSize: fontSize.bodyLarge },
});
