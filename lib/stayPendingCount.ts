export const STAY_PENDING_COUNT_KEY = 'stay_monitor_pending_count';

type CountStore = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

export function parsePendingCount(raw: string | null): number {
  const value = parseInt(raw ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// Old versions counted stays under this global key. The detection queue moves it into a confirm-only candidate:
// the value is cleared only after that save succeeds, and counts added meanwhile are preserved.
// Signed out, nothing moves; the count waits for a sign-in.
export async function flushStayPendingCount(store: CountStore, addEntry: (count: number) => Promise<void>, signedIn: boolean): Promise<number> {
  if (!signedIn) return 0;
  const pending = parsePendingCount(await store.getItem(STAY_PENDING_COUNT_KEY));
  if (pending === 0) return 0;
  await addEntry(pending);
  const latest = parsePendingCount(await store.getItem(STAY_PENDING_COUNT_KEY));
  await store.setItem(STAY_PENDING_COUNT_KEY, String(Math.max(0, latest - pending)));
  return pending;
}
