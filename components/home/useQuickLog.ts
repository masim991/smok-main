import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';

type Logged = { entryId: string; ownerId: string | null; count: number };

// One-tap log of a single cigarette, with undo for that entry only.
// addEntry/removeEntry resolve after the upload, so the UI follows `entries` (saved on the device) instead of the promise.
export function useQuickLog() {
  const { user } = useAuth();
  const { entries, addEntry, removeEntry } = useData();
  const ownerId = user?.id ?? null;
  const owner = useRef(ownerId);
  owner.current = ownerId;
  const [last, setLast] = useState<Logged | null>(null);
  const [failed, setFailed] = useState<'log' | 'undo' | null>(null);
  const [busy, setBusy] = useState(false);
  // The change being saved. A ref, so a second tap that lands before the next render is ignored.
  const waiting = useRef<{ id: string; present: boolean } | null>(null);

  const dismiss = useCallback(() => { setLast(null); setFailed(null); }, []);
  useEffect(() => dismiss, [ownerId, dismiss]);

  useEffect(() => {
    const w = waiting.current;
    if (!w || entries.some(e => e.id === w.id) !== w.present) return;
    waiting.current = null;
    setBusy(false);
  }, [entries]);

  const run = async (action: 'log' | 'undo', id: string, task: () => Promise<void>) => {
    const w = { id, present: action === 'log' };
    waiting.current = w;
    setBusy(true);
    setFailed(null);
    try {
      await task();
    } catch {
      if (owner.current === ownerId) setFailed(action);
    } finally {
      if (waiting.current === w) { waiting.current = null; setBusy(false); }
    }
  };

  // The entry belongs to the account that logged it. Undoing under another account would queue a delete there.
  const undoable = last && last.ownerId === ownerId && entries.some(e => e.id === last.entryId) ? last : null;

  return {
    busy,
    failed,
    // How many cigarettes the log that can still be undone holds; 0 when there is none.
    logged: undoable?.count ?? 0,
    // For a log made elsewhere on Home. Shown once that entry is saved.
    offerUndo: (entryId: string, count: number) => { setFailed(null); setLast({ entryId, ownerId, count }); },
    log: async () => {
      if (waiting.current) return;
      const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      setLast({ entryId, ownerId, count: 1 });
      await run('log', entryId, () => addEntry(1, undefined, { id: entryId }));
    },
    undo: async () => {
      if (waiting.current || !undoable || owner.current !== ownerId) return;
      await run('undo', undoable.entryId, () => removeEntry(undoable.entryId));
    },
    dismiss,
  };
}
