type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

// The server cuts a response at 1000 rows without an error. A missing row would look like a sync conflict.
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>, size = 1000): Promise<T[]> {
  const rows: T[] = []
  while (true) {
    const { data, error } = await page(rows.length, rows.length + size - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data ?? []).length < size) return rows
  }
}
