import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import type { SmokeEntry } from '@/lib/dataTypes';

type Deleted = { entry: SmokeEntry; ownerId: string | null };

// Deletes a log and offers to put the same one back (same id, time and notes) for the account it belonged to.
export function useDeleteUndo() {
  const { user } = useAuth();
  const { entries, addEntry, removeEntry } = useData();
  const ownerId = user?.id ?? null;
  const owner = useRef(ownerId);
  owner.current = ownerId;
  const [deleted, setDeleted] = useState<Deleted | null>(null);

  const dismiss = useCallback(() => setDeleted(null), []);
  useEffect(() => dismiss, [ownerId, dismiss]);

  // removeEntry resolves after the upload, so the offer follows `entries` (saved on the device).
  const undoable = deleted && deleted.ownerId === ownerId && !entries.some(e => e.id === deleted.entry.id) ? deleted : null;

  return {
    deleted: undoable?.entry ?? null,
    dismiss,
    remove: async (entry: SmokeEntry) => {
      setDeleted({ entry, ownerId });
      await removeEntry(entry.id);
    },
    undo: async () => {
      if (!undoable || owner.current !== undoable.ownerId) return;
      const { id, date, count, notes } = undoable.entry;
      setDeleted(null);
      // A second tap before the render adds nothing: addEntry ignores an id that already exists.
      await addEntry(count, notes, { id, date });
    },
  };
}
