// Whole-number step clamped to [min, max]; a stored non-integer or missing value is rounded or starts at min.
export function stepValue(value: number, delta: number, min: number, max: number): number {
  const base = Number.isFinite(value) ? Math.round(value) : min
  return Math.min(max, Math.max(min, base + delta))
}
