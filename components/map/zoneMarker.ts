// Smoking area pin: green means allowed (red reads as "no smoking"), with a white cigarette and smoke.
// The native map uses assets/images/zone-marker*.png, drawn from this same SVG at 1x, 2x and 3x.
export const ZONE_MARKER = { width: 36, height: 44 }
export const ZONE_MARKER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
<path d="M18 43C18 43 34 28.5 34 17A16 16 0 0 0 2 17C2 28.5 18 43 18 43Z" fill="#047857" stroke="#fff" stroke-width="2"/>
<g transform="translate(7.2 6.4) scale(.9)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M17 12H3a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h14z" fill="#fff"/><path d="M21 12.2v3.6"/><path d="M17 8c0-2.5-2-2.5-2-5"/><path d="M21.5 8c0-2.5-2-2.5-2-5"/></g></svg>`
