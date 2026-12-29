// `upcoming`: a day still to come; it has no value to show, unlike a day with 0.
export type ChartItem = { label: string; name: string; value: number; upcoming?: boolean }

// Names the highest bars for the sentence above a chart; none when a tie is too wide to be worth naming.
export function chartPeak(items: readonly ChartItem[]) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const max = Math.max(0, ...items.map(item => item.value))
  const names = max > 0 ? items.filter(item => item.value === max).map(item => item.name) : []
  return { total, max, names: names.length <= 2 ? names : [] }
}

// Read as one image: title and every value. The summary sentence is separate visible text.
export function chartLabel(title: string, items: readonly ChartItem[]) {
  return `${title}. ${items.filter(item => !item.upcoming).map(item => `${item.name} ${item.value}`).join(', ')}`
}
