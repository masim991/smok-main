// Spacing, type and radius steps agreed in Phase 4 D1/D2. Colors live in ThemeContext.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
export const fontSize = { caption: 12, body: 14, bodyLarge: 16, title: 20, display: 28, hero: 40 } as const
export const radius = { sm: 8, md: 12, lg: 16 } as const
export const minTouch = 44

// Ring around whatever has keyboard focus; outside the element, because a primary fill has the same colour.
export const focusOutline = (colors: { focusRing: string }) =>
  ({ outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 }) as const

type Palette = {
  primary: string; error: string; warning: string; surface: string; border: string; text: string
  onPrimary: string; onStatus: string
}

export type ButtonVariant = 'primary' | 'secondary' | 'danger'

export function buttonColors(variant: ButtonVariant, c: Palette) {
  if (variant === 'primary') return { background: c.primary, text: c.onPrimary, border: c.primary }
  if (variant === 'danger') return { background: c.error, text: c.onStatus, border: c.error }
  return { background: 'transparent', text: c.text, border: c.border }
}

export type BannerTone = 'info' | 'warning' | 'error'

// Edge color only; banner text stays on surface so it keeps body-text contrast.
export function bannerAccent(tone: BannerTone, c: Palette) {
  return tone === 'error' ? c.error : tone === 'warning' ? c.warning : c.primary
}
