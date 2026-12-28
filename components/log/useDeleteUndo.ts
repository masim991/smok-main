import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import type { SmokeEntry } from '@/lib/dataTypes';

type Deleted = { entry: SmokeEntry; ownerId: string | null };

// Deletes logs and offers to put all of them back (same id, time and notes) for the account they belonged to.
// The rows move up after a delete, so a second tap can hit the wrong log; undo must cover every one of them.
export function useDeleteUndo() {
  const { user } = useAuth();
  const { entries, addEntry, removeEntry } = useData();
  const ownerId = user?.id ?? null;
  const owner = useRef(ownerId);
  owner.current = ownerId;
  const [deleted, setDeleted] = useState<Deleted[]>([]);

  const dismiss = useCallback(() => setDeleted([]), []);
  useEffect(() => dismiss, [ownerId, dismiss]);

  // removeEntry resolves after the upload, so the offer follows `entries` (saved on the device).
  const undoable = deleted.filter(d => d.ownerId === ownerId && !entries.some(e => e.id === d.entry.id));

  return {
    deleted: undoable.map(d => d.entry),
    dismiss,
    remove: async (entry: SmokeEntry) => {
      setDeleted(list => [...list.filter(d => d.entry.id !== entry.id), { entry, ownerId }]);
      await removeEntry(entry.id);
    },
    undo: async () => {
      if (owner.current !== ownerId) return;
      // A second tap before the render adds nothing: addEntry ignores an id that already exists.
      // One that fails stays on offer, because the offer follows `entries`.
      await Promise.all(undoable.map(({ entry: { id, date, count, notes } }) => addEntry(count, notes, { id, date })));
      // Forgotten once back, or a later delete elsewhere would bring this old offer up again.
      setDeleted(list => list.filter(d => !undoable.includes(d)));
    },
  };
}
