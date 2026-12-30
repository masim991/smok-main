import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { useSettings } from '@/contexts/SettingsContext'
import { useData } from '@/components/contexts/DataContext'
import { notificationService } from '@/components/services/notifications/LocalNotifications'
import { peakHours } from '@/lib/peakHours'

// Keeps the reminders the phone holds in step with the account and the language. The settings screen does the rest.
// Mounted once, in the root layout, because it also has to run while signed out.
export function useReminderSchedule() {
  const s = useSettings()
  const { user, loading, authError } = useAuth()
  const { entries, ready } = useData()
  const { i18n } = useTranslation()
  const language = i18n.language

  // Signed out, the switches are out of reach, and smart reminders ring at the hours that account smoked.
  // After a start without internet `user` can be empty although the account is still signed in.
  const wasSignedIn = useRef(false)
  const cancelled = useRef(false)
  useEffect(() => {
    if (user) { wasSignedIn.current = true; return }
    if (loading || (authError && !wasSignedIn.current)) return
    wasSignedIn.current = false
    cancelled.current = true
    void Promise.all([notificationService.cancelReminders(), notificationService.cancelSmartReminders()])
      .catch(error => console.error('Error cancelling reminders:', error))
  }, [user, loading, authError])

  // Once after each start, sign-in or language change, when settings and records are there. At each start, because the phone
  // can lose them: before Android 15 a force stop clears the alarms until the next restart of the phone.
  const builtFor = useRef<string | null>(null)
  useEffect(() => {
    if (!user || !s.loaded || !ready) return
    const now = `${user.id} ${language}`
    if (builtFor.current === now && !cancelled.current) return
    const firstRun = builtFor.current === null
    const signedInAgain = cancelled.current
    builtFor.current = now
    cancelled.current = false
    void (async () => {
      // Reminders of older versions have no identifiers, so both kinds are rebuilt from the saved settings.
      const legacy = firstRun && (await notificationService.cancelLegacyReminders()) > 0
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
      if (s.smartNotificationsEnabled) {
        // The hours stay; they change only when the user asks for it.
        const times = legacy || signedInAgain ? [] : await notificationService.smartReminderTimes()
        await notificationService.scheduleSmartReminders(times.length ? times : peakHours(entries))
      }
    })().catch(error => console.error('Error rebuilding reminders:', error))
  }, [s, user, entries, ready, language])
}
