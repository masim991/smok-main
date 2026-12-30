import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useData } from '@/components/contexts/DataContext'

const WAITS_MS = [30_000, 60_000, 120_000, 300_000] // the last one repeats
const AWAY_MS = 60_000 // a sync reads every record, so not after each short look at another app

// Retries a sync that the connection stopped: when the app comes back, and while it stays open.
// Without an error it syncs when the app comes back: phones keep it open for days, and another device may have logged meanwhile.
// Mounted once, in the tab layout, which stays mounted under every other screen.
export function useSyncRetry() {
  const { syncRetryable, retrySync } = useData()
  const retry = useRef(retrySync)
  retry.current = retrySync
  useEffect(() => {
    if (!syncRetryable) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let round = 0 // a newer round or a pause ends the older one
    let tries = 0
    const wait = () => {
      const mine = ++round
      clearTimeout(timer)
      timer = setTimeout(async () => {
        await retry.current()
        if (mine === round) wait()
      }, WAITS_MS[Math.min(tries++, WAITS_MS.length - 1)])
    }
    const stop = () => { round++; clearTimeout(timer) }
    wait()
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return stop()
      tries = 0
      wait()
      void retry.current()
    })
    return () => { stop(); subscription.remove() }
  }, [syncRetryable])

  useEffect(() => {
    if (syncRetryable) return // the retries above already sync when the app comes back
    let leftAt: number | null = null
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') leftAt = Date.now()
      if (state !== 'active') return
      if (leftAt !== null && Date.now() - leftAt >= AWAY_MS) void retry.current()
      leftAt = null
    })
    return () => subscription.remove()
  }, [syncRetryable])
}
