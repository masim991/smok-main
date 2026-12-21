import type { useTheme } from '@/contexts/ThemeContext';

// Used by goal cards and the template panel. Body moved verbatim from the goals screen.
export function difficultyColor(difficulty: string, colors: ReturnType<typeof useTheme>['colors']) {
    // Ensure theme-specific colors don't bleed
    const baseColors = {
      easy: colors.success,
      medium: colors.warning,
      hard: colors.error,
      extreme: colors.accent,
    };

    return baseColors[difficulty as keyof typeof baseColors] || colors.primary;
}
