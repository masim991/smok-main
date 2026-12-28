import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '@/components/contexts/DataContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { useDetection } from '@/contexts/DetectionContext';
import { useSettings } from '@/contexts/SettingsContext';
import { errorMessage } from '@/lib/errorMessage';
import { haversineDistance, type LatLng } from '@/lib/location';
import type { SmokingZone } from '@/lib/supabase';

/** While the map is open: tells the user a smoking area is near, and records a stay of three minutes there. */
export function useZoneVisits(zones: SmokingZone[]) {
  const { t } = useTranslation();
  const { detectionMode } = useSettings();
  const { report } = useDetection();
  const { addEntry } = useData();
  const [autoRecordError, setAutoRecordError] = useState<string | null>(null);
  const notifiedZoneIdsRef = useRef<Set<string>>(new Set());
  const dwellMapRef = useRef<Map<string, { entryTime: number; notified3min: boolean; counted: boolean; attempts: number }>>(new Map());

  // One cigarette per zone entry: logged now in auto mode, otherwise queued for review on Home.
  // The id is fixed per visit, so a retry cannot log it twice.
  const recordVisit = (z: SmokingZone, rec: { entryTime: number; counted: boolean; attempts: number }) => {
    if (detectionMode === 'off' || rec.counted) return;
    rec.counted = true;
    rec.attempts += 1;
    const note = `[#geo] zone=${z.title || z.id}; dwell>=3m`;
    const visit = `zone:${z.id}:${rec.entryTime}`;
    const write = detectionMode === 'auto'
      ? addEntry(1, note, { id: visit })
      : report({ note, stayKey: visit, detectedAt: new Date().toISOString() });
    write.then(() => setAutoRecordError(null)).catch(error => {
      setAutoRecordError(errorMessage(error));
      rec.counted = false;
    });
  };

  const checkZoneEntry = (current: LatLng) => {
    const ENTER_RADIUS_M = 60; // meters
    for (const z of zones) {
      const d = haversineDistance(current, z);
      if (d <= ENTER_RADIUS_M) {
        // Zones can overlap (39 m apart at one station), so one visit alerts and counts once, not once per zone.
        const others = zones.filter(o => o.id !== z.id);
        if (!notifiedZoneIdsRef.current.has(z.id) && !others.some(o => notifiedZoneIdsRef.current.has(o.id))) {
          notifiedZoneIdsRef.current.add(z.id);
          notificationService.scheduleEncouragementNotification(t('place.nearZone'), 0);
        }
        const now = Date.now();
        const rec = dwellMapRef.current.get(z.id);
        if (!rec) {
          dwellMapRef.current.set(z.id, { entryTime: now, notified3min: false, counted: false, attempts: 0 });
        } else {
          const elapsed = now - rec.entryTime;
          if (!rec.notified3min && elapsed >= 3 * 60 * 1000 && !others.some(o => dwellMapRef.current.get(o.id)?.notified3min)) {
            notificationService.scheduleEncouragementNotification(t('place.dwellCheck'), 0);
            rec.notified3min = true;
            recordVisit(z, rec);
          } else if (rec.attempts > 0 && rec.attempts < 3) {
            recordVisit(z, rec); // the earlier write failed
          }
        }
      } else {
        if (notifiedZoneIdsRef.current.has(z.id) && d > ENTER_RADIUS_M * 2) {
          notifiedZoneIdsRef.current.delete(z.id);
        }
        if (d > ENTER_RADIUS_M * 2) {
          dwellMapRef.current.delete(z.id);
        }
      }
    }
  };

  return { checkZoneEntry, autoRecordError };
}
