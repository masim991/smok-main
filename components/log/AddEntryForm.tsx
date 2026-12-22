import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { Plus, Minus, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { supabase } from '@/lib/supabase';

export function AddEntryForm({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { addEntry } = useData();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [smokeCount, setSmokeCount] = useState('1');
  const [emotion, setEmotion] = useState('');
  const [contextText, setContextText] = useState('');
  const [place, setPlace] = useState('');

  const handleAddSmoke = async () => {
    const count = parseInt(smokeCount, 10);
    if (isNaN(count) || count <= 0) {
      Alert.alert(t('log.invalidCountTitle'), t('log.invalidCountBody'));
      return;
    }
    
    try {
      const tagParts: string[] = [];
      if (emotion.trim()) tagParts.push(`e=${emotion.trim()}`);
      if (contextText.trim()) tagParts.push(`c=${contextText.trim()}`);
      if (place.trim()) tagParts.push(`p=${place.trim()}`);
      const noteTag = tagParts.length > 0 ? `[trg] ${tagParts.join(';')}` : undefined;

      await addEntry(count, noteTag);

      // Try to upsert trigger record to Supabase (safe fallback)
      if ((emotion || contextText || place) && user) {
        try {
          const { error: triggerError } = await supabase.from('triggers').insert({
            user_id: user.id,
            date: new Date().toISOString(),
            emotion: emotion || null,
            context: contextText || null,
            place: place || null,
          });
          if (triggerError) throw triggerError;
        } catch (e) {
          Alert.alert(t('common.error'), `${t('sync.triggerFailed')} ${e instanceof Error ? e.message : String(e)}`);
        }
      }

      setSmokeCount('1');
      setEmotion('');
      setContextText('');
      setPlace('');
      onClose();
    } catch (error) {
      Alert.alert(t('common.error'), t('log.addError'));
    }
  };

  const styles = StyleSheet.create({
    modalOverlay: {
      flex: 1,
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: 20,
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 24,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '600',
      color: colors.text,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      color: colors.text,
      marginBottom: 8,
      fontSize: 16,
    },
    input: {
      backgroundColor: colors.background,
      borderRadius: 8,
      padding: 12,
      color: colors.text,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    button: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      padding: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    buttonText: {
      color: colors.onPrimary,
      fontSize: 16,
      fontWeight: '600',
    },
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {t('log.addButton')}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>
              {t('log.howMany')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity 
                style={{ 
                  padding: 12, 
                  backgroundColor: colors.background, 
                  borderTopLeftRadius: 8, 
                  borderBottomLeftRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
                onPress={() => setSmokeCount(prev => Math.max(1, parseInt(prev) - 1).toString())}
              >
                <Minus size={20} color={colors.text} />
              </TouchableOpacity>
              <TextInput
                style={[styles.input, { textAlign: 'center', borderLeftWidth: 0, borderRightWidth: 0, borderRadius: 0 }]}
                value={smokeCount}
                onChangeText={setSmokeCount}
                keyboardType="numeric"
                selectTextOnFocus
              />
              <TouchableOpacity 
                style={{ 
                  padding: 12, 
                  backgroundColor: colors.background, 
                  borderTopRightRadius: 8, 
                  borderBottomRightRadius: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
                onPress={() => setSmokeCount(prev => (parseInt(prev) + 1).toString())}
              >
                <Plus size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
          
          {/* Trigger inputs (optional) inside modal */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('triggers.emotion')}</Text>
            <TextInput
              style={styles.input}
              value={emotion}
              onChangeText={setEmotion}
              placeholder={t('triggers.emotionPh')}
              placeholderTextColor={colors.textSecondary}
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('triggers.context')}</Text>
            <TextInput
              style={styles.input}
              value={contextText}
              onChangeText={setContextText}
              placeholder={t('triggers.contextPh')}
              placeholderTextColor={colors.textSecondary}
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('triggers.place')}</Text>
            <TextInput
              style={styles.input}
              value={place}
              onChangeText={setPlace}
              placeholder={t('triggers.placePh')}
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <TouchableOpacity 
            style={[
              styles.button, 
              { 
                backgroundColor: colors.primary,
                borderWidth: 0,
                borderColor: 'transparent'
              }
            ]}
            onPress={handleAddSmoke}
          >
            <Text style={[
              styles.buttonText,
              { color: colors.onPrimary }
            ]}>
              {t('log.logEntry')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
