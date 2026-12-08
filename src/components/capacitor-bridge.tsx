'use client'

import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Integrates native Android behaviors (hardware back button, status bar color,
 * and deep links) when the app runs inside the Capacitor Android shell.
 */
export function CapacitorBridge() {
  const router = useRouter()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return

    StatusBar.setBackgroundColor({ color: '#047857' }).catch(() => {})
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {})

    const backListener = App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back()
      } else {
        App.exitApp()
      }
    })

    const urlListener = App.addListener('appUrlOpen', ({ url }) => {
      try {
        const parsed = new URL(url)
        if (parsed.pathname) {
          router.push(parsed.pathname + parsed.search)
        }
      } catch {
        // Ignore malformed deep links
      }
    })

    return () => {
      backListener.then((handle) => handle.remove()).catch(() => {})
      urlListener.then((handle) => handle.remove()).catch(() => {})
    }
  }, [router])

  return null
}
