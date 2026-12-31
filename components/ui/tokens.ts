// Spacing, type and radius steps agreed in Phase 4 D1/D2. Colors live in ThemeContext.
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
export const fontSize = { body: 15, bodyLarge: 16, heading: 18, title: 20, display: 28, hero: 56 } as const
// Line height of `body` text.
export const bodyLine = 22
export const radius = { sm: 8, md: 12, lg: 16 } as const
export const minTouch = 44

// Ring around whatever has keyboard focus; outside the element, because a primary fill has the same colour.
export const focusOutline = (colors: { focusRing: string }) =>
  ({ outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 }) as const

type Palette = {
  primary: string; error: string; warning: string; surface: string; control: string; text: string
  onPrimary: string; onStatus: string
}

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'text'

export function buttonColors(variant: ButtonVariant, c: Palette) {
  if (variant === 'primary') return { background: c.primary, text: c.onPrimary, border: c.primary }
  if (variant === 'text') return { background: 'transparent', text: c.primary, border: 'transparent' }
  return { background: 'transparent', text: variant === 'danger' ? c.error : c.text, border: c.control }
}

export type BannerTone = 'info' | 'warning' | 'error'

// Icon color only; banner text stays on surface so it keeps body-text contrast.
export function bannerAccent(tone: BannerTone, c: Palette) {
  return tone === 'error' ? c.error : tone === 'warning' ? c.warning : c.primary
}
