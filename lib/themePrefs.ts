export type ThemeMode = 'light' | 'dark'

// The redMean theme was removed; devices that saved it get dark, the closest remaining look.
export const resolveTheme = (saved: unknown): ThemeMode =>
  saved === 'dark' || saved === 'redMean' ? 'dark' : 'light'
