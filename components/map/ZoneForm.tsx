import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { notify } from '@/components/ui/dialogs';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { errorMessage } from '@/lib/errorMessage';
import { supabase, type SmokingZone } from '@/lib/supabase';
import type { Point } from './AppMap.types';
import { modalStyles } from './modalStyles';

/** Changes `zone`, or adds a new smoking area at `point`. Mount it anew each time. */
export function ZoneForm({ zone, point, onClose, onSaved }: { zone: SmokingZone | null; point: Point | null; onClose: () => void; onSaved: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [title, setTitle] = useState(zone?.title ?? '');
  const [description, setDescription] = useState(zone?.description ?? '');

  // After a failure the form stays open, so nothing typed is lost.
  const save = async () => {
    if (!zone && (!point || !user)) return; // the server accepts only the signed-in member as the owner
    try {
      const { error } = zone
        ? await supabase.from('smoking_zones').update({ title: title.trim(), description }).eq('id', zone.id)
        : await supabase.from('smoking_zones').insert({
          title: title.trim(),
          description: description || null,
          latitude: point!.latitude,
          longitude: point!.longitude,
          created_by: user!.id,
        });
      if (error) throw error;
    } catch (error) {
      notify(t('common.error'), zone ? errorMessage(error) : `${t('map.addFailed')}: ${errorMessage(error)}`);
      return;
    }
    onSaved();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoider style={modalStyles.modalBackdrop}>
        <View style={[modalStyles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[modalStyles.title, { color: colors.text, marginBottom: 12 }]}>{t(zone ? 'map.edit' : 'map.addZone')}</Text>
          <Text style={[styles.inputLabel, { color: colors.text }]}>{t('map.zoneTitle')} {t('map.required')}</Text>
          <TextInput value={title} onChangeText={setTitle} maxLength={100} accessibilityLabel={`${t('map.zoneTitle')} ${t('map.required')}`} style={[styles.input, { borderColor: colors.textSecondary, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
          <Text style={[styles.inputLabel, { color: colors.text, marginTop: 12 }]}>{t('map.zoneDescription')}</Text>
          <TextInput value={description} onChangeText={setDescription} maxLength={300} style={[styles.input, { borderColor: colors.textSecondary, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 12 }}>{t('map.publicNotice')}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
            <TouchableOpacity onPress={onClose} style={[modalStyles.modalBtn, { borderColor: colors.border }]}>
              <Text style={{ color: colors.text }}>{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: !title.trim() }}
              disabled={!title.trim()}
              onPress={() => { void save(); }}
              style={[modalStyles.modalBtn, { backgroundColor: colors.primary, marginLeft: 8, opacity: title.trim() ? 1 : 0.5 }]}
            >
              <Text style={{ color: colors.onPrimary }}>{t('common.save')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  inputLabel: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 6 },
});
