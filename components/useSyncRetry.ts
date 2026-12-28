import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import { useData } from '@/components/contexts/DataContext'

const WAITS_MS = [30_000, 60_000, 120_000, 300_000] // the last one repeats

// Retries a sync that the connection stopped: when the app comes back, and while it stays open.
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
}
