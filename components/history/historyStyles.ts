import { StyleSheet } from 'react-native';
import type { useTheme } from '@/contexts/ThemeContext';

// Built on every render by the history screen, as before the move.
export function createHistoryStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
    statCard: {
      flexBasis: '48%',
      flexGrow: 1,
      flexShrink: 1,
      gap: 4,
      padding: 12,
      borderRadius: 8,
      backgroundColor: colors.background,
    },
    statNote: { fontSize: 14, lineHeight: 24, color: colors.text },
    trendRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statValue: { fontSize: 20, fontWeight: '700', color: colors.text },
    statLabel: { fontSize: 12, color: colors.textSecondary },
    container: {
      flex: 1,
    },
    sectionContainer: {
      marginBottom: 20,
      backgroundColor: colors.surface,
      borderRadius: 14,
      overflow: 'hidden',
      marginHorizontal: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
      elevation: 3,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 18,
      backgroundColor: colors.surface,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "600",
      color: colors.text,
      marginLeft: 8,
    },
    sectionContent: {
      padding: 20,
      paddingTop: 0,
      paddingBottom: 20,
    },
    statsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    statItem: {
      flex: 1,
      gap: 4,
      padding: 12,
      backgroundColor: colors.background,
      borderRadius: 8,
    },
    card: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 8,
      textAlign: 'center',
    },
    cardValue: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.primary,
      textAlign: 'center',
    },
    listItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
    listText: { color: colors.text, fontSize: 14 },
    listCount: { color: colors.textSecondary, fontSize: 14, marginLeft: 8 },
  });
}
