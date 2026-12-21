import { useEffect, useRef } from 'react'
import { useSettings } from '@/contexts/SettingsContext'
import { useData } from '@/components/contexts/DataContext'
import { notificationService } from '@/components/services/notifications/LocalNotifications'
import { peakHours } from '@/lib/peakHours'

// Once per app start, after settings and records load: replace reminders scheduled by older versions
// (no identifiers, so smart and motivational ones can't be told apart) with both kinds rebuilt from saved settings.
export function useLegacyReminderMigration() {
  const s = useSettings()
  const { entries, ready } = useData()
  const done = useRef(false)
  useEffect(() => {
    if (done.current || !s.loaded || !ready) return
    done.current = true
    void (async () => {
      if ((await notificationService.cancelLegacyReminders()) === 0) return
      if (s.notificationsEnabled) {
        await notificationService.scheduleMotivationalReminders({
          enabled: true,
          reminderTime: s.notificationTime,
          remindersPerDay: s.remindersPerDay,
          tone: s.notificationTone,
          weekendMode: s.weekendReminderMode,
          progressAlerts: s.progressAlertsEnabled,
        })
      }
      if (s.smartNotificationsEnabled) await notificationService.scheduleSmartReminders(peakHours(entries))
    })().catch(error => console.error('Error migrating legacy reminders:', error))
  }, [s, entries, ready])
}
